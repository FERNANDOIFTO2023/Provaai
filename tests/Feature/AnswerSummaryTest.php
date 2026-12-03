<?php

namespace Tests\Feature;

use App\Models\{ClassRoom, Exam, Student, User};
use App\Services\DocumentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** O resumo deve usar somente provas aprovadas da conta, na ordem de impressão. */
class AnswerSummaryTest extends TestCase
{
    use RefreshDatabase;

    private function exam(User $user, ?ClassRoom $room = null): Exam
    {
        if (!$room) {
            $room = new ClassRoom;
            $room->forceFill(['user_id' => $user->id, 'name' => '7º A', 'subject' => 'Matemática', 'grade' => '7'])->save();
        }
        $student = new Student;
        $student->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'name' => 'Ana', 'code' => 'A'.(Student::where('class_id', $room->id)->count() + 1)])->save();
        $exam = new Exam;
        $exam->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'student_id' => $student->id, 'title' => 'Frações', 'subject' => 'Matemática', 'topics' => 'Frações',
            'question_count' => 1, 'status' => 'approved', 'profile_snapshot' => ['name' => 'Ana', 'code' => $student->code],
            'content' => ['instructions' => 'Responda.', 'questions' => [['type' => 'essay', 'statement' => 'Enunciado reservado', 'options' => [], 'answer' => '\\(\\frac{1}{2}\\)', 'points' => 10, 'objective' => 'Calcular']]]])->save();
        return $exam;
    }

    public function test_summary_preserves_requested_order_and_ignores_client_answers(): void
    {
        $user = User::factory()->create(); $first = $this->exam($user);
        $second = $this->exam($user, ClassRoom::findOrFail($first->class_id));
        $this->mock(DocumentService::class)->shouldReceive('answerSummary')->once()
            ->withArgs(fn ($exams, $owner) => $owner->id === $user->id && array_map(fn ($exam) => $exam->id, $exams) === [$second->id, $first->id]
                && $exams[0]->content['questions'][0]['answer'] === '\\(\\frac{1}{2}\\)')
            ->andReturn('%PDF-test');
        $this->actingAs($user)->postJson('/api/export/answer-summary', ['ids' => [$second->id, $first->id], 'answers' => ['FORJADA']])
            ->assertOk()->assertHeader('Content-Type', 'application/pdf')->assertHeader('X-Document-Length', '9');
    }

    public function test_summary_rejects_anonymous_foreign_draft_duplicate_and_mixed_classes(): void
    {
        $user = User::factory()->create(); $exam = $this->exam($user);
        $foreign = $this->exam(User::factory()->create()); $otherClass = $this->exam($user);
        $this->mock(DocumentService::class)->shouldNotReceive('answerSummary');
        $this->postJson('/api/export/answer-summary', ['ids' => [$exam->id]])->assertUnauthorized();
        $this->actingAs($user);
        $this->postJson('/api/export/answer-summary', ['ids' => [$exam->id, $foreign->id]])->assertNotFound();
        $this->postJson('/api/export/answer-summary', ['ids' => [$exam->id, $exam->id]])->assertUnprocessable();
        $this->postJson('/api/export/answer-summary', ['ids' => [$exam->id, $otherClass->id]])->assertUnprocessable();
        $this->postJson('/api/export/answer-summary', ['ids' => []])->assertUnprocessable();
        $this->postJson('/api/export/answer-summary', ['ids' => array_fill(0, 101, $exam->id)])->assertUnprocessable();
        $exam->status = 'draft'; $exam->save();
        $this->postJson('/api/export/answer-summary', ['ids' => [$exam->id]])->assertConflict();
    }

    public function test_real_summary_converts_math_and_caches_identical_request(): void
    {
        $user = User::factory()->create(); $exam = $this->exam($user);
        $this->actingAs($user);
        $response = $this->postJson('/api/export/answer-summary', ['ids' => [$exam->id]])->assertOk();
        $this->assertStringStartsWith('%PDF-', $response->getContent());
        $this->partialMock(DocumentService::class)->shouldNotReceive('run');
        $cached = $this->postJson('/api/export/answer-summary', ['ids' => [$exam->id]])->assertOk();
        $this->assertSame($response->getContent(), $cached->getContent());
    }

    public function test_failed_conversion_returns_error_instead_of_partial_pdf(): void
    {
        $user = User::factory()->create(); $exam = $this->exam($user);
        $this->mock(DocumentService::class)->shouldReceive('answerSummary')->once()->andThrow(new \RuntimeException('Falha na conversão'));
        $this->actingAs($user)->postJson('/api/export/answer-summary', ['ids' => [$exam->id]])->assertUnprocessable()->assertJsonPath('error', 'Falha na conversão');
    }
}
