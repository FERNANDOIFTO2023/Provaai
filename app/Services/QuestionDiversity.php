<?php

namespace App\Services;

use Illuminate\Support\Str;

/** Triagem textual conservadora; equivalência pedagógica é conferida na revisão da IA. */
class QuestionDiversity
{
    private function features(string $text): array
    {
        $plain = Str::lower(preg_replace('/\p{Mn}+/u', '', \Normalizer::normalize($text, \Normalizer::FORM_KD)));
        $plain = preg_replace('/\\\\(?:left|right|displaystyle|textstyle)\b/', '', $plain);
        $plain = preg_replace('/\s+/', ' ', trim($plain));
        // Pontuação editorial e delimitadores LaTeX não tornam uma tarefa nova.
        // Operadores, sinais, unidades e negações continuam significativos.
        $canonical = str_replace(['\\(', '\\)', '\\[', '\\]'], '', $plain);
        $canonical = preg_replace('/[?!;:«»“”".]+(?=\s|$)/u', ' ', $canonical);
        $canonical = preg_replace('/\s+/', ' ', trim($canonical));
        $canonical = preg_replace('/^(?:explique|descreva)\b/', 'explique', $canonical);
        $skeleton = preg_replace('/\d+(?:[.,]\d+)?/', '#', $canonical);
        preg_match_all('/[a-z]{2,}/', $plain, $words);
        $allWords = array_fill_keys($words[0], true);
        $stopWords = array_fill_keys(explode(' ', 'de da do das dos um uma os as que em por para como qual quais explique descreva determine calcule'), true);
        return ['text' => $text, 'exact' => app(ExamValidator::class)->normalize($text), 'canonical' => $canonical, 'skeleton' => $skeleton,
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
                if ($candidate['exact'] === $other['exact'] || $candidate['canonical'] === $other['canonical'] || $numberSwap) { $positions[] = $position; break; }
            }
            // Uma reformulação dentro da mesma prova também precisa ser substituída.
            $index[] = $candidate;
        }
        return $positions;
    }

    /** Até três referências por questão; prioriza uma para cada posição antes de ampliar a comparação. */
    public function references(array $questions, array $previous): array
    {
        $index = array_map($this->features(...), $previous);
        $ranked = [];
        foreach ($questions as $position => $question) {
            $candidate = $this->features($question['statement']);
            $matches = [];
            foreach ($index as $other) {
                $similarity = $this->score($candidate, $other);
                if ($similarity > .3) $matches[$other['canonical']] = ['score' => $similarity, 'text' => $other['text']];
            }
            uasort($matches, fn ($a, $b) => $b['score'] <=> $a['score']);
            $ranked[$position] = array_slice(array_values($matches), 0, 3);
            // A revisão também compara questões da mesma prova.
            $index[] = $candidate;
        }
        $pairs = []; $budget = 12000;
        $perReference = min(1500, intdiv($budget, max(1, count($questions))));
        for ($rank = 0; $rank < 3; $rank++) {
            foreach ($ranked as $position => $matches) {
                if (!isset($matches[$rank]) || $budget <= 0) continue;
                $reference = mb_substr($matches[$rank]['text'], 0, min($perReference, $budget));
                $pairs[] = ['question' => $position + 1, 'reference' => $reference];
                $budget -= mb_strlen($reference);
            }
        }
        return $pairs;
    }

    /** Rótulos pedagógicos equivalentes não devem separar o histórico de comparação. */
    public function scopeKey(string $value): string
    {
        return preg_replace('/\s+/u', ' ', trim(Str::lower(Str::ascii($value))));
    }

    public function previousStatements(\App\Models\Exam $exam): array
    {
        $statements = [];
        $subject = $this->scopeKey($exam->subject);
        $topics = $this->scopeKey($exam->topics);
        $previous = \App\Models\Exam::ownedBy($exam->user_id)->where('class_id', $exam->class_id)
            ->where('id', '!=', $exam->id)->orderBy('created_at')->select(['subject', 'topics', 'content'])->cursor();
        foreach ($previous as $other) {
            if ($this->scopeKey($other->subject) !== $subject || $this->scopeKey($other->topics) !== $topics) continue;
            foreach ($other->content['questions'] ?? [] as $question) {
                if (is_string($question['statement'] ?? null)) $statements[] = $question['statement'];
            }
        }
        return array_values(array_unique($statements));
    }
}
