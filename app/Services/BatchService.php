<?php

/*
 * Serviços / geração em lote
 * Cria rascunhos e coordena uma prova por etapa com reserva temporária de execução (lease). A
 * identidade do lote e da reserva impede que um trabalhador antigo finalize uma etapa que já foi
 * retomada.
 */


namespace App\Services;

use App\Jobs\GenerateBatchStep;
use App\Models\ClassRoom;
use App\Models\Exam;
use App\Models\ExamBatch;
use App\Models\ExamTemplate;
use App\Models\Student;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class BatchService
{
    /** Recoloca falhas no fim do lote sem trocar a prova em execução nem suas etapas já calculadas. */
    public function requeueFailed(string $batchId): int
    {
        return DB::transaction(function () use ($batchId) {
            $batch = ExamBatch::where('batch_id', $batchId)->lockForUpdate()->firstOrFail();
            $processed = array_slice($batch->exam_ids, 0, $batch->completed);
            $remaining = array_slice($batch->exam_ids, $batch->completed);
            $exams = Exam::ownedBy($batch->user_id)->whereIn('id', $processed)->get()->keyBy('id');
            $ready = $retry = [];
            foreach ($processed as $id) {
                $exam = $exams->get($id);
                abort_unless($exam, 409, 'O lote contém uma prova indisponível.');
                if (!empty($exam->content['questions'])) $ready[] = $id;
                else {
                    abort_unless($exam->status === 'draft', 409, 'Não é possível regerar uma prova já aprovada.');
                    $retry[] = $id;
                }
            }
            if (!$retry) return 0;
            abort_unless(count($retry) === $batch->failed, 409, 'Confira as falhas do lote antes da retomada.');
            $batch->forceFill(['exam_ids' => [...$ready, ...$remaining, ...$retry], 'completed' => count($ready),
                'failed' => 0, 'last_error' => null])->save();
            if (!$remaining) GenerateBatchStep::dispatch($batch->user_id, $batchId)->afterCommit();
            return count($retry);
        });
    }

    /** Retomada administrativa: mantém as provas preenchidas e reprocessa apenas rascunhos vazios. */
    public function resumeIncomplete(string $batchId): string
    {
        return DB::transaction(function () use ($batchId) {
            $batch = ExamBatch::where('batch_id', $batchId)->lockForUpdate()->firstOrFail();
            $exams = Exam::ownedBy($batch->user_id)->whereIn('id', $batch->exam_ids)->get()->keyBy('id');
            $ready = [];
            $pending = [];
            foreach ($batch->exam_ids as $id) {
                $exam = $exams->get($id);
                abort_unless($exam, 409, 'O lote contém uma prova indisponível.');
                if (!empty($exam->content['questions'])) $ready[] = $id;
                else {
                    abort_unless($exam->status === 'draft', 409, 'Não é possível regerar uma prova já aprovada.');
                    $pending[] = $id;
                }
            }
            if (!$pending) return $batch->batch_id;
            // Invalida reservas do lote antigo antes de liberar a nova identidade.
            \App\Models\LocalAiTask::where('user_id', $batch->user_id)->whereIn('status', ['pending', 'running'])
                ->update(['status' => 'failed', 'lease' => null, 'lease_until' => null]);
            $batch->forceFill(['batch_id' => (string) Str::uuid(), 'exam_ids' => [...$ready, ...$pending],
                'completed' => count($ready), 'failed' => 0, 'stage' => null, 'last_error' => null,
                'lease' => null, 'lease_until' => null])->save();
            GenerateBatchStep::dispatch($batch->user_id, $batch->batch_id)->afterCommit();
            return $batch->batch_id;
        });
    }

    /** Considera ativo o lote que ainda possui posições não concluídas, incluindo tentativas que podem falhar. */
    public function running(string $uid): bool
    {
        $b = ExamBatch::find($uid);

        return $b && $b->completed < count($b->exam_ids);
    }

    /** Confere turma, alunos, distribuição e modelo antes de criar os rascunhos do lote. */
    public function begin(string $uid, array $input): string
    {
        abort_if($this->running($uid), 409, 'Aguarde o lote em andamento.');
        if (array_key_exists('retry', $input)) {
            return $this->retryDraft($uid, $input);
        }
        $v = Validator::make($input, ['classId' => 'required|uuid', 'students' => 'required|array|min:1|max:100', 'students.*' => 'required|uuid|distinct', 'title' => 'required|string|max:150', 'subject' => 'required|string|max:80', 'topics' => 'required|string|max:10000', 'count' => 'required|integer|min:1|max:30', 'objectiveCount' => 'required|integer|min:0|max:30', 'choice' => 'required|string', 'purpose' => 'sometimes|in:regular,recovery'])->validate();
        abort_if($v['objectiveCount'] > $v['count'], 422, 'Distribuição inválida.');
        $room = ClassRoom::ownedBy($uid)->whereNull('archived_at')->findOrFail($v['classId']);
        $purpose = $v['purpose'] ?? 'regular';
        $template = $v['choice'] === 'inherit' ? DB::table('sala_teacher_template_defaults')->where('user_id', $uid)->value('template_id') : ($v['choice'] === 'builtin' ? null : $v['choice']);
        if (array_key_exists('expectedTemplateId', $input)) {
            abort_if($input['expectedTemplateId'] !== $template, 409, 'O modelo padrão mudou. Atualize a página e confira o modelo antes de gerar a prova.');
        }
        if ($template) {
            ExamTemplate::ownedBy($uid)->where('processing_status', 'ready')->findOrFail($template);
        }
        $sources = app(ClassSources::class)->snapshot($uid, $room->id);
        app(AssessmentScope::class)->validate($v['subject'], $v['topics'], $sources);
        if ($purpose === 'recovery') {
            abort_unless(count($v['students']) === 1 && DB::table('sala_recovery_students')->where('user_id', $uid)->where('student_id', $v['students'][0])->exists(), 422, 'Escolha um aluno do acompanhamento individual.');
        } else {
            $room->fill(['template_override_id' => in_array($v['choice'], ['inherit', 'builtin']) ? null : $template, 'use_provaai_template' => $v['choice'] === 'builtin'])->save();
        }
        $ids = [];
        foreach ($v['students'] as $id) {
            $student = Student::ownedBy($uid)->where('class_id', $room->id)->whereNull('archived_at')->findOrFail($id);
            $exam = new Exam;
            $exam->forceFill(['user_id' => $uid, 'class_id' => $room->id, 'student_id' => $id, 'template_id' => $template, 'title' => $v['title'], 'subject' => $v['subject'], 'topics' => $v['topics'], 'question_count' => $v['count'], 'purpose' => $purpose, 'status' => 'draft',
                'content' => ['instructions' => 'Leia com atenção.', 'questions' => [], 'objectiveCount' => $v['objectiveCount']],
                'profile_snapshot' => $student->only(['name', 'code', 'difficulties', 'criteria', 'level']), 'source_snapshot' => $sources])->save();
            $ids[] = $exam->id;
        }
        return $this->enqueue($uid, $v['title'], $ids);
    }

    /** Reaproveita um rascunho vazio elegível, preservando seu vínculo e aplicando apenas edições permitidas. */
    private function retryDraft(string $uid, array $input): string
    {
        Validator::make($input, ['retry' => 'required|uuid'])->validate();
        $exam = Exam::ownedBy($uid)->lockForUpdate()->findOrFail($input['retry']);
        abort_unless($exam->status === 'draft' && empty($exam->content['questions']), 409, 'Só é possível gerar questões para um rascunho vazio.');
        app(AssessmentScope::class)->validate($exam->subject, $exam->topics, $exam->source_snapshot);
        abort_unless(ClassRoom::ownedBy($uid)->whereNull('archived_at')->whereKey($exam->class_id)->exists()
            && Student::ownedBy($uid)->where('class_id', $exam->class_id)->whereNull('archived_at')->whereKey($exam->student_id)->exists(),
            409, 'O aluno precisa estar ativo na turma desta prova.');
        if ($exam->template_id) {
            abort_unless(ExamTemplate::ownedBy($uid)->whereKey($exam->template_id)->where('processing_status', 'ready')->exists(), 409, 'Aguarde a leitura do modelo desta prova.');
        }
        $edits = Validator::make($input, [
            'objectiveCount' => 'sometimes|required|integer|min:0|max:'.$exam->question_count,
            'title' => 'sometimes|required|string|max:150',
            'instructions' => 'sometimes|nullable|string|max:2000',
        ])->validate();
        $content = $exam->content;
        if (isset($edits['objectiveCount'])) {
            $content['objectiveCount'] = (int) $edits['objectiveCount'];
        }
        if (array_key_exists('instructions', $edits)) {
            $content['instructions'] = $edits['instructions'] ?? '';
        }
        $exam->title = $edits['title'] ?? $exam->title;
        $exam->content = $content;
        $exam->save();

        return $this->enqueue($uid, $exam->title, [$exam->id]);
    }

    /** Substitui o progresso da conta por uma nova identidade de lote e despacha após o commit da transação. */
    private function enqueue(string $uid, string $title, array $ids): string
    {
        $batchId = (string) Str::uuid();
        $batch = ExamBatch::find($uid) ?? new ExamBatch;
        $batch->stage = null;
        $batch->forceFill(['user_id' => $uid, 'batch_id' => $batchId, 'title' => $title, 'exam_ids' => $ids, 'completed' => 0, 'failed' => 0, 'last_error' => null, 'lease' => null, 'lease_until' => null])->save();
        GenerateBatchStep::dispatch($uid, $batchId)->afterCommit();

        return $batchId;
    }

    /** Solicita retomada apenas quando há trabalho restante e a reserva expirou ou não existe. */
    public function kick(string $uid): void
    {
        $b = ExamBatch::find($uid);
        if ($b && $b->completed < count($b->exam_ids) && (! $b->lease_until || now()->gte($b->lease_until))) {
            GenerateBatchStep::dispatch($uid, $b->batch_id);
        }
    }

    /** Reserva atomicamente a próxima prova por 150 segundos e devolve o identificador da reserva. */
    public function claim(string $uid, string $batchId): ?array
    {
        return DB::transaction(function () use ($uid, $batchId) {
            $b = ExamBatch::where('batch_id', $batchId)->where('user_id', $uid)->lockForUpdate()->first();
            if (! $b || $b->completed >= count($b->exam_ids) || ($b->lease_until && now()->lt($b->lease_until))) {
                return null;
            }
            $b->lease = (string) Str::uuid();
            $b->stage = null;
            $b->lease_until = now()->addSeconds(150);
            $b->save();

            return ['id' => $b->exam_ids[$b->completed], 'lease' => $b->lease];
        });
    }

    /** Atualiza a fase somente se lote e reserva ainda pertencem a este trabalhador. */
    public function setStage(string $uid, string $batchId, string $lease, string $stage): void
    {
        ExamBatch::where('user_id', $uid)->where('batch_id', $batchId)->where('lease', $lease)
            ->update(['stage' => $stage]);
    }

    /** Libera o worker durante a espera e mantém a posição atual protegida até a retomada. */
    public function defer(string $uid, string $batchId, string $lease, int $seconds, string $stage): void
    {
        DB::transaction(function () use ($uid, $batchId, $lease, $seconds, $stage) {
            $b = ExamBatch::where('user_id', $uid)->where('batch_id', $batchId)->where('lease', $lease)->lockForUpdate()->first();
            if (!$b) return;
            $b->stage = in_array($stage, ['waiting_provider', 'waiting_local', 'continuing']) ? $stage : 'waiting_provider';
            $b->lease = null;
            $b->lease_until = now()->addSeconds(max(1, $seconds));
            $b->save();
            GenerateBatchStep::dispatch($uid, $batchId)->delay($b->lease_until)->afterCommit();
        });
    }

    /** Confere a reserva antes de avançar o contador, registrar falha e agendar a próxima prova. */
    public function finish(string $uid, string $batchId, string $lease, ?string $error): void
    {
        DB::transaction(function () use ($uid, $batchId, $lease, $error) {
            $b = ExamBatch::where('user_id', $uid)->where('batch_id', $batchId)->where('lease', $lease)->lockForUpdate()->first();
            if (! $b) {
                return;
            }
            $b->completed++;
            if ($error) {
                $b->failed++;
                $b->last_error = mb_substr($error, 0, 1000);
            }
            $b->stage = null;
            $b->lease = null;
            $b->lease_until = null;
            $b->save();
            if ($b->completed < count($b->exam_ids)) {
                GenerateBatchStep::dispatch($uid,$batchId)->afterCommit();
            }
        });
    }
}
