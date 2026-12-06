<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

/** Divide provas extensas sem cortar questões, anexos ou regras de conferência. */
abstract class ExamPartsService
{
    public function run(string $stage, array $context, string $uid, \Closure $remaining, ?AiGenerationProgress $progress): array
    {
        return $stage === 'generation'
            ? $this->generate($context, $uid, $remaining, $progress)
            : $this->review($context, $uid, $remaining, $progress);
    }

    private function generate(array $context, string $uid, \Closure $remaining, ?AiGenerationProgress $progress): array
    {
        if ($context['count'] <= $this->partSize()) {
            try { return $this->request('generation', $context, $uid, $remaining, $progress); }
            catch (AiRequestTooLarge $e) { if ($context['count'] === 1) throw $this->tooLarge(); }
        }
        $total = $context['count'];
        $objective = $context['distribution']['objective'];
        $content = ['instructions' => '', 'questions' => []];
        $size = min($this->partSize(), $total > 1 ? $total - 1 : 1);
        for ($offset = 0; $offset < $total;) {
            $count = min($size, $total - $offset);
            $choices = (int) round(($offset + $count) * $objective / $total) - (int) round($offset * $objective / $total);
            $part = $context;
            $part['count'] = $count;
            $part['distribution'] = ['objective' => $choices, 'essay' => $count - $choices];
            $part['exam_part'] = ['first_question' => $offset + 1, 'total_questions' => $total,
                'total_distribution' => $context['distribution'], 'previous_objectives' => array_column($content['questions'], 'objective')];
            $part['exclude'] = [...($context['exclude'] ?? []), ...array_column($content['questions'], 'statement')];
            try {
                for ($attempt = 0; ; $attempt++) {
                    $raw = $this->request('generation', $part, $uid, $remaining, $progress);
                    try {
                        $raw = app(GeneratedExamContent::class)->prepare($raw);
                        app(ExamValidator::class)->validate($raw, $count, $choices);
                        $seen = array_map(app(ExamValidator::class)->normalize(...), array_column($content['questions'], 'statement'));
                        foreach ($raw['questions'] as $q) {
                            if (in_array(app(ExamValidator::class)->normalize($q['statement']), $seen, true)) {
                                app(ExamValidator::class)->fail('Foram detectadas questões repetidas entre as partes da prova.');
                            }
                        }
                        break;
                    } catch (ValidationException $e) {
                        if ($attempt > 0) throw $e;
                        $fields = implode(', ', array_keys($e->errors()));
                        $part['generation_feedback'] = 'Refaça somente esta parte com exatamente '.$count.' questões: '.$choices.' objetivas e '.($count - $choices).' discursivas. Campos inválidos: '.$fields.'. Preencha statement, objective (habilidade avaliada), resposta e opções exigidas com texto não vazio. Não repita enunciados. Preserve os assuntos, fontes e regras do pedido.';
                    }
                }
            } catch (AiRequestTooLarge $e) {
                if ($count === 1) throw $this->tooLarge();
                $size = max(1, intdiv($count, 2));
                continue;
            }
            if ($offset === 0) $content['instructions'] = $raw['instructions'];
            array_push($content['questions'], ...$raw['questions']);
            $offset += $count;
        }
        return $this->normalizePoints($content);
    }

    protected function normalizePoints(array $content): array
    {
        // Normaliza pesos validados em centésimos, preservando um mínimo por questão.
        $points = array_sum(array_column($content['questions'], 'points'));
        $available = 1000 - 10 * count($content['questions']);
        $allocated = 0;
        foreach ($content['questions'] as &$q) {
            $cents = 10 + (int) floor($available * $q['points'] / $points);
            $q['points'] = $cents / 100;
            $allocated += $cents;
        }
        unset($q);
        for ($i = 0; $i < 1000 - $allocated; $i++) {
            $content['questions'][$i]['points'] = round($content['questions'][$i]['points'] + .01, 2);
        }
        return $content;
    }

    private function review(array $context, string $uid, \Closure $remaining, ?AiGenerationProgress $progress): array
    {
        $questions = $context['questions'];
        if (count($questions) <= $this->partSize()) {
            try { return $this->request('review', $context, $uid, $remaining, $progress); }
            catch (AiRequestTooLarge $e) { if (count($questions) === 1) throw $this->tooLarge(); }
        }
        $contract = app(ExamReview::class);
        $combined = ['aligned' => true, 'offTopicQuestions' => [], 'missingTopics' => []];
        if (isset($context['adaptation_profile'])) $combined += ['profileScopePreserved' => true, 'offProfileScopeQuestions' => [],
            'adaptationAppropriate' => true, 'insufficientAdaptationQuestions' => []];
        if (!empty($context['check_diversity'])) $combined += ['distinctQuestions' => true, 'similarQuestions' => []];
        if (isset($context['sources']) && empty($context['sources']['allow_external'])) $combined += ['sourcesGrounded' => true, 'offSourceQuestions' => []];
        $size = min($this->partSize(), count($questions) - 1);
        for ($offset = 0; $offset < count($questions);) {
            $part = $context;
            $part['questions'] = array_slice($questions, $offset, $size);
            if (isset($context['diversity_reference'])) $part['diversity_reference'] = array_values(array_map(
                fn ($pair) => [...$pair, 'question' => $pair['question'] - $offset],
                array_filter($context['diversity_reference'], fn ($pair) => $pair['question'] > $offset && $pair['question'] <= $offset + count($part['questions']))));
            $part['review_scope'] = 'question_slice';
            try { $review = $this->request('review', $part, $uid, $remaining, $progress); }
            catch (AiRequestTooLarge $e) {
                if (count($part['questions']) === 1) throw $this->tooLarge();
                $size = max(1, intdiv(count($part['questions']), 2));
                continue;
            }
            if ($contract->result($review, $part) === 'incomplete') return [];
            foreach (['aligned', 'profileScopePreserved', 'sourcesGrounded', 'adaptationAppropriate', 'distinctQuestions'] as $key) {
                if (isset($combined[$key])) $combined[$key] = $combined[$key] && $review[$key];
            }
            foreach (['offTopicQuestions', 'offProfileScopeQuestions', 'offSourceQuestions', 'insufficientAdaptationQuestions', 'similarQuestions'] as $key) {
                if (isset($combined[$key])) array_push($combined[$key], ...array_map(fn ($position) => $position + $offset, $review[$key]));
            }
            array_push($combined['missingTopics'], ...$review['missingTopics']);
            $offset += count($part['questions']);
        }
        if ($contract->result($combined, $context) !== 'approved') return $combined;
        // A conferência de cada parte não prova cobertura global. Revisa todos os enunciados juntos.
        $coverage = $context;
        $coverage['review_scope'] = 'coverage';
        $coverage['questions'] = array_map(fn ($q) => array_intersect_key($q, array_flip(['statement', 'objective'])), $questions);
        try { return $this->request('review', $coverage, $uid, $remaining, $progress); }
        catch (AiRequestTooLarge $e) { throw $this->tooLarge(); }
    }

    protected function partSize(): int { return 5; }
    abstract protected function request(string $stage, array $context, string $uid, \Closure $remaining, ?AiGenerationProgress $progress, bool $jsonOnly = false): array;
    protected function tooLarge(): \RuntimeException
    {
        return new \RuntimeException('O conteudo ultrapassa o limite desta IA, mesmo dividido. O rascunho foi preservado; reduza os materiais desta etapa.');
    }
}
