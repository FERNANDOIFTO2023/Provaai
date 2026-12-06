<?php

namespace App\Services;

use Illuminate\Support\Str;

/** Triagem textual conservadora; equivalência pedagógica é conferida na revisão da IA. */
class QuestionDiversity
{
    private function features(string $text): array
    {
        $plain = Str::lower(Str::ascii(\Normalizer::normalize($text, \Normalizer::FORM_KC)));
        $plain = preg_replace('/\\\\(?:left|right|displaystyle|textstyle)\b/', '', $plain);
        $plain = preg_replace('/\s+/', ' ', trim($plain));
        $skeleton = preg_replace('/\d+(?:[.,]\d+)?/', '#', $plain);
        preg_match_all('/[a-z]{2,}/', $plain, $words);
        $allWords = array_fill_keys($words[0], true);
        $stopWords = array_fill_keys(explode(' ', 'de da do das dos um uma os as que em por para como qual quais explique descreva determine calcule'), true);
        return ['text' => $text, 'exact' => app(ExamValidator::class)->normalize($text), 'skeleton' => $skeleton,
            'words' => array_diff_key($allWords, $stopWords), 'wordCount' => count($allWords), 'numbered' => preg_match('/\d/', $plain) === 1,
            'calculation' => preg_match('/\d\s*[+*\/=^−-]|\\\\(?:frac|sqrt|sum|int)\b/', $plain) === 1];
    }

    private function score(array $a, array $b): float
    {
        $union = count($a['words'] + $b['words']);
        return $union ? count(array_intersect_key($a['words'], $b['words'])) / $union : 0;
    }

    /** Retorna posições zero-based de cópias literais ou de trocas superficiais claras. */
    public function repeatedPositions(array $questions, array $previous): array
    {
        $index = array_map($this->features(...), $previous);
        $positions = [];
        foreach ($questions as $position => $question) {
            $candidate = $this->features($question['statement']);
            foreach ($index as $other) {
                $numberSwap = $candidate['numbered'] && $other['numbered'] && $candidate['skeleton'] === $other['skeleton']
                    && ($candidate['wordCount'] >= 8 || ($candidate['calculation'] && $other['calculation']));
                // Vocabulário parecido sozinho não prova duplicação: segue para revisão semântica.
                if ($candidate['exact'] === $other['exact'] || $numberSwap) { $positions[] = $position; break; }
            }
        }
        return $positions;
    }

    /** Uma referência próxima por questão, sem nomes, com limite total para não inflar a cota. */
    public function references(array $questions, array $previous): array
    {
        $index = array_map($this->features(...), $previous);
        $pairs = []; $budget = 12000;
        $perQuestion = min(1500, intdiv($budget, max(1, count($questions))));
        foreach ($questions as $position => $question) {
            $candidate = $this->features($question['statement']);
            $best = null; $score = .3;
            foreach ($index as $other) {
                $similarity = $this->score($candidate, $other);
                if ($similarity > $score) { $score = $similarity; $best = $other['text']; }
            }
            if ($best !== null && $budget > 0) {
                $reference = mb_substr($best, 0, min($perQuestion, $budget));
                $pairs[] = ['question' => $position + 1, 'reference' => $reference];
                $budget -= mb_strlen($reference);
            }
            // A revisão também compara questões da mesma prova.
            $index[] = $candidate;
        }
        return $pairs;
    }
}
