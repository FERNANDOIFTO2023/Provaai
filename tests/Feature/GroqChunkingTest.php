<?php

namespace Tests\Feature;

use App\Jobs\GenerateBatchStep;
use App\Models\{ClassRoom, Exam, ExamBatch, Student, User};
use App\Services\{AiService, AiGenerationProgress, BatchService};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Cache, Http, Queue};
use Tests\TestCase;

class GroqChunkingTest extends TestCase
{
    use RefreshDatabase;

    private function batch(int $count = 30, int $objective = 15): array
    {
        config(['provaai.gemini_key' => null, 'provaai.groq_key' => 'chunk-test', 'provaai.provider' => 'gemini']);
        Http::preventStrayRequests();
        Queue::fake();
        $user = User::factory()->create();
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => 'Turma fictícia', 'grade' => '7', 'subject' => 'Ciências'])->save();
        $student = new Student;
        $student->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'name' => 'Aluno reservado', 'code' => 'A001',
            'level' => 'Intermediário', 'difficulties' => 'Cálculo 1', 'criteria' => 'Frases curtas'])->save();
        $id = app(BatchService::class)->begin($user->id, ['classId' => $room->id, 'students' => [$student->id],
            'title' => 'Avaliação', 'subject' => 'Ciências', 'topics' => 'Fotossíntese e respiração celular',
            'count' => $count, 'objectiveCount' => $objective, 'choice' => 'builtin']);
        return [$user->id, $id, Exam::where('user_id', $user->id)->firstOrFail()];
    }

    private function context($request): array { return json_decode($request['messages'][1]['content'] ?? $request['contents'][0]['parts'][0]['text'], true); }

    private function answer(array $context, array $review = []): array
    {
        if (isset($context['questions'])) return array_replace(['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [], 'distinctQuestions' => true, 'similarQuestions' => [], 'adaptationAppropriate' => true, 'insufficientAdaptationQuestions' => [],
            'profileScopePreserved' => true, 'offProfileScopeQuestions' => [], 'sourcesGrounded' => true, 'offSourceQuestions' => []], $review);
        $questions = [];
        for ($i = 0; $i < $context['count']; $i++) {
            $choice = $i < $context['distribution']['objective'];
            $number = ($context['exam_part']['first_question'] ?? 1) + $i;
            $questions[] = ['statement' => 'Explique o processo '.$number.' da fotossíntese e respiração celular.',
                'type' => $choice ? 'objective' : 'essay', 'options' => $choice ? ['Luz', 'Vento', 'Chuva', 'Neve'] : [],
                ...($choice ? ['answerIndex' => 0] : ['answer' => 'A luz permite a produção de açúcares.']),
                'objective' => 'Relacionar os processos', 'points' => 1];
        }
        return ['instructions' => 'Leia com atenção.', 'questions' => $questions];
    }

    private function response(array $data, bool $gemini = false)
    {
        return Http::response($gemini ? ['candidates' => [['content' => ['parts' => [['text' => json_encode($data)]]]], 'finishReason' => 'STOP']]
            : ['choices' => [['finish_reason' => 'stop', 'message' => ['content' => json_encode($data)]]]]);
    }

    public function test_rate_limit_resumes_at_the_next_part_without_saving_partial_exam(): void
    {
        [$uid, $id, $exam] = $this->batch();
        $calls = [];
        $limited = false;
        Http::fake(function ($request) use (&$calls, &$limited) {
            $context = $this->context($request);
            if (!isset($context['questions'])) {
                $first = $context['exam_part']['first_question'];
                $calls[] = $first;
                if ($first === 6 && !$limited) {
                    $limited = true;
                    return Http::response(['error' => ['code' => 'rate_limit_exceeded']], 429, ['Retry-After' => '30']);
                }
            }
            return $this->response($this->answer($context));
        });
        $job = new GenerateBatchStep($uid, $id);
        $job->handle(app(BatchService::class), new AiService);
        $batch = ExamBatch::findOrFail($uid);
        $this->assertSame([1, 6], $calls);
        $this->assertSame(0, $batch->completed);
        $this->assertSame(0, $batch->failed);
        $this->assertSame('waiting_provider', $batch->stage);
        $this->assertSame([], $exam->fresh()->content['questions']);
        $job->handle(app(BatchService::class), new AiService);
        $this->assertSame([1, 6], $calls, 'Reserva futura impede repetição prematura.');
        $this->travel(31)->seconds();
        $job->handle(app(BatchService::class), new AiService);
        $this->assertSame([1, 6, 6, 11, 16, 21, 26], $calls);
        $this->assertSame(1, $batch->fresh()->completed);
        $this->assertSame(0, $batch->fresh()->failed);
        $this->assertCount(30, $exam->fresh()->content['questions']);
        $this->assertEqualsWithDelta(10, array_sum(array_column($exam->fresh()->content['questions'], 'points')), .0001);
        $this->assertNull($batch->fresh()->lease_until);
    }

    public function test_gemini_generation_is_not_repeated_when_groq_review_is_rate_limited(): void
    {
        [$uid, $id, $exam] = $this->batch(1, 0);
        config(['provaai.gemini_key' => 'test']);
        $calls = [];
        $limited = false;
        Http::fake(function ($request) use (&$calls, &$limited) {
            $context = $this->context($request);
            $gemini = str_contains($request->url(), 'googleapis');
            $stage = isset($context['questions']) ? 'review' : 'generation';
            $calls[] = ($gemini ? 'gemini:' : 'groq:').$stage;
            if ($gemini && $stage === 'review') return Http::response([], 503);
            if (!$gemini && !$limited) { $limited = true; return Http::response([], 429, ['Retry-After' => 1]); }
            return $this->response($this->answer($context), $gemini);
        });
        (new GenerateBatchStep($uid, $id))->handle(app(BatchService::class), new AiService);
        $this->travel(2)->seconds();
        (new GenerateBatchStep($uid, $id))->handle(app(BatchService::class), new AiService);
        $this->assertSame(['gemini:generation', 'gemini:review', 'groq:review', 'groq:review'], $calls);
        $this->assertCount(1, $exam->fresh()->content['questions']);
    }

    public function test_413_splits_review_without_losing_sources_or_global_positions(): void
    {
        [$uid, $id, $exam] = $this->batch(10, 4);
        $sources = ['allow_external' => false, 'materials' => [['text' => 'Conteúdo integral preservado.']]];
        $exam->source_snapshot = $sources;
        $exam->save();
        $coverage = false;
        Http::fake(function ($request) use ($sources, &$coverage) {
            $context = $this->context($request);
            $this->assertSame($sources, $context['sources']);
            if (($context['review_scope'] ?? '') === 'question_slice' && count($context['questions']) > 2) return Http::response([], 413);
            if (($context['review_scope'] ?? '') === 'coverage') {
                $coverage = true;
                $this->assertCount(10, $context['questions']);
                return $this->response($this->answer($context, ['aligned' => false, 'missingTopics' => ['Respiração celular']]));
            }
            return $this->response($this->answer($context));
        });
        (new GenerateBatchStep($uid, $id))->handle(app(BatchService::class), new AiService);
        $this->assertTrue($coverage, 'Partes válidas ainda exigem cobertura da prova inteira.');
        $this->assertSame(1, ExamBatch::findOrFail($uid)->failed);
        $this->assertSame([], $exam->fresh()->content['questions']);
    }

    public function test_413_on_single_question_does_not_remove_sources_or_loop(): void
    {
        [$uid, $id, $exam] = $this->batch(1, 0);
        Http::fake(fn () => Http::response([], 413));
        (new GenerateBatchStep($uid, $id))->handle(app(BatchService::class), new AiService);
        $batch = ExamBatch::findOrFail($uid);
        $this->assertSame(1, $batch->failed);
        $this->assertStringContainsString('mesmo dividido', $batch->last_error);
        $this->assertSame([], $exam->fresh()->content['questions']);
        Http::assertSentCount(1);
    }

    public function test_old_worker_cannot_postpone_or_finish_new_lease(): void
    {
        [$uid, $id] = $this->batch();
        $service = app(BatchService::class);
        $first = $service->claim($uid, $id);
        $service->defer($uid, $id, $first['lease'], 2, 'waiting_provider');
        $this->travel(3)->seconds();
        $second = $service->claim($uid, $id);
        $service->defer($uid, $id, $first['lease'], 300, 'waiting_provider');
        $service->finish($uid, $id, $first['lease'], 'Obsoleto');
        $batch = ExamBatch::findOrFail($uid);
        $this->assertSame($second['lease'], $batch->lease);
        $this->assertSame(0, $batch->completed);
    }

    public function test_checkpoints_are_encrypted_and_retries_are_bounded(): void
    {
        $progress = new AiGenerationProgress('test-private-progress');
        $progress->put('part', ['text' => 'PRIVATE-CONTENT']);
        $this->assertStringNotContainsString('PRIVATE-CONTENT', Cache::get('test-private-progress'));
        $this->assertSame(['text' => 'PRIVATE-CONTENT'], (new AiGenerationProgress('test-private-progress'))->get('part'));
        for ($i = 0; $i < 30; $i++) $progress->postpone();
        $this->expectExceptionMessage('após as retomadas');
        $progress->postpone();
    }

    public function test_daily_quota_does_not_hold_the_batch_for_hours(): void
    {
        [$uid, $id] = $this->batch(1, 0);
        Http::fake(fn () => Http::response([], 429, ['Retry-After' => '3600']));
        (new GenerateBatchStep($uid, $id))->handle(app(BatchService::class), new AiService);
        $batch = ExamBatch::findOrFail($uid);
        $this->assertSame(1, $batch->completed);
        $this->assertSame(1, $batch->failed);
        $this->assertStringContainsString('longa duração', $batch->last_error);
        Http::assertSentCount(1);
    }

    public function test_time_budget_resumes_saved_parts_and_keeps_exact_all_objective_or_essay_counts(): void
    {
        foreach ([0, 6] as $objective) {
            Http::swap(new \Illuminate\Http\Client\Factory);
            Http::preventStrayRequests();
            [$uid] = $this->batch(6, $objective);
            $context = ['subject' => 'Ciências', 'topics' => 'Fotossíntese', 'count' => 6,
                'distribution' => ['objective' => $objective, 'essay' => 6 - $objective], 'exclude' => []];
            $remaining = 110;
            $calls = [];
            Http::fake(function ($request) use (&$remaining, &$calls) {
                $input = $this->context($request);
                $calls[] = $input['exam_part']['first_question'];
                $remaining = 7;
                return $this->response($this->answer($input));
            });
            $progress = new AiGenerationProgress('budget-'.$uid);
            $budget = function () use (&$remaining) { return $remaining; };
            $service = app(\App\Services\GroqExamService::class);
            try { $service->run('generation', $context, $uid, $budget, $progress); $this->fail('Deve ceder o worker.'); }
            catch (\App\Services\AiDeferred $e) { $this->assertSame('continuing', $e->stage); }
            $this->assertSame([1], $calls);
            $remaining = 110;
            $content = $service->run('generation', $context, $uid, $budget, $progress);
            $this->assertSame([1, 6], $calls);
            $this->assertCount(6, $content['questions']);
            $this->assertCount($objective, array_filter($content['questions'], fn ($q) => $q['type'] === 'objective'));
            $this->assertEqualsWithDelta(10, array_sum(array_column($content['questions'], 'points')), .0001);
        }
    }
}
