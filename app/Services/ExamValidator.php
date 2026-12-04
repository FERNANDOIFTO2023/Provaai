<?php

/*
 * Serviços / integridade da prova
 * Valida estrutura, distribuição, alternativas e gabarito antes do salvamento. Uma resposta da IA
 * também passa por este contrato; formato JSON válido por si só não basta.
 */


namespace App\Services;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class ExamValidator
{
    /** Confere campos, questões únicas, quatro alternativas distintas e correspondência exata do gabarito. */
    public function validate(array $content, ?int $count = null, ?int $objective = null): array
    {
        // A mensagem de quantidade deve explicar o retorno do provedor em português,
        // inclusive no limite de 30, antes da mensagem genérica max.array do framework.
        $received = $content['questions'] ?? null;
        if (is_array($received) && array_is_list($received)
            && (($count !== null && count($received) !== $count) || count($received) > 30)) {
            $expected = $count !== null ? 'eram esperadas '.$count : 'o limite é 30';
            $this->fail('A prova contém '.count($received).' questões; '.$expected.'. Confira a quantidade solicitada e tente novamente.');
        }
        Validator::make($content, [
            'instructions' => 'present|nullable|string|max:2000', 'questions' => 'required|array|list|min:1|max:30',
            'questions.*.statement' => 'required|string|min:5|max:3000', 'questions.*.type' => 'required|in:objective,essay',
            'questions.*.options' => 'present|array|list|max:4', 'questions.*.options.*' => 'required|string|max:500',
            'questions.*.answer' => 'required|string|max:3000', 'questions.*.objective' => 'required|string|max:500',
            'questions.*.points' => 'required|numeric|min:0.1|max:100',
        ])->validate();
        $questions = $content['questions'];
        $seen = [];
        $actual = 0;
        foreach ($questions as $index => $q) {
            $key = $this->normalize($q['statement']);
            if (isset($seen[$key])) {
                $this->fail('Foram detectadas questões repetidas.');
            }
            $seen[$key] = true;
            if ($q['type'] === 'objective') {
                $actual++;
                if (count($q['options']) !== 4) {
                    $this->fail('A questão '.($index + 1).' precisa de quatro alternativas. Tente gerar novamente.');
                }
                if (count(array_unique(array_map(GeneratedExamContent::optionKey(...), $q['options']))) !== 4) {
                    $this->fail('A questão '.($index + 1).' contém alternativas repetidas. Revise as opções ou tente gerar novamente.');
                }
                if (! in_array($q['answer'], $q['options'], true)) {
                    $this->fail('O gabarito da questão '.($index + 1).' não corresponde a uma alternativa. Revise a resposta ou tente gerar novamente.');
                }
            } elseif (count($q['options'])) {
                $this->fail('Questões discursivas não têm alternativas.');
            }
        }
        if (($count !== null && count($questions) !== $count) || ($objective !== null && $actual !== $objective)) {
            $this->fail('A IA não respeitou a quantidade e distribuição solicitadas.');
        }

        return $content;
    }

    /** Normaliza enunciados para detectar repetição textual; não verifica equivalência matemática. */
    public function normalize(string $text): string
    {
        return mb_strtolower(preg_replace('/\s+/u', ' ', trim(\Normalizer::normalize($text, \Normalizer::FORM_KC))));
    }

    /** Expõe a falha no campo content, preservando o formato de validação esperado pela API. */
    public function fail(string $message): never
    {
        throw ValidationException::withMessages(['content' => $message]);
    }
}
