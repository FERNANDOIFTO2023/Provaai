<?php

namespace Tests\Feature;

use App\Jobs\GenerateBatchStep;
use App\Models\{ClassRoom, Exam, ExamBatch, Student, User};
use App\Services\{AiService, BatchService};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Http, Queue};
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class LargeExamGenerationTest extends TestCase
{
    use RefreshDatabase;

    private function batch(int $students = 1): array
    {
        Queue::fake();
        Http::preventStrayRequests();
        config(['provaai.gemini_key' => null, 'provaai.groq_key' => 'fixture-only']);
        $user = User::factory()->create();
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => 'Turma de teste', 'grade' => '7', 'subject' => 'Ciências'])->save();
        $ids = [];
        for ($i = 0; $i < $students; $i++) {
            $student = new Student;
            $student->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'name' => 'Aluno fictício '.$i,
                'code' => 'A'.$i, 'level' => 'Intermediário', 'criteria' => 'Enunciados claros', 'difficulties' => ''])->save();
            $ids[] = $student->id;
        }
        $batchId = app(BatchService::class)->begin($user->id, ['classId' => $room->id, 'students' => $ids,
            'title' => 'Avaliação', 'subject' => 'Ciências', 'topics' => 'Fotossíntese',
            'count' => 30, 'objectiveCount' => 15, 'choice' => 'builtin']);

        return [$user, $batchId, Exam::where('user_id', $user->id)->firstOrFail()];
    }

    private function content(int $count, string $prefix, int $objective = 15): array
    {
        $questions = [];
        for ($i = 0; $i < $count; $i++) {
            $question = ['statement' => "$prefix: explique o aspecto $i da fotossíntese.", 'type' => $i < $objective ? 'objective' : 'essay',
                'options' => $i < $objective ? ['Luz', 'Vento', 'Solo', 'Chuva'] : [],
                'objective' => 'Compreender fotossíntese', 'points' => 1];
            if ($i < $objective) $question['answerIndex'] = 0;
            else $question['answer'] = 'Produção de açúcares com luz.';
            $questions[] = $question;
        }

        return ['instructions' => 'Responda.', 'questions' => $questions];
    }

    private function response(array $content)
    {
        return Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => json_encode($content)]]]]);
    }

    private function review(): array
    {
        return ['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [], 'distinctQuestions' => true, 'similarQuestions' => [], 'adaptationAppropriate' => true, 'insufficientAdaptationQuestions' => [],
            'profileScopePreserved' => true, 'offProfileScopeQuestions' => []];
    }

    public static function batchResponses(): array
    {
        return ['quantidade correta' => [false], 'excedente em todas as provas' => [true]];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('batchResponses')]
    public function test_thirty_students_receive_thirty_distinct_questions_each_with_strict_groq_contract(bool $overflow): void
    {
        [$user, $batchId] = $this->batch(30);
        $generated = 0;
        Http::fake(function ($request) use (&$generated, $overflow) {
            $context = json_decode($request['messages'][1]['content'], true);
            if (isset($context['questions'])) {
                $this->assertCount($context['review_scope'] === 'coverage' ? 30 : 5, $context['questions']);
                return $this->response($this->review());
            }
            $this->assertSame(5, $context['count']);
            $this->assertSame(5, array_sum($context['distribution']));
            $this->assertSame(30, $context['exam_part']['total_questions']);
            $this->assertLessThanOrEqual(4000, $request['max_completion_tokens']);
            if ($request['response_format']['type'] === 'json_schema') {
                $this->assertTrue($request['response_format']['json_schema']['strict']);
                $schema = $request['response_format']['json_schema']['schema']['properties']['questions'];
                $this->assertSame(5, $schema['minItems']);
                $this->assertSame(5, $schema['maxItems']);
                if ($overflow) return Http::response(['error' => ['code' => 'json_validate_failed',
                    'message' => 'Generated JSON does not match expected schema: got 6 want 5']], 400);
            }
            return $this->response($this->content(5, 'Avaliação '.(++$generated), $context['distribution']['objective']));
        });
        for ($i = 0; $i < 30; $i++) {
            (new GenerateBatchStep($user->id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        }
        $batch = ExamBatch::findOrFail($user->id);
        $this->assertSame(30, $batch->completed);
        $this->assertSame(0, $batch->failed, $batch->last_error ?? '');
        $this->assertNull($batch->lease);
        $statements = [];
        foreach (Exam::where('user_id', $user->id)->get() as $exam) {
            $this->assertCount(30, $exam->content['questions']);
            $this->assertSame(15, count(array_filter($exam->content['questions'], fn ($q) => $q['type'] === 'objective')));
            $this->assertSame('draft', $exam->status);
            array_push($statements, ...array_column($exam->content['questions'], 'statement'));
        }
        $this->assertCount(900, array_unique($statements));
        Http::assertSentCount($overflow ? 570 : 390);
    }

    public static function incorrectDistributions(): array
    {
        return ['excedente' => [31, 15], 'faltante' => [29, 15], 'tipos incorretos' => [30, 14]];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('batchResponses')]
    public function test_gemini_processes_thirty_students_without_the_rejected_schema_and_checks_counts(bool $overflow): void
    {
        [$user, $batchId] = $this->batch(30);
        config(['provaai.gemini_key' => 'fixture-only', 'provaai.groq_key' => null]);
        $generated = 0;
        Http::fake(function ($request) use (&$generated, $overflow) {
            $this->assertStringContainsString('generativelanguage.googleapis.com', $request->url());
            $context = json_decode($request['contents'][0]['parts'][0]['text'], true);
            if (isset($context['questions'])) {
                $this->assertCount(30, $context['questions']);
                $content = $this->review();
            } else {
                $schema = $request['generationConfig']['responseJsonSchema']['properties']['questions'];
                // Reproduz a rejeição observada na API real, antes de qualquer geração.
                if (isset($schema['minItems']) || isset($schema['maxItems'])) {
                    return Http::response(['error' => ['status' => 'INVALID_ARGUMENT',
                        'message' => 'The specified schema produces a constraint that has too many states for serving.']], 400);
                }
                $this->assertSame(30, $context['count']);
                $this->assertSame(['objective' => 15, 'essay' => 15], $context['distribution']);
                $content = $overflow && !isset($context['generation_feedback'])
                    ? $this->content(31, 'Não salvar o excedente')
                    : $this->content(30, 'Geração Gemini '.(++$generated));
            }
            return Http::response(['candidates' => [['finishReason' => 'STOP',
                'content' => ['parts' => [['text' => json_encode($content)]]]]]]);
        });
        for ($i = 0; $i < 30; $i++) {
            (new GenerateBatchStep($user->id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        }
        $batch = ExamBatch::findOrFail($user->id);
        $this->assertSame(30, $batch->completed);
        $this->assertSame(0, $batch->failed, $batch->last_error ?? '');
        $statements = [];
        foreach (Exam::where('user_id', $user->id)->get() as $exam) {
            $this->assertCount(30, $exam->content['questions']);
            $this->assertSame(15, count(array_filter($exam->content['questions'], fn ($q) => $q['type'] === 'objective')));
            array_push($statements, ...array_column($exam->content['questions'], 'statement'));
        }
        $this->assertCount(900, array_unique($statements));
        Http::assertSentCount($overflow ? 90 : 60);
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('incorrectDistributions')]
    public function test_wrong_count_or_distribution_is_regenerated_once_without_truncating_questions(int $count, int $objective): void
    {
            [, , $exam] = $this->batch();
            $calls = 0;
            Http::fake(function ($request) use (&$calls, $count, $objective) {
                $context = json_decode($request['messages'][1]['content'], true);
                $calls++;
                if ($calls === 1) return $this->response($this->content($count, 'Resposta inválida', $objective));
                if ($calls === 2) {
                    $this->assertSame(5, $context['count']);
                    $this->assertArrayHasKey('generation_feedback', $context);
                }
                return $this->response(isset($context['questions']) ? $this->review()
                    : $this->content($context['count'], 'Nova resposta completa '.$calls, $context['distribution']['objective']));
            });
            $saved = app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->assertCount(30, $saved->content['questions']);
            Http::assertSentCount(14);
    }

    public function test_recovery_still_rejects_off_topic_questions(): void
    {
        [, , $exam] = $this->batch();
        $calls = 0;
        Http::fake(function ($request) use (&$calls) {
            $calls++;
            $context = json_decode($request['messages'][1]['content'], true);
            if ($calls === 1) return $this->response($this->content(31, 'Excesso'));
            return $this->response(isset($context['questions'])
                ? array_replace($this->review(), ['aligned' => false, 'offTopicQuestions' => [1]])
                : $this->content($context['count'], 'Nova resposta '.$calls, $context['distribution']['objective']));
        });
        try {
            app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->fail('A recuperação não pode pular a conferência.');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('conferência', $e->getMessage());
        }
        Http::assertSentCount(13);
        $this->assertSame([], $exam->fresh()->content['questions']);
    }

    public function test_invalid_exam_does_not_prevent_next_students_from_being_processed(): void
    {
        [$user, $batchId] = $this->batch(3);
        $calls = 0;
        Http::fake(function ($request) use (&$calls) {
            $calls++;
            if ($calls <= 2) return $this->response($this->content(31, 'Falha persistente'));
            $context = json_decode($request['messages'][1]['content'], true);
            return $this->response(isset($context['questions']) ? $this->review() : $this->content($context['count'], 'Prova '.$calls, $context['distribution']['objective']));
        });
        for ($i = 0; $i < 3; $i++) {
            (new GenerateBatchStep($user->id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        }
        $batch = ExamBatch::findOrFail($user->id);
        $this->assertSame(3, $batch->completed);
        $this->assertSame(1, $batch->failed);
        $this->assertFalse(app(BatchService::class)->running($user->id));
        $counts = Exam::where('user_id', $user->id)->get()->map(fn ($exam) => count($exam->content['questions']))->sort()->values()->all();
        $this->assertSame([0, 30, 30], $counts);
        Http::assertSentCount(28);
    }

    public function test_repeated_invalid_count_has_a_portuguese_error_and_preserves_empty_draft(): void
    {
        [, , $exam] = $this->batch();
        Http::fake(fn () => $this->response($this->content(31, 'Inválida')));
        try {
            app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->fail('Quantidade inválida não pode ser salva.');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('31 questões', $e->getMessage());
            $this->assertStringContainsString('5', $e->getMessage());
        }
        Http::assertSentCount(2);
        $this->assertSame([], $exam->fresh()->content['questions']);
    }
}
