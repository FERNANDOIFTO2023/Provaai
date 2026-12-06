<?php

namespace App\Console\Commands;

use App\Models\{ClassRoom, Exam};
use App\Services\QuestionDiversity;
use Illuminate\Console\Command;

/** Diagnóstico local ao servidor; não altera provas nem consome a API de IA. */
class AuditQuestionDiversity extends Command
{
    protected $signature = 'provaai:audit-diversity {class : UUID da turma} {--date= : Dia de criação em Brasília (AAAA-MM-DD)}';

    protected $description = 'Conta cópias e candidatos à comparação pedagógica entre alunos da turma, sem mostrar nomes ou enunciados.';

    public function handle(QuestionDiversity $diversity): int
    {
        $room = ClassRoom::find($this->argument('class'));
        if (!$room) {
            $this->error('Turma não encontrada.');
            return self::FAILURE;
        }
        $date = $this->option('date');
        if ($date && (!preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date)
            || !checkdate((int) substr($date, 5, 2), (int) substr($date, 8, 2), (int) substr($date, 0, 4)))) {
            $this->error('Use uma data válida no formato AAAA-MM-DD.');
            return self::FAILURE;
        }
        // O histórico completo permite conferir o dia escolhido contra os dias anteriores.
        $groups = []; $rows = []; $total = 0; $repeated = 0; $candidates = 0;
        $exams = Exam::ownedBy($room->user_id)->where('class_id', $room->id)->orderBy('created_at')->orderBy('id')->cursor();
        foreach ($exams as $exam) {
            $questions = $exam->content['questions'] ?? [];
            if (!$questions) continue;
            $scope = json_encode([$diversity->scopeKey($exam->subject), $diversity->scopeKey($exam->topics)]);
            $history = $groups[$scope] ?? [];
            $previous = [];
            foreach ($history as $student => $statements) {
                if ($student !== $exam->student_id) array_push($previous, ...$statements);
            }
            if (!$date || $exam->created_at->timezone('America/Sao_Paulo')->format('Y-m-d') === $date) {
                // Avalia cada questão isoladamente: este relatório mede repetição entre alunos.
                $copies = []; $similar = [];
                foreach ($questions as $position => $question) {
                    if ($diversity->repeatedPositions([$question], $previous)) $copies[] = $position + 1;
                    elseif ($diversity->references([$question], $previous)) $similar[] = $position + 1;
                }
                $total += count($questions); $repeated += count($copies); $candidates += count($similar);
                $rows[] = [$exam->id, count($questions), implode(', ', $copies) ?: '—', implode(', ', $similar) ?: '—'];
            }
            $groups[$scope][$exam->student_id] = [...($history[$exam->student_id] ?? []), ...array_column($questions, 'statement')];
        }
        $this->table(['Prova', 'Questões', 'Cópias locais (posições)', 'Conferir significado (posições)'], $rows);
        $this->info('Provas analisadas: '.count($rows).'; questões: '.$total.'; cópias locais: '.$repeated.'; candidatos semânticos: '.$candidates.'.');
        $this->line('Candidatos compartilham vocabulário; não são duplicatas confirmadas. Comparação com provas anteriores de outros alunos no mesmo escopo. Nenhum registro foi alterado.');
        return self::SUCCESS;
    }
}
