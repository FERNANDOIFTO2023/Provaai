<?php

namespace Tests\Feature;

use App\Models\{ClassRoom, Exam, Student, User};
use App\Services\{AiService, ExternalResearch};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Http, Queue};
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AssessmentScopeTest extends TestCase
{
    use RefreshDatabase;

    private function exam(string $purpose = 'regular', string $topics = 'Frações e porcentagens', ?array $sources = null): Exam
    {
        $user = User::factory()->create();
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => 'Turma de teste', 'grade' => '7º ano', 'subject' => 'Matemática'])->save();
        $student = new Student;
        $student->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'name' => 'NOME PRIVADO', 'code' => 'CODIGO PRIVADO',
            'difficulties' => 'CÁLCULO 1', 'criteria' => 'Praticar integrais. Usar frases curtas.', 'level' => 'Avançado'])->save();
        $exam = new Exam;
        $exam->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'student_id' => $student->id,
            'purpose' => $purpose, 'title' => 'Avaliação', 'subject' => 'MATEMATICA', 'topics' => $topics, 'question_count' => 1,
            'profile_snapshot' => $student->only(['name', 'code', 'difficulties', 'criteria', 'level']), 'source_snapshot' => $sources,
            'content' => ['instructions' => 'Leia com atenção.', 'questions' => [], 'objectiveCount' => 0]])->save();
        $this->actingAs($user);
        Http::preventStrayRequests();

        return $exam;
    }

    private function generated(): array
    {
        return ['instructions' => 'Responda.', 'questions' => [['statement' => 'Escreva a fração correspondente a 50 por cento.',
            'type' => 'essay', 'options' => [], 'answer' => 'Uma metade.', 'objective' => 'Relacionar frações e porcentagens', 'points' => 10]]];
    }

    private function approved(): array
    {
        return ['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [], 'distinctQuestions' => true, 'similarQuestions' => [], 'adaptationAppropriate' => true, 'insufficientAdaptationQuestions' => [], 'sourcesGrounded' => true,
            'offSourceQuestions' => [], 'profileScopePreserved' => true, 'offProfileScopeQuestions' => []];
    }

    public static function purposes(): array
    {
        return [['regular'], ['recovery']];
    }

    #[DataProvider('purposes')]
    public function test_subject_repeated_as_content_is_rejected_before_queue_or_provider(string $purpose): void
    {
        Queue::fake();
        config(['provaai.gemini_key' => 'test']);
        $exam = $this->exam($purpose, '  Matemática!  ');
        if ($purpose === 'recovery') {
            $this->postJson('/api/data/sala_recovery_students', ['op' => 'upsert', 'values' => ['student_id' => $exam->student_id]])->assertOk();
        }
        $this->postJson('/api/actions/sala_begin_exam_batch', ['p_input' => [
            'classId' => $exam->class_id, 'students' => [$exam->student_id], 'purpose' => $purpose, 'title' => 'Avaliação',
            'subject' => $exam->subject, 'topics' => $exam->topics, 'count' => 1, 'objectiveCount' => 0, 'choice' => 'builtin',
        ]])->assertUnprocessable()->assertJsonValidationErrors('topics');
        $this->assertDatabaseCount('sala_exams', 1);
        $this->assertDatabaseCount('sala_exam_batches', 0);
        $this->postJson('/api/generate', ['examId' => $exam->id])->assertUnprocessable()->assertJsonValidationErrors('topics');
        $this->postJson('/api/actions/sala_begin_exam_batch', ['p_input' => ['retry' => $exam->id]])
            ->assertUnprocessable()->assertJsonValidationErrors('topics');
        Queue::assertNothingPushed();
        Http::assertNothingSent();
        $this->assertSame([], $exam->fresh()->content['questions']);
    }

    public static function modes(): array
    {
        return [
            ['regular', 'none', 'gemini'], ['recovery', 'none', 'groq'],
            ['regular', 'strict', 'mistral'], ['recovery', 'strict', 'gemini'],
            ['regular', 'external', 'groq'], ['recovery', 'external', 'mistral'],
        ];
    }

    #[DataProvider('modes')]
    public function test_generation_and_review_use_the_same_scope_and_audit_profile_bias(string $purpose, string $mode, string $provider): void
    {
        $sources = $mode === 'none' ? null : ['allow_external' => $mode === 'external',
            'materials' => [['text' => 'Frações e porcentagens: uma metade equivale a 50 por cento.']]];
        $exam = $this->exam($purpose, $sources ? 'MATEMATICA' : 'Frações e porcentagens', $sources);
        config(['provaai.provider' => $provider === 'mistral' ? 'mistral' : 'gemini',
            'provaai.gemini_key' => $provider === 'gemini' ? 'test' : null,
            'provaai.groq_key' => $provider === 'groq' ? 'test' : null, 'provaai.mistral_key' => 'test']);
        $research = $this->mock(ExternalResearch::class);
        if ($mode === 'external') $research->shouldReceive('find')->once()->with($exam->user_id, $exam->class_id, $exam->subject, $exam->topics)
            ->andReturn(['text' => 'Pesquisa sobre frações e porcentagens.']);
        else $research->shouldNotReceive('find');
        Http::fake(function ($request) use ($exam, $sources, $mode, $provider) {
            $gemini = $provider === 'gemini';
            $context = json_decode($gemini ? $request['contents'][0]['parts'][0]['text'] : $request['messages'][1]['content'], true);
            $this->assertSame($exam->subject, $context['subject']);
            $this->assertSame($exam->topics, $context['topics']);
            $this->assertSame('7º ano', $context['education_level']);
            $this->assertSame($sources, $context['sources'] ?? null);
            $this->assertStringNotContainsString('NOME PRIVADO', $request->body());
            $this->assertStringNotContainsString('CODIGO PRIVADO', $request->body());
            if ($mode === 'external') $this->assertSame('Pesquisa sobre frações e porcentagens.', $context['external_research']);
            if (isset($context['questions'])) {
                $this->assertSame('CÁLCULO 1', $context['adaptation_profile']['difficulties']);
                $this->assertSame('Praticar integrais. Usar frases curtas.', $context['adaptation_profile']['criteria']);
                $result = $this->approved();
            } else {
                $this->assertSame('CÁLCULO 1', $context['profile']['difficulties']);
                $result = $this->generated();
            }
            return $gemini
                ? Http::response(['candidates' => [['content' => ['parts' => [['text' => json_encode($result)]]]]]])
                : Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => json_encode($result)]]]]);
        });
        $saved = app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame($this->generated()['questions'], $saved->content['questions']);
        $this->assertSame($exam->topics, $saved->topics);
        $this->assertSame($sources, $saved->source_snapshot);
        Http::assertSentCount(2);
    }

    public static function invalidReviews(): array
    {
        return [
            'desvio identificado' => [['profileScopePreserved' => false, 'offProfileScopeQuestions' => [1]]],
            'parecer ausente' => [[]],
            'parecer contraditório' => [['profileScopePreserved' => true, 'offProfileScopeQuestions' => [1]]],
            'booleano inválido' => [['profileScopePreserved' => 'true', 'offProfileScopeQuestions' => []]],
        ];
    }

    #[DataProvider('invalidReviews')]
    public function test_profile_scope_must_be_confirmed_before_questions_are_saved(array $audit): void
    {
        config(['provaai.gemini_key' => 'test', 'provaai.groq_key' => null]);
        $exam = $this->exam();
        $wrong = $this->generated();
        $wrong['questions'][0] = ['statement' => 'Calcule a derivada de x ao quadrado.', 'type' => 'essay', 'options' => [],
            'answer' => 'Duas vezes x.', 'objective' => 'Aplicar derivação', 'points' => 10];
        $response = fn ($value) => ['candidates' => [['content' => ['parts' => [['text' => json_encode($value)]]]]]];
        Http::fakeSequence()->push($response($wrong))->push($response([
            'aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [], 'distinctQuestions' => true, 'similarQuestions' => [], 'adaptationAppropriate' => true, 'insufficientAdaptationQuestions' => [], ...$audit,
        ]));
        try {
            app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->fail('A prova não pode ser salva sem a conferência do perfil.');
        } catch (\RuntimeException $error) {
            $this->assertStringContainsString('rascunho foi preservado', $error->getMessage());
        }
        $this->assertSame([], $exam->fresh()->content['questions']);
        $this->assertSame('draft', $exam->fresh()->status);
        Http::assertSentCount(2);
    }

    public function test_calculus_requested_by_the_teacher_remains_allowed(): void
    {
        config(['provaai.gemini_key' => 'test', 'provaai.groq_key' => null]);
        $exam = $this->exam('recovery', 'Derivadas de funções polinomiais');
        $content = $this->generated();
        $content['questions'][0] = ['statement' => 'Calcule a derivada de x ao quadrado.', 'type' => 'essay', 'options' => [],
            'answer' => 'Duas vezes x.', 'objective' => 'Aplicar derivação', 'points' => 10];
        $response = fn ($value) => ['candidates' => [['content' => ['parts' => [['text' => json_encode($value)]]]]]];
        Http::fakeSequence()->push($response($content))->push($response($this->approved()));
        $saved = app(AiService::class)->generate($exam->user_id, $exam->id);
        $this->assertSame($content['questions'], $saved->content['questions']);
        Http::assertSentCount(2);
    }
}
