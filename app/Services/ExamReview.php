<?php

namespace App\Services;

/** Contrato da revisão: um parecer incompleto não é uma reprovação pedagógica. */
class ExamReview
{
    public function schema(array $context): array
    {
        $positions = ['type' => 'array', 'items' => ['type' => 'integer', 'minimum' => 1, 'maximum' => count($context['questions'])]];
        $properties = [
            'aligned' => ['type' => 'boolean'],
            'offTopicQuestions' => $positions,
            'missingTopics' => ['type' => 'array', 'items' => ['type' => 'string']],
        ];
        if (isset($context['adaptation_profile'])) {
            $properties += ['profileScopePreserved' => ['type' => 'boolean'], 'offProfileScopeQuestions' => $positions,
                'adaptationAppropriate' => ['type' => 'boolean'], 'insufficientAdaptationQuestions' => $positions];
        }
        if (!empty($context['check_diversity'])) $properties += ['distinctQuestions' => ['type' => 'boolean'], 'similarQuestions' => $positions];
        if (isset($context['sources']) && empty($context['sources']['allow_external'])) {
            $properties += ['sourcesGrounded' => ['type' => 'boolean'], 'offSourceQuestions' => $positions];
        }

        return ['type' => 'object', 'additionalProperties' => false, 'required' => array_keys($properties), 'properties' => $properties];
    }

    /** Retorna apenas códigos internos; nenhuma resposta incompleta pode liberar a prova. */
    public function result(array $review, array $context): string
    {
        foreach ($this->schema($context)['properties'] as $key => $rule) {
            $value = $review[$key] ?? null;
            if ($rule['type'] === 'boolean') {
                if (!is_bool($value)) return 'incomplete';
            } else {
                if (!is_array($value) || !array_is_list($value)) return 'incomplete';
                foreach ($value as $item) {
                    if ($rule['items']['type'] === 'string') {
                        if (!is_string($item) || trim($item) === '') return 'incomplete';
                    } elseif (!is_int($item) || $item < 1 || $item > count($context['questions'])) return 'incomplete';
                }
            }
        }
        if (!$review['aligned'] || $review['offTopicQuestions'] !== [] || $review['missingTopics'] !== []) return 'topics';
        if (isset($context['sources']) && empty($context['sources']['allow_external'])
            && (!$review['sourcesGrounded'] || $review['offSourceQuestions'] !== [])) return 'sources';
        if (isset($context['adaptation_profile']) && (!$review['profileScopePreserved'] || $review['offProfileScopeQuestions'] !== [])) return 'profile';
        if (isset($context['adaptation_profile']) && (!$review['adaptationAppropriate'] || $review['insufficientAdaptationQuestions'] !== [])) return 'adaptation';
        if (!empty($context['check_diversity']) && (!$review['distinctQuestions'] || $review['similarQuestions'] !== [])) return 'diversity';

        return 'approved';
    }

    public function message(string $result): string
    {
        return match ($result) {
            'incomplete' => 'A IA não concluiu todos os campos da revisão. O rascunho foi preservado; tente novamente.',
            'sources' => 'A conferência encontrou conteúdo sem apoio nos anexos. O rascunho foi preservado. Confira os materiais e os tópicos solicitados.',
            'profile' => 'A conferência identificou desvio pelo perfil do aluno. O rascunho foi preservado. Confira os tópicos e tente novamente.',
            'adaptation' => 'A prova não demonstrou adaptação suficiente às necessidades relevantes do aluno. Ajuste linguagem, apoio e complexidade sem mudar os conteúdos.',
            'diversity' => 'A prova contém questões muito semelhantes entre si ou às referências de outras provas. Mude a tarefa, representação ou raciocínio; trocar números ou palavras não basta.',
            default => 'A conferência não confirmou a matéria e os conteúdos. O rascunho foi preservado.',
        };
    }
}
