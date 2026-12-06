<?php

namespace Tests\Feature;

use App\Jobs\GenerateBatchStep;
use App\Models\{ClassRoom, Exam, ExamBatch, Student, User};
use App\Services\{AiService, BatchService, ExamReview};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\{Cache, Http, Queue};
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class GroqRecoveryTest extends TestCase
{
    use RefreshDatabase;

    private function exam(string $purpose = 'regular'): Exam
    {
        config(['provaai.provider' => 'gemini', 'provaai.gemini_key' => 'fixture', 'provaai.groq_key' => 'reserve']);
        Http::preventStrayRequests();
        $user = User::factory()->create();
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => 'Turma de teste', 'grade' => '7', 'subject' => 'Ciências'])->save();
        $student = new Student;
        $student->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'name' => 'NOME PRIVADO', 'code' => 'CODIGO PRIVADO',
            'difficulties' => 'Cálculo 1', 'criteria' => 'Frases curtas', 'level' => 'Intermediário'])->save();
        $exam = new Exam;
        $exam->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'student_id' => $student->id, 'purpose' => $purpose,
            'subject' => 'Ciências', 'topics' => 'Fotossíntese', 'title' => 'Avaliação', 'question_count' => 1,
            'profile_snapshot' => $student->only(['name', 'code', 'difficulties', 'criteria', 'level']),
            'source_snapshot' => ['allow_external' => false, 'materials' => [['text' => 'As plantas usam luz para produzir açúcares.']]],
            'content' => ['instructions' => 'Instrução preservada.', 'questions' => [], 'objectiveCount' => 0]])->save();
        return $exam;
    }

    private function content(string $prefix = 'Prova'): array
    {
        return ['instructions' => 'Responda.', 'questions' => [['type' => 'essay', 'statement' => "$prefix: explique a fotossíntese.",
            'options' => [], 'answer' => 'As plantas usam luz para produzir açúcares.', 'objective' => 'Fotossíntese', 'points' => 10]]];
    }

    private function review(array $changes = []): array
    {
        return array_replace(['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [],
            'profileScopePreserved' => true, 'offProfileScopeQuestions' => [], 'sourcesGrounded' => true, 'offSourceQuestions' => []], $changes);
    }

    private function response(array $value, bool $groq = false)
    {
        return Http::response($groq
            ? ['choices' => [['finish_reason' => 'stop', 'message' => ['content' => json_encode($value)]]]]
            : ['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode($value)]]]]]]);
    }

    private function context($request): array
    {
        return json_decode($request['contents'][0]['parts'][0]['text'] ?? $request['messages'][1]['content'], true);
    }

    public static function technicalFailures(): array
    {
        return array_map(fn ($kind) => [$kind], [400, 401, 403, 404, 408, 429, 500, 503, 'timeout', 'json', 'truncated', 'empty']);
    }

    #[DataProvider('technicalFailures')]
    public function test_groq_takes_generation_and_review_after_recoverable_gemini_failure(int|string $kind): void
    {
        $exam = $this->exam();
        $providers = [];
        Http::fake(function ($request) use ($kind, &$providers, $exam) {
            $groq = str_contains($request->url(), 'groq.com');
            $providers[] = $groq ? 'groq' : 'gemini';
            $context = $this->context($request);
            $this->assertSame($exam->source_snapshot, $context['sources']);
            $this->assertSame('Fotossíntese', $context['topics']);
            $this->assertStringNotContainsString('PRIVADO', $request->body());
            if (!$groq) {
                if (is_int($kind)) return Http::response([], $kind, $kind === 429 ? ['Retry-After' => '600'] : []);
                if ($kind === 'timeout') throw new ConnectionException('timeout simulado');
                return Http::response(['candidates' => [['finishReason' => $kind === 'truncated' ? 'MAX_TOKENS' : 'STOP',
                    'content' => ['parts' => [['text' => $kind === 'json' ? '{inválido' : '']]]]]]);
            }
            return $this->response(isset($context['questions']) ? $this->review() : $this->content(), true);
        });
        $saved = app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame(['gemini', 'groq', 'groq'], $providers);
        $this->assertSame($this->content()['questions'], $saved->content['questions']);
        $this->assertSame('draft', $saved->status);
        $this->assertSame('Instrução preservada.', $saved->content['instructions']);
    }

    public function test_incomplete_review_is_retried_without_regenerating_questions(): void
    {
        $exam = $this->exam('recovery');
        $calls = [];
        Http::fake(function ($request) use (&$calls) {
            $context = $this->context($request);
            $groq = str_contains($request->url(), 'groq.com');
            $reviewing = isset($context['questions']);
            $calls[] = [$groq ? 'groq' : 'gemini', $reviewing ? 'review' : 'generation'];
            if (!$reviewing) return $this->response($this->content());
            $schema = $groq ? $request['response_format']['json_schema']['schema'] : $request['generationConfig']['responseJsonSchema'];
            $this->assertContains('profileScopePreserved', $schema['required']);
            $this->assertContains('sourcesGrounded', $schema['required']);
            $this->assertSame($this->content()['questions'], $context['questions']);
            if ($groq) {
                $this->assertTrue($request['response_format']['json_schema']['strict']);
                return $this->response($this->review(), true);
            }
            $incomplete = $this->review();
            unset($incomplete['profileScopePreserved']);
            return $this->response($incomplete);
        });
        app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame([['gemini', 'generation'], ['gemini', 'review'], ['groq', 'review']], $calls);
        $this->assertCount(1, $exam->fresh()->content['questions']);
    }

    public function test_gemini_pacing_keeps_generated_questions_and_resumes_review(): void
    {
        $exam = $this->exam();
        config(['provaai.gemini_requests_per_minute' => 10]);
        Queue::fake();
        $batchId = app(BatchService::class)->begin($exam->user_id, ['retry' => $exam->id]);
        $calls = [];
        Http::fake(function ($request) use (&$calls) {
            $review = isset($this->context($request)['questions']);
            $calls[] = $review ? 'review' : 'generation';
            return $this->response($review ? $this->review() : $this->content());
        });
        (new GenerateBatchStep($exam->user_id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        $batch = ExamBatch::findOrFail($exam->user_id);
        $this->assertSame('waiting_provider', $batch->stage);
        $this->assertSame(0, $batch->failed);
        $this->assertSame(['generation'], $calls);
        $this->travel(7)->seconds();
        (new GenerateBatchStep($exam->user_id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        $this->assertSame(['generation', 'review'], $calls);
        $this->assertSame(1, $batch->fresh()->completed);
        $this->assertSame(0, $batch->fresh()->failed);
        $this->assertSame($this->content()['questions'], $exam->fresh()->content['questions']);
        Http::assertNotSent(fn ($request) => str_contains($request->url(), 'groq.com'));
    }

    public function test_gemini_keeps_previous_examples_and_recovery_identifies_exact_duplicates(): void
    {
        $exam = $this->exam();
        $previous = $exam->replicate();
        $previous->content = ['questions' => array_map(fn ($i) => ['statement' => 'Enunciado anterior '.$i], range(1, 20))];
        $previous->save();
        $calls = 0;
        Http::fake(function ($request) use (&$calls) {
            $context = $this->context($request);
            $groq = str_contains($request->url(), 'groq.com');
            if (isset($context['questions'])) return $this->response($this->review(), $groq);
            $calls++;
            $content = $this->content();
            if (!$groq) {
                $this->assertCount(20, $context['exclude']);
                $content['questions'][0]['statement'] = 'Enunciado anterior 1';
            } else {
                $this->assertSame(['Enunciado anterior 1'], $context['repeated_statements']);
            }
            return $this->response($content, $groq);
        });
        app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame(2, $calls);
        $this->assertSame($this->content()['questions'], $exam->fresh()->content['questions']);
    }

    public function test_gemini_short_quota_waits_without_using_groq_or_failing_the_batch(): void
    {
        $exam = $this->exam();
        config(['provaai.gemini_requests_per_minute' => 10]);
        Queue::fake();
        $batchId = app(BatchService::class)->begin($exam->user_id, ['retry' => $exam->id]);
        Http::fakeSequence()->push([], 429, ['Retry-After' => '30']);
        (new GenerateBatchStep($exam->user_id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        $batch = ExamBatch::findOrFail($exam->user_id);
        $this->assertSame(0, $batch->completed);
        $this->assertSame(0, $batch->failed);
        $this->assertSame('waiting_provider', $batch->stage);
        Http::assertSentCount(1);
        $this->assertSame([], $exam->fresh()->content['questions']);
    }

    public static function negativeReviews(): array
    {
        return [
            'perfil' => [['profileScopePreserved' => false, 'offProfileScopeQuestions' => [1]]],
            'matéria' => [['aligned' => false, 'offTopicQuestions' => [1]]],
            'fontes' => [['sourcesGrounded' => false, 'offSourceQuestions' => [1]]],
        ];
    }

    #[DataProvider('negativeReviews')]
    public function test_rejected_content_is_regenerated_once_and_reviewed_again(array $negative): void
    {
        $exam = $this->exam();
        $calls = [];
        Http::fake(function ($request) use (&$calls, $negative, $exam) {
            $context = $this->context($request);
            $groq = str_contains($request->url(), 'groq.com');
            $reviewing = isset($context['questions']);
            $calls[] = [$groq ? 'groq' : 'gemini', $reviewing ? 'review' : 'generation'];
            $this->assertSame($exam->source_snapshot, $context['sources']);
            if ($reviewing) {
                $this->assertSame($this->content($groq ? 'Corrigida' : 'Rejeitada')['questions'], $context['questions']);
                return $this->response($this->review($groq ? [] : $negative), $groq);
            }
            if ($groq) $this->assertArrayHasKey('generation_feedback', $context);
            return $this->response($this->content($groq ? 'Corrigida' : 'Rejeitada'), $groq);
        });
        $saved = app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame([['gemini', 'generation'], ['gemini', 'review'], ['groq', 'generation'], ['groq', 'review']], $calls);
        $this->assertSame($this->content('Corrigida')['questions'], $saved->content['questions']);
    }

    public function test_broken_review_json_recovers_only_the_review(): void
    {
        $exam = $this->exam();
        $generations = 0;
        Http::fake(function ($request) use (&$generations) {
            $context = $this->context($request);
            $groq = str_contains($request->url(), 'groq.com');
            if (!isset($context['questions'])) {
                $generations++;
                return $this->response($this->content());
            }
            $this->assertSame($this->content()['questions'], $context['questions']);
            return $groq ? $this->response($this->review(), true)
                : Http::response(['candidates' => [['content' => ['parts' => [['text' => '{inválido']]]]]]);
        });
        app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame(1, $generations);
        Http::assertSentCount(3);
    }

    public function test_negative_recovered_review_regenerates_and_checks_new_questions(): void
    {
        $exam = $this->exam();
        $calls = 0;
        Http::fake(function ($request) use (&$calls) {
            $calls++;
            $groq = str_contains($request->url(), 'groq.com');
            $context = $this->context($request);
            if (!isset($context['questions'])) return $this->response($this->content($groq ? 'Corrigida' : 'Original'), $groq);
            if (!$groq) return $this->response(['aligned' => true]);
            if ($calls === 3) return $this->response($this->review(['aligned' => false, 'offTopicQuestions' => [1]]), true);
            $this->assertSame($this->content('Corrigida')['questions'], $context['questions']);
            return $this->response($this->review(), true);
        });
        $saved = app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame($this->content('Corrigida')['questions'], $saved->content['questions']);
        Http::assertSentCount(5);
    }

    public function test_invalid_structure_is_regenerated_by_groq_before_review(): void
    {
        $exam = $this->exam();
        Http::fake(function ($request) {
            $groq = str_contains($request->url(), 'groq.com');
            $context = $this->context($request);
            if (isset($context['questions'])) return $this->response($this->review(), $groq);
            $content = $this->content();
            if (!$groq) $content['questions'][0]['statement'] = '';
            return $this->response($content, $groq);
        });
        $saved = app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame($this->content()['questions'], $saved->content['questions']);
        Http::assertSentCount(3);
        app(AiService::class)->generate($exam->user_id, $exam->id);
        Http::assertSentCount(3);
    }

    public function test_groq_rejection_preserves_empty_draft_and_releases_lock(): void
    {
        $exam = $this->exam();
        Http::fake(function ($request) {
            $groq = str_contains($request->url(), 'groq.com');
            $context = $this->context($request);
            return $this->response(isset($context['questions']) ? $this->review(['profileScopePreserved' => false, 'offProfileScopeQuestions' => [1]]) : $this->content(), $groq);
        });
        try {
            app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->fail('Reprovação deve preservar o rascunho.');
        } catch (\RuntimeException $error) {
            $this->assertStringContainsString('desvio pelo perfil', $error->getMessage());
        }
        Http::assertSentCount(4);
        $this->assertSame([], $exam->fresh()->content['questions']);
        $lock = Cache::lock('generate:'.$exam->id, 150);
        $this->assertTrue($lock->get());
        $lock->release();
    }

    public function test_missing_fields_in_both_reviews_are_not_called_a_content_violation(): void
    {
        $exam = $this->exam();
        Http::fake(function ($request) {
            $context = $this->context($request);
            return $this->response(isset($context['questions']) ? ['aligned' => true] : $this->content(), str_contains($request->url(), 'groq.com'));
        });
        try {
            app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->fail('Parecer incompleto não pode aprovar.');
        } catch (\RuntimeException $error) {
            $this->assertStringContainsString('campos da revisão', $error->getMessage());
        }
        Http::assertSentCount(3);
        $this->assertSame([], $exam->fresh()->content['questions']);
    }

    public function test_rate_limit_postpones_the_same_exam_without_counting_failure(): void
    {
        $exam = $this->exam();
        Queue::fake();
        $batchId = app(BatchService::class)->begin($exam->user_id, ['retry' => $exam->id]);
        Http::fake(fn ($request) => Http::response([], str_contains($request->url(), 'groq.com') ? 429 : 503));
        (new GenerateBatchStep($exam->user_id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        $batch = ExamBatch::findOrFail($exam->user_id);
        $this->assertSame(0, $batch->completed);
        $this->assertSame(0, $batch->failed);
        $this->assertTrue($batch->lease_until->isFuture());
        $this->assertSame('waiting_provider', $batch->stage);
        $this->assertTrue(app(BatchService::class)->running($exam->user_id));
        $this->assertSame([], $exam->fresh()->content['questions']);
        Http::assertSentCount(2);
    }

    public function test_groq_without_a_key_is_never_called(): void
    {
        $exam = $this->exam();
        config(['provaai.groq_key' => null]);
        Http::fake(fn ($request) => $this->response(isset($this->context($request)['questions']) ? ['aligned' => true] : $this->content()));
        try { app(AiService::class)->generate($exam->user_id, $exam->id); $this->fail('Revisão deveria falhar.'); }
        catch (\RuntimeException $error) { $this->assertStringContainsString('campos da revisão', $error->getMessage()); }
        Http::assertSentCount(2);
        Http::assertNotSent(fn ($request) => str_contains($request->url(), 'groq.com'));
    }

    public function test_expired_budget_does_not_start_a_recovery(): void
    {
        $exam = $this->exam();
        $ai = new class extends AiService {
            public int $budget = 110;
            protected function remainingBudget(int $started): int { return $this->budget; }
        };
        Http::fake(function ($request) use ($ai) {
            if (isset($this->context($request)['questions'])) {
                $ai->budget = 0;
                return $this->response($this->review(['aligned' => false, 'offTopicQuestions' => [1]]));
            }
            return $this->response($this->content());
        });
        try { $ai->generate($exam->user_id, $exam->id); $this->fail('Prazo encerrado.'); }
        catch (\RuntimeException $error) { $this->assertStringContainsString('rascunho foi preservado', $error->getMessage()); }
        Http::assertSentCount(2);
        $this->assertSame([], $exam->fresh()->content['questions']);
    }

    public function test_safety_refusal_is_not_retried_through_another_provider(): void
    {
        $exam = $this->exam();
        Http::fake(fn () => Http::response(['promptFeedback' => ['blockReason' => 'SAFETY']]));
        try { app(AiService::class)->generate($exam->user_id, $exam->id); $this->fail('Recusa explícita.'); }
        catch (\RuntimeException $error) { $this->assertStringContainsString('interrompeu', $error->getMessage()); }
        Http::assertSentCount(1);
    }

    public function test_review_contract_rejects_missing_fields_invalid_types_and_impossible_positions(): void
    {
        $context = ['questions' => $this->content()['questions'], 'adaptation_profile' => [], 'sources' => ['allow_external' => false]];
        foreach ([['profileScopePreserved' => 'true'], ['offTopicQuestions' => [0]], ['offProfileScopeQuestions' => [2]],
            ['offSourceQuestions' => ['1']], ['missingTopics' => ['']], ['sourcesGrounded' => null]] as $changes) {
            $this->assertSame('incomplete', app(ExamReview::class)->result($this->review($changes), $context));
        }
        $this->assertSame('approved', app(ExamReview::class)->result($this->review(), $context));
    }

    public function test_thirty_students_recover_incomplete_reviews_and_finish_the_batch(): void
    {
        $first = $this->exam();
        Queue::fake();
        $ids = [$first->student_id];
        for ($i = 1; $i < 30; $i++) {
            $student = Student::findOrFail($first->student_id)->replicate();
            $student->code = 'A'.$i;
            $student->save();
            $ids[] = $student->id;
        }
        $id = app(BatchService::class)->begin($first->user_id, ['classId' => $first->class_id, 'students' => $ids,
            'title' => 'Lote', 'subject' => 'Ciências', 'topics' => 'Fotossíntese', 'count' => 1, 'objectiveCount' => 0, 'choice' => 'builtin']);
        $number = 0;
        Http::fake(function ($request) use (&$number) {
            $context = $this->context($request);
            $groq = str_contains($request->url(), 'groq.com');
            if (!isset($context['questions'])) return $this->response($this->content('Prova '.++$number));
            $this->assertSame('Cálculo 1', $context['adaptation_profile']['difficulties']);
            return $this->response($groq ? $this->review() : ['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => []], $groq);
        });
        for ($i = 0; $i < 30; $i++) (new GenerateBatchStep($first->user_id, $id))->handle(app(BatchService::class), app(AiService::class));
        $batch = ExamBatch::findOrFail($first->user_id);
        $this->assertSame(30, $batch->completed);
        $this->assertSame(0, $batch->failed, $batch->last_error ?? '');
        $this->assertNull($batch->lease_until);
        $this->assertFalse(app(BatchService::class)->running($first->user_id));
        $this->assertCount(30, Exam::whereIn('id', $batch->exam_ids)->get()->filter(fn ($exam) => count($exam->content['questions']) === 1));
        $this->assertSame(30, $number);
        Http::assertSentCount(90);
    }
}
