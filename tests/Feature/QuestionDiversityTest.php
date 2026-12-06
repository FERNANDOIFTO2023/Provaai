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
        $this->assertCount(2, $references);
        $this->assertSame([1,2], array_column($references, 'question'));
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
