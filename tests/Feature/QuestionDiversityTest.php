<?php

namespace Tests\Feature;

use App\Models\{User, ClassRoom, Student, Exam};
use App\Services\{AiService, ExamReview, ExamPartsService, QuestionDiversity};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class QuestionDiversityTest extends TestCase
{
    use RefreshDatabase;

    private function question(string $statement): array
    {
        return ['type' => 'essay', 'statement' => $statement, 'options' => [], 'answer' => 'Resposta de teste.', 'objective' => 'Frações', 'points' => 10];
    }

    private function review(array $changes = []): array
    {
        return array_replace(['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => [],
            'profileScopePreserved' => true, 'offProfileScopeQuestions' => [], 'adaptationAppropriate' => true,
            'insufficientAdaptationQuestions' => [], 'distinctQuestions' => true, 'similarQuestions' => []], $changes);
    }

    public function test_numeric_clones_are_detected_but_different_tasks_on_the_same_topic_are_allowed(): void
    {
        $diversity = app(QuestionDiversity::class);
        $previous = ['Calcule \\(\\frac{1}{2}+\\frac{1}{4}\\).',
            'Uma caixa tem 12 bolas vermelhas e 8 bolas azuis. Qual fração das bolas é vermelha?'];
        $questions = array_map($this->question(...), [
            'Calcule \\(\\frac{2}{3}+\\frac{1}{5}\\).',
            'Uma caixa tem 15 bolas vermelhas e 9 bolas azuis. Qual fração das bolas é vermelha?',
            'Compare as frações na tabela e justifique qual representa a maior parte da caixa.',
            'Identifique e explique o erro de um aluno que somou os denominadores das frações.',
        ]);
        $this->assertSame([0, 1], $diversity->repeatedPositions($questions, $previous));
        $this->assertSame([], $diversity->repeatedPositions([$this->question('Calcule 2 * 3.')], ['Calcule 2 + 3.']));
    }

    public function test_reference_selection_includes_similar_wording_and_internal_questions_with_a_budget(): void
    {
        $diversity = app(QuestionDiversity::class);
        $questions = [$this->question('Explique por que a luz permite que plantas produzam açúcares.'),
            $this->question('Por que plantas precisam de luz para produzir açúcares?')];
        $references = $diversity->references($questions, ['Descreva como plantas usam luz para produzir açúcares.']);
        $this->assertGreaterThanOrEqual(2, count($references));
        $this->assertSame([1,2], array_values(array_unique(array_column($references, 'question'))));
        $many = $diversity->references(array_fill(0, 30, $questions[0]), [str_repeat('plantas luz açúcares ', 200)]);
        $this->assertLessThanOrEqual(12000, array_sum(array_map(mb_strlen(...), array_column($many, 'reference'))));
    }

    public function test_review_requires_both_diversity_and_observable_adaptation(): void
    {
        $contract = app(ExamReview::class);
        $context = ['questions' => [$this->question('Compare duas frações.')], 'check_diversity' => true, 'adaptation_profile' => ['criteria' => 'Etapas curtas']];
        $this->assertSame('approved', $contract->result($this->review(), $context));
        foreach (['distinctQuestions','similarQuestions','adaptationAppropriate','insufficientAdaptationQuestions'] as $field) {
            $review = $this->review(); unset($review[$field]);
            $this->assertSame('incomplete', $contract->result($review, $context));
        }
        $this->assertSame('diversity', $contract->result($this->review(['distinctQuestions' => false, 'similarQuestions' => [1]]), $context));
        $this->assertSame('adaptation', $contract->result($this->review(['adaptationAppropriate' => false, 'insufficientAdaptationQuestions' => [1]]), $context));
        $this->assertSame('incomplete', $contract->result($this->review(['similarQuestions' => [2]]), $context));
    }

    public function test_editorial_changes_and_internal_numeric_clones_cannot_bypass_local_comparison(): void
    {
        $service = app(QuestionDiversity::class);
        $questions = array_map($this->question(...), [
            'DESCREVA o papel dos ácidos na reação de neutralização!',
            'Calcule \\(2 + 3\\).',
            'Calcule \\(4 + 5\\)?',
        ]);
        $this->assertSame([0, 2], $service->repeatedPositions($questions, [
            'Explique o papel dos acidos na reação de neutralização.',
        ]));
        foreach ([['Calcule 2 + 3.', 'Calcule 2 - 3.'], ['Calcule 2 × 3.', 'Calcule 2 ÷ 3.'],
            ['Identifique a solução ácida.', 'Identifique a solução básica.'],
            ['Qual reação ocorre?', 'Qual reação não ocorre?'],
            ['Determine α.', 'Determine β.']] as [$first, $second]) {
            $this->assertSame([], $service->repeatedPositions([$this->question($first)], [$second]));
        }
    }

    public function test_review_receives_more_than_one_distinct_reference_for_the_same_question(): void
    {
        $previous = ['Explique o papel dos ácidos e bases em uma reação de neutralização.',
            'Compare ácidos e bases em uma reação de neutralização.',
            'Analise o papel dos ácidos e bases na reação observada.'];
        $references = app(QuestionDiversity::class)->references([
            $this->question('Descreva o papel dos ácidos e bases em uma reação de neutralização.')
        ], [...$previous, $previous[0]]);
        $this->assertCount(3, $references);
        $this->assertSame([1, 1, 1], array_column($references, 'question'));
        $this->assertEqualsCanonicalizing($previous, array_column($references, 'reference'));
    }

    public function test_history_normalizes_labels_and_preserves_teacher_class_and_content_boundaries(): void
    {
        $exam = $this->fixture();
        $old = $exam->replicate();
        $old->subject = '  CIENCIAS '; $old->topics = ' FOTOSSINTESE  ';
        $old->content = ['questions' => [$this->question('Explique a função da luz na planta.')]];
        $old->save();
        foreach (['user_id', 'class_id', 'topics'] as $field) {
            $other = $old->replicate();
            if ($field === 'user_id') $other->user_id = User::factory()->create()->id;
            elseif ($field === 'class_id') {
                $room = ClassRoom::findOrFail($exam->class_id)->replicate(); $room->save();
                $other->class_id = $room->id;
            } else $other->topics = 'Eletricidade';
            $other->content = ['questions' => [$this->question('Não incluir '.$field)]];
            $other->save();
        }
        $this->assertSame(['Explique a função da luz na planta.'], app(QuestionDiversity::class)->previousStatements($exam));
    }

    public function test_simultaneous_generation_in_the_same_class_waits_without_calling_the_provider(): void
    {
        $exam = $this->fixture();
        $lock = \Illuminate\Support\Facades\Cache::lock('question-diversity:'.$exam->user_id.':'.$exam->class_id, 150);
        $this->assertTrue($lock->get());
        try {
            app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->fail('A outra geração ainda está comparando a mesma turma.');
        } catch (\App\Services\AiDeferred $waiting) {
            $this->assertSame(5, $waiting->seconds);
            $this->assertTrue($lock->isOwnedByCurrentProcess());
            Http::assertNothingSent();
            $this->assertSame([], $exam->fresh()->content['questions']);
        } finally {
            $lock->release();
        }
        $examLock = \Illuminate\Support\Facades\Cache::lock('generate:'.$exam->id, 150);
        $this->assertTrue($examLock->get());
        $examLock->release();
    }

    public function test_cosmetic_copy_is_rejected_even_if_the_provider_would_approve_it(): void
    {
        $exam = $this->fixture();
        $old = $exam->replicate();
        $old->subject = 'CIENCIAS'; $old->topics = 'FOTOSSINTESE';
        $old->content = ['questions' => [$this->question('Explique o papel da luz na fotossíntese.')]];
        $old->save();
        Http::fake(function ($request) {
            $context = json_decode($request['contents'][0]['parts'][0]['text'], true);
            $result = isset($context['questions']) ? $this->review()
                : ['instructions' => 'Leia.', 'questions' => [$this->question('DESCREVA o papel da luz na fotossintese!')]];
            return Http::response(['candidates' => [['content' => ['parts' => [['text' => json_encode($result)]]]]]]);
        });
        try {
            app(AiService::class)->generate($exam->user_id, $exam->id);
            $this->fail('A cópia não pode chegar à etapa de salvamento.');
        } catch (\Illuminate\Validation\ValidationException $error) {
            $this->assertStringContainsString('repetidas', json_encode($error->errors()));
        }
        $this->assertSame([], $exam->fresh()->content['questions']);
        Http::assertSentCount(2);
        Http::assertNotSent(fn ($request) => isset(json_decode($request['contents'][0]['parts'][0]['text'], true)['questions']));
    }

    public function test_batch_audit_is_read_only_and_reports_copies_without_student_names(): void
    {
        $first = $this->fixture();
        $first->content = ['questions' => [$this->question('Explique o papel da luz na fotossíntese.')]];
        $first->save();
        $student = Student::findOrFail($first->student_id)->replicate(); $student->code = 'A002'; $student->save();
        $second = $first->replicate(); $second->student_id = $student->id;
        $second->created_at = $first->created_at->copy()->addSecond();
        $second->content = ['questions' => [$this->question('DESCREVA o papel da luz na fotossintese!')]];
        $second->save();
        $before = Exam::orderBy('id')->get()->toJson();
        $this->artisan('provaai:audit-diversity', ['class' => $first->class_id])
            ->expectsOutput('Provas analisadas: 2; questões: 2; cópias locais: 1; candidatos semânticos: 0.')
            ->doesntExpectOutputToContain('NOME PRIVADO')->assertSuccessful();
        $this->artisan('provaai:audit-diversity', ['class' => $first->class_id, '--date' => '2026-02-31'])->assertFailed();
        $this->assertSame($before, Exam::orderBy('id')->get()->toJson());
    }

    private function fixture(): Exam
    {
        Http::swap(new \Illuminate\Http\Client\Factory);
        config(['provaai.provider' => 'gemini', 'provaai.gemini_key' => 'fixture', 'provaai.groq_key' => null,
            'provaai.gemini_only' => false, 'provaai.ollama_enabled' => false, 'provaai.gemini_requests_per_minute' => 0]);
        Http::preventStrayRequests();
        $user = User::factory()->create();
        $room = new ClassRoom; $room->forceFill(['user_id'=>$user->id,'name'=>'Turma','grade'=>'7º','subject'=>'Ciências'])->save();
        $student = new Student; $student->forceFill(['user_id'=>$user->id,'class_id'=>$room->id,'name'=>'NOME PRIVADO','code'=>'A001'])->save();
        $exam = new Exam; $exam->forceFill(['user_id'=>$user->id,'class_id'=>$room->id,'student_id'=>$student->id,'title'=>'Nova avaliação',
            'subject'=>'Ciências','topics'=>'Fotossíntese','question_count'=>1,
            'profile_snapshot'=>['name'=>'NOME PRIVADO','criteria'=>'Enunciados curtos com etapas','difficulties'=>'Leitura de textos longos','level'=>'Em desenvolvimento'],
            'content'=>['questions'=>[],'objectiveCount'=>0,'instructions'=>'Leia com atenção.']])->save();
        return $exam;
    }

    public function test_different_titles_and_individual_exams_still_compare_with_the_class_and_repair_numeric_clones(): void
    {
        foreach (['regular','recovery'] as $purpose) {
            $exam = $this->fixture(); $exam->purpose=$purpose; $exam->save();
            $previous = $exam->replicate(); $previous->title='Outro título';
            $previous->content=['questions'=>[$this->question('Uma planta recebeu luz por 6 horas durante 4 dias. Quantas horas de luz ela recebeu no total?')]]; $previous->save();
            $calls=0;
            Http::fake(function ($request) use (&$calls, $previous, $exam) {
                $context=json_decode($request['contents'][0]['parts'][0]['text'],true);
                $this->assertStringNotContainsString('NOME PRIVADO',$request->body());
                if (isset($context['questions'])) {
                    $this->assertTrue($context['check_diversity']);
                    $this->assertSame($exam->profile_snapshot['criteria'],$context['adaptation_profile']['criteria']);
                    $result=$this->review();
                } else {
                    $calls++;
                    $this->assertContains($previous->content['questions'][0]['statement'],$context['exclude']);
                    if($calls===2)$this->assertNotEmpty($context['repeated_statements']);
                    $result=['instructions'=>'Leia.', 'questions'=>[$this->question($calls===1
                        ? 'Uma planta recebeu luz por 8 horas durante 3 dias. Quantas horas de luz ela recebeu no total?'
                        : 'Observe duas plantas: uma recebeu luz, outra ficou no escuro. Explique qual condição favorece a produção de açúcar e por quê.')]];
                }
                return Http::response(['candidates'=>[['content'=>['parts'=>[['text'=>json_encode($result)]]]]]]);
            });
            $saved=app(AiService::class)->generate($exam->user_id,$exam->id);
            $this->assertSame(2,$calls);
            $this->assertStringStartsWith('Observe duas plantas',$saved->content['questions'][0]['statement']);
            Http::assertSentCount(3);
        }
    }

    public function test_semantic_or_personalization_rejection_never_saves_the_generic_exam(): void
    {
        foreach (['diversity','adaptation'] as $reason) {
            $exam=$this->fixture();
            Http::fake(function ($request) use ($reason) {
                $context=json_decode($request['contents'][0]['parts'][0]['text'],true);
                $result=isset($context['questions']) ? $this->review($reason==='diversity'
                    ? ['distinctQuestions'=>false,'similarQuestions'=>[1]]
                    : ['adaptationAppropriate'=>false,'insufficientAdaptationQuestions'=>[1]])
                    : ['instructions'=>'Leia.','questions'=>[$this->question('Explique o processo completo da fotossíntese.')]];
                return Http::response(['candidates'=>[['content'=>['parts'=>[['text'=>json_encode($result)]]]]]]);
            });
            try { app(AiService::class)->generate($exam->user_id,$exam->id); $this->fail('Parecer negativo não pode salvar a prova.'); }
            catch (\RuntimeException $error) { $this->assertStringContainsString($reason==='diversity'?'semelhantes':'adaptação', $error->getMessage()); }
            $this->assertSame([],$exam->fresh()->content['questions']);
        }
    }

    public function test_two_profiles_receive_their_own_context_without_an_extra_mandatory_call(): void
    {
        $first=$this->fixture();
        $second=$first->replicate();
        $second->profile_snapshot=['criteria'=>'Justificar conclusões com autonomia','difficulties'=>'','level'=>'Avançado'];
        $second->save();
        $profiles=[];
        Http::fake(function ($request) use (&$profiles) {
            $context=json_decode($request['contents'][0]['parts'][0]['text'],true);
            $this->assertSame('Fotossíntese',$context['topics']);
            if(isset($context['questions'])) {
                $this->assertSame(end($profiles),$context['adaptation_profile']);
                $result=$this->review();
            } else {
                $profiles[]=$context['profile'];
                $statement=$context['profile']['level']==='Avançado'
                    ? 'Planeje uma investigação para testar o efeito da luz na produção de açúcares e justifique os controles.'
                    : 'Uma planta está no escuro. Primeiro identifique o recurso que falta. Depois explique seu papel na fotossíntese.';
                $result=['instructions'=>'Leia.','questions'=>[$this->question($statement)]];
            }
            return Http::response(['candidates'=>[['content'=>['parts'=>[['text'=>json_encode($result)]]]]]]);
        });
        app(AiService::class)->generate($first->user_id,$first->id);
        app(AiService::class)->generate($second->user_id,$second->id);
        $this->assertCount(2,$profiles);
        $this->assertNotSame($profiles[0],$profiles[1]);
        $this->assertArrayNotHasKey('name',$profiles[0]);
        $this->assertNotSame($first->fresh()->content['questions'],$second->fresh()->content['questions']);
        Http::assertSentCount(4);
    }

    public function test_chunked_review_remaps_similarity_positions_and_references(): void
    {
        $positive=$this->review();
        $service=new class($positive) extends ExamPartsService {
            public array $inputs=[];
            public function __construct(private array $positive) {}
            protected function request(string $stage,array $context,string $uid,\Closure $remaining,?\App\Services\AiGenerationProgress $progress,bool $jsonOnly=false): array {
                $this->inputs[]=$context;
                return count($this->inputs)===2 ? array_replace($this->positive,['distinctQuestions'=>false,'similarQuestions'=>[1]]) : $this->positive;
            }
        };
        $context=['questions'=>array_fill(0,6,$this->question('Explique o papel da luz.')),'check_diversity'=>true,
            'diversity_reference'=>[['question'=>6,'reference'=>'Descreva o papel da luz.']]];
        $review=$service->run('review',$context,'fixture',fn()=>100,null);
        $this->assertSame([6],$review['similarQuestions']);
        $this->assertSame([],$service->inputs[0]['diversity_reference']);
        $this->assertSame(1,$service->inputs[1]['diversity_reference'][0]['question']);
        $this->assertCount(2,$service->inputs);
    }
}
