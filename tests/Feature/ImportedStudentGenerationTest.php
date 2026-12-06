<?php

namespace Tests\Feature;

use App\Jobs\GenerateBatchStep;
use App\Models\{ClassMaterial, ClassRoom, Exam, ExamBatch, Student, User};
use App\Services\{AiService, BatchService, DocumentService, ExternalResearch};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Http, Queue};
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Importação e geração reais no backend; somente a resposta do provedor externo é simulada. */
class ImportedStudentGenerationTest extends TestCase
{
    use RefreshDatabase;

    public static function contexts(): array
    {
        return [
            'coletiva sem anexos Gemini' => ['regular', 'none', 'gemini'],
            'individual sem anexos Groq' => ['recovery', 'none', 'groq'],
            'coletiva restrita Groq' => ['regular', 'strict', 'groq'],
            'individual restrita Gemini' => ['recovery', 'strict', 'gemini'],
            'coletiva pesquisa externa Gemini' => ['regular', 'external', 'gemini'],
            'individual pesquisa externa Groq' => ['recovery', 'external', 'groq'],
        ];
    }

    private function room(User $user, string $subject): ClassRoom
    {
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => $subject, 'subject' => $subject, 'grade' => '7º ano'])->save();
        return $room;
    }

    private function material(ClassRoom $room, string $text): void
    {
        $material = new ClassMaterial;
        $material->forceFill(['user_id' => $room->user_id, 'class_id' => $room->id, 'filename' => 'aula.pdf',
            'path' => 'class-materials/'.$room->id.'/aula.pdf', 'size' => 100, 'extracted_text' => $text])->save();
    }

    private function setupCopy(): array
    {
        Queue::fake(); Http::preventStrayRequests();
        $user = User::factory()->create();
        $source = $this->room($user, 'História');
        $target = $this->room($user, 'Ciências');
        $student = new Student;
        $student->forceFill(['user_id' => $user->id, 'class_id' => $source->id, 'name' => 'Nome privado importado',
            'code' => 'A099', 'level' => 'Intermediário', 'difficulties' => 'Leitura', 'criteria' => 'Frases curtas'])->save();
        $this->actingAs($user)->postJson('/api/students/import-existing', ['student_id' => $student->id, 'class_id' => $target->id])
            ->assertCreated()->assertJsonPath('students.0.code', 'A001');
        $copy = Student::where('class_id', $target->id)->sole();
        return [$user, $source, $target, $student, $copy];
    }

    private function input(ClassRoom $room, Student $student, string $purpose = 'regular'): array
    {
        return ['classId' => $room->id, 'students' => [$student->id], 'title' => 'Avaliação de plantas',
            'subject' => $room->subject, 'topics' => 'Fotossíntese', 'count' => 10, 'objectiveCount' => 5,
            'choice' => 'builtin', 'expectedTemplateId' => null, 'purpose' => $purpose];
    }

    #[DataProvider('contexts')]
    public function test_imported_profile_generates_in_destination_without_changing_origin(string $purpose, string $mode, string $provider): void
    {
        [$user, $source, $target, $student, $copy] = $this->setupCopy();
        config(['provaai.provider' => 'gemini', 'provaai.gemini_key' => $provider === 'gemini' ? 'test' : null,
            'provaai.groq_key' => $provider === 'groq' ? 'test' : null]);
        $this->material($source, 'MATERIAL EXCLUSIVO DA ORIGEM');
        $target->update(['allow_external_sources' => $mode === 'external']);
        if ($mode !== 'none') $this->material($target, 'Fotossíntese: plantas usam luz para produzir açúcares.');

        // Alterar ou inativar o original não pode alterar o perfil da cópia usada na nova turma.
        $student->update(['criteria' => 'CRITÉRIO EXCLUSIVO DA ORIGEM', 'archived_at' => now()]);
        $source->update(['archived_at' => now()]);
        $copy->update(['criteria' => 'Critério específico do destino']);
        $oldExam = new Exam;
        $oldExam->forceFill(['user_id' => $user->id, 'class_id' => $source->id, 'student_id' => $student->id,
            'title' => 'História antiga', 'subject' => 'História', 'topics' => 'Roma', 'question_count' => 1,
            'content' => ['instructions' => '', 'questions' => [['statement' => 'QUESTÃO EXCLUSIVA DA ORIGEM']]],
            'profile_snapshot' => $student->only(['name', 'code', 'criteria'])])->save();
        $originalExam = $oldExam->fresh()->toArray();
        $originalStudent = $student->fresh()->toArray();

        if ($purpose === 'recovery') {
            $this->postJson('/api/data/sala_recovery_students', ['op' => 'upsert', 'values' => ['student_id' => $copy->id]])->assertOk();
        }
        $this->mock(DocumentService::class)->shouldNotReceive('run');
        $research = $this->mock(ExternalResearch::class);
        if ($mode === 'external') {
            $research->shouldReceive('find')->once()->with($user->id, $target->id, 'Ciências', 'Fotossíntese')
                ->andReturn(['text' => 'Pesquisa autorizada no destino', 'sources' => [], 'suggestions' => '', 'searched_at' => now()->toISOString()]);
        } else $research->shouldNotReceive('find');

        $generationCalls = 0;
        Http::fake(function ($request) use ($mode, $purpose, &$generationCalls) {
            $context = json_decode($request['contents'][0]['parts'][0]['text'] ?? $request['messages'][1]['content'], true);
            $encoded = json_encode($context, JSON_UNESCAPED_UNICODE);
            foreach (['MATERIAL EXCLUSIVO DA ORIGEM', 'CRITÉRIO EXCLUSIVO DA ORIGEM', 'QUESTÃO EXCLUSIVA DA ORIGEM', 'Nome privado importado', 'A099', 'A001'] as $private) {
                $this->assertStringNotContainsString($private, $encoded);
            }
            $this->assertSame('Ciências', $context['subject']);
            $this->assertSame('Fotossíntese', $context['topics']);
            if ($mode === 'none') $this->assertEmpty($context['sources'] ?? null);
            else {
                $this->assertSame('Fotossíntese: plantas usam luz para produzir açúcares.', $context['sources']['materials'][0]['text']);
                $this->assertSame($mode === 'external', $context['sources']['allow_external']);
            }
            if (isset($context['questions'])) {
                $this->assertCount(($context['review_scope'] ?? '') === 'question_slice' ? 5 : 10, $context['questions']);
                $result = ['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [], 'distinctQuestions' => true, 'similarQuestions' => [], 'adaptationAppropriate' => true, 'insufficientAdaptationQuestions' => [], 'sourcesGrounded' => true, 'offSourceQuestions' => [], 'profileScopePreserved' => true, 'offProfileScopeQuestions' => []];
            } else {
                $generationCalls++;
                $this->assertSame($purpose === 'recovery' ? 'Prova individual' : 'Prova coletiva', $context['purpose']);
                $this->assertSame(['difficulties' => 'Leitura', 'criteria' => 'Critério específico do destino', 'level' => 'Intermediário'], $context['profile']);
                $this->assertSame(isset($context['exam_part']) ? 5 : 10, $context['count']);
                $this->assertSame($context['count'], array_sum($context['distribution']));
                $first = $context['exam_part']['first_question'] ?? 1;
                $this->assertCount($first - 1, $context['exclude']);
                if ($mode === 'external') $this->assertSame('Pesquisa autorizada no destino', $context['external_research']);
                $questions = [];
                for ($i = 1; $i <= $context['count']; $i++) {
                    $number = $first + $i - 1;
                    $questions[] = ['type' => $i <= $context['distribution']['objective'] ? 'objective' : 'essay', 'statement' => "Questão nova de fotossíntese número $number",
                        'options' => $i <= $context['distribution']['objective'] ? ['Luz', 'Vento', 'Rocha', 'Areia'] : [], 'answer' => 'Luz',
                        'objective' => 'Compreender fotossíntese', 'points' => 1];
                }
                $result = ['instructions' => 'Responda.', 'questions' => $questions];
            }
            return Http::response(isset($request['messages'])
                ? ['choices' => [['finish_reason' => 'stop', 'message' => ['content' => json_encode($result)]]]]
                : ['candidates' => [['content' => ['parts' => [['text' => json_encode($result)]]]]]]);
        });

        $response = $this->postJson('/api/actions/sala_begin_exam_batch', ['p_input' => $this->input($target, $copy, $purpose)])->assertOk();
        $batchId = $response->json('data');
        Queue::assertPushed(GenerateBatchStep::class, fn ($job) => $job->batchId === $batchId);
        $exam = Exam::where('class_id', $target->id)->sole();
        $this->assertSame($copy->id, $exam->student_id);
        $this->assertSame('A001', $exam->profile_snapshot['code']);
        $this->assertSame([], $exam->content['questions']);
        (new GenerateBatchStep($user->id, $batchId))->handle(app(BatchService::class), app(AiService::class));
        $batch = ExamBatch::findOrFail($user->id);
        $this->assertSame(0, $batch->failed, $batch->last_error ?? '');
        $this->assertSame(1, $batch->completed);
        $this->assertCount(10, $exam->fresh()->content['questions']);
        $this->assertSame('draft', $exam->fresh()->status);
        $this->assertSame($purpose, $exam->fresh()->purpose);
        $this->assertSame($provider === 'groq' ? 2 : 1, $generationCalls);
        Http::assertSentCount($provider === 'groq' ? 5 : 2);
        $this->assertSame($originalExam, $oldExam->fresh()->toArray());
        $this->assertSame($originalStudent, $student->fresh()->toArray());
    }

    public function test_generation_rejects_original_id_in_destination_and_rolls_back_mixed_selection(): void
    {
        [$user, $source, $target, $student, $copy] = $this->setupCopy();
        $input = $this->input($target, $copy);
        // A primeira posição é válida: uma segunda posição inválida não pode deixar rascunho parcial.
        $input['students'] = [$copy->id, $student->id];
        $this->postJson('/api/actions/sala_begin_exam_batch', ['p_input' => $input])->assertNotFound();
        $this->assertDatabaseCount('sala_exams', 0);
        $this->assertDatabaseCount('sala_exam_batches', 0);
        Queue::assertNothingPushed();
        Http::assertNothingSent();

        $copy->update(['archived_at' => now()]);
        $this->postJson('/api/actions/sala_begin_exam_batch', ['p_input' => $this->input($target, $copy)])->assertNotFound();
        $copy->update(['archived_at' => null]);
        $target->update(['archived_at' => now()]);
        $this->postJson('/api/actions/sala_begin_exam_batch', ['p_input' => $this->input($target, $copy)])->assertNotFound();
        $this->assertDatabaseCount('sala_exams', 0);
    }
}
