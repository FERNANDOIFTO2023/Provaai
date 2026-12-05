<?php

namespace Tests\Feature;

use App\Jobs\GenerateBatchStep;
use App\Models\{ClassRoom, Exam, ExamBatch, LocalAiTask, Student, User};
use App\Services\{AiService, BatchService};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Http, Queue};
use Illuminate\Support\Str;
use Tests\TestCase;

class OllamaFallbackTest extends TestCase
{
    use RefreshDatabase;

    private string $token = 'local-worker-test-token-with-at-least-32-characters';

    private function setupBatch(): array
    {
        config(['provaai.provider' => 'gemini', 'provaai.gemini_key' => 'gemini-test', 'provaai.groq_key' => 'groq-test',
            'provaai.ollama_enabled' => true, 'provaai.ollama_worker_token' => $this->token]);
        Http::preventStrayRequests();
        Queue::fake();
        $user = User::factory()->create();
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => 'Turma fictícia', 'grade' => '7', 'subject' => 'Ciências'])->save();
        $student = new Student;
        $student->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'name' => 'NOME RESERVADO', 'code' => 'A001',
            'level' => 'Intermediário', 'difficulties' => 'Cálculo 1', 'criteria' => 'Frases curtas'])->save();
        $id = app(BatchService::class)->begin($user->id, ['classId' => $room->id, 'students' => [$student->id],
            'title' => 'Avaliação', 'subject' => 'Ciências', 'topics' => 'Fotossíntese', 'count' => 1, 'objectiveCount' => 0, 'choice' => 'builtin']);
        return [$user->id, $id, Exam::where('user_id', $user->id)->firstOrFail()];
    }

    private function step(string $uid, string $id): void
    {
        (new GenerateBatchStep($uid, $id))->handle(app(BatchService::class), app(AiService::class));
    }

    private function content(): array
    {
        return ['instructions' => 'Explique.', 'questions' => [['type' => 'essay', 'statement' => 'Qual é o papel da luz na fotossíntese?',
            'options' => [], 'answer' => 'Fornece energia para produzir açúcares.', 'objective' => 'Fotossíntese', 'points' => 10]]];
    }

    private function finishLocal(array $result): void
    {
        $task = $this->withToken($this->token)->postJson('/api/local-ai/claim')->assertOk()->json();
        $this->assertStringNotContainsString('NOME RESERVADO', json_encode($task));
        $data = ['lease' => $task['lease'], 'result' => $result, 'input_tokens' => 100, 'output_tokens' => 40, 'duration_ms' => 50];
        $this->postJson('/api/local-ai/'.$task['id'].'/complete', $data)->assertNoContent();
        $this->postJson('/api/local-ai/'.$task['id'].'/complete', $data)->assertNoContent();
    }

    public static function groqFailures(): array { return [[429], [503], [400], [413]]; }

    #[\PHPUnit\Framework\Attributes\DataProvider('groqFailures')]
    public function test_gemini_then_groq_then_local_and_resume_without_repeating_cloud_calls(int $status): void
    {
        [$uid, $id, $exam] = $this->setupBatch();
        $calls = [];
        Http::fake(function ($request) use (&$calls, $status) {
            $calls[] = str_contains($request->url(), 'groq.com') ? 'groq' : 'gemini';
            return Http::response([], $status);
        });
        $this->step($uid, $id);
        $this->assertSame(['gemini', 'groq'], $calls);
        $this->assertSame('waiting_local', ExamBatch::find($uid)->stage);
        $this->assertSame(0, ExamBatch::find($uid)->failed);
        $this->assertSame([], $exam->fresh()->content['questions']);
        $this->assertSame(1, LocalAiTask::count());
        $this->assertStringNotContainsString('Fotossíntese', DB::table('local_ai_tasks')->value('payload'));
        $this->finishLocal($this->content());
        $this->travel(31)->seconds();
        $this->step($uid, $id);
        $this->assertSame([], $exam->fresh()->content['questions'], 'Geração não pode pular a revisão.');
        $this->finishLocal(['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [],
            'profileScopePreserved' => true, 'offProfileScopeQuestions' => []]);
        $this->travel(31)->seconds();
        $this->step($uid, $id);
        $this->assertCount(1, $exam->fresh()->content['questions']);
        $this->assertEqualsWithDelta(10, array_sum(array_column($exam->fresh()->content['questions'], 'points')), .0001);
        $this->assertSame(1, ExamBatch::find($uid)->completed);
        $this->assertSame(0, ExamBatch::find($uid)->failed);
        $this->assertSame(['gemini', 'groq'], $calls);
        $this->assertSame(2, DB::table('ai_usage_events')->where('provider', 'ollama')->count());
    }

    public function test_worker_requires_dedicated_token_and_stale_worker_cannot_replace_results(): void
    {
        [$uid, $id] = $this->setupBatch();
        Http::fake(fn () => Http::response([], 503));
        $this->step($uid, $id);
        $this->postJson('/api/local-ai/claim')->assertUnauthorized();
        $this->actingAs(User::find($uid))->postJson('/api/local-ai/claim')->assertUnauthorized();
        $first = $this->withToken($this->token)->postJson('/api/local-ai/claim')->assertOk()->json();
        $this->postJson('/api/local-ai/claim')->assertNoContent();
        $this->travel(13)->minutes();
        $second = $this->postJson('/api/local-ai/claim')->assertOk()->json();
        $this->assertSame($first['id'], $second['id']);
        $this->assertNotSame($first['lease'], $second['lease']);
        $this->postJson('/api/local-ai/'.$first['id'].'/complete', ['lease' => $first['lease'], 'result' => $this->content(), 'duration_ms' => 1])->assertNotFound();
        $this->postJson('/api/local-ai/'.Str::uuid().'/complete', ['lease' => $second['lease'], 'result' => $this->content(), 'duration_ms' => 1])->assertNotFound();
        $this->travel(13)->minutes();
        $this->postJson('/api/local-ai/claim')->assertNoContent();
        $this->assertSame('failed', LocalAiTask::first()->status);
    }

    public function test_disabled_connector_has_no_public_queue_access(): void
    {
        $this->setupBatch();
        config(['provaai.ollama_enabled' => false]);
        $this->withToken($this->token)->postJson('/api/local-ai/claim')->assertNotFound();
    }

    public function test_proxy_compatible_header_requires_the_exact_worker_secret(): void
    {
        $this->setupBatch();
        $this->withHeader('X-Provaai-Worker-Token', 'invalid')->postJson('/api/local-ai/claim')->assertUnauthorized();
        $this->withHeader('X-Provaai-Worker-Token', $this->token)->postJson('/api/local-ai/claim')->assertNoContent();
        // Uma credencial específica incorreta não deve cair silenciosamente no Bearer.
        $this->withToken($this->token)->withHeader('X-Provaai-Worker-Token', 'invalid')
            ->postJson('/api/local-ai/claim')->assertUnauthorized();
    }

    public function test_local_invalid_result_never_becomes_a_downloadable_exam(): void
    {
        [$uid, $id, $exam] = $this->setupBatch();
        Http::fake(fn () => Http::response([], 503));
        $this->step($uid, $id);
        $this->finishLocal(['instructions' => 'Sem questões', 'questions' => []]);
        // O reparo permanece limitado, mesmo quando cada retomada usa um novo worker.
        for ($i = 0; $i < 6 && ExamBatch::find($uid)->completed === 0; $i++) {
            $this->travel(31)->seconds();
            $this->step($uid, $id);
            if (LocalAiTask::where('status', 'pending')->exists()) $this->finishLocal(['instructions' => 'Sem questões', 'questions' => []]);
        }
        $this->assertSame([], $exam->fresh()->content['questions']);
        $this->assertSame(1, ExamBatch::find($uid)->failed);
        $this->assertLessThanOrEqual(4, LocalAiTask::count());
    }

    public function test_expired_tasks_are_removed_including_their_encrypted_contents(): void
    {
        [$uid, $id] = $this->setupBatch();
        Http::fake(fn () => Http::response([], 503));
        $this->step($uid, $id);
        $this->travel(121)->minutes();
        $this->withToken($this->token)->postJson('/api/local-ai/claim')->assertNoContent();
        $this->assertSame(0, LocalAiTask::count());
    }
}
