<?php

namespace App\Services;

use App\Models\LocalAiTask;

/** O computador consulta a fila por HTTPS; nenhuma porta local precisa ser exposta. */
class OllamaExamService extends ExamPartsService
{
    public static function configured(): bool
    {
        return (bool) config('provaai.ollama_enabled') && strlen((string) config('provaai.ollama_worker_token')) >= 32;
    }

    public function run(string $stage, array $context, string $uid, \Closure $remaining, ?AiGenerationProgress $progress): array
    {
        $result = parent::run($stage, $context, $uid, $remaining, $progress);
        if ($stage !== 'generation') return $result;
        $result = app(GeneratedExamContent::class)->prepare($result);
        app(ExamValidator::class)->validate($result, $context['count'], $context['distribution']['objective']);
        return $context['count'] <= $this->partSize() ? $this->normalizePoints($result) : $result;
    }

    protected function partSize(): int { return 2; }

    protected function request(string $stage, array $context, string $uid, \Closure $remaining, ?AiGenerationProgress $progress, bool $jsonOnly = false): array
    {
        if (!self::configured() || !$progress) throw new \RuntimeException('A reserva local de IA não está configurada.');
        $context = app(AiPromptContext::class)->compact($context);
        $model = config('provaai.ollama_model');
        $key = hash('sha256', json_encode([$progress->scope(), $uid, $model, $stage, $context]));
        if (($cached = $progress->get('ollama:'.$key)) !== null) return $cached;
        $payload = ['model' => $model, 'stream' => false, 'think' => false, 'keep_alive' => '5m',
            'messages' => [
                ['role' => 'system', 'content' => file_get_contents(resource_path('prompts/local-'.$stage.'.txt'))],
                ['role' => 'user', 'content' => json_encode($context, JSON_UNESCAPED_UNICODE)],
            ],
            'format' => $stage === 'review' ? app(ExamReview::class)->schema($context)
                : $this->generationSchema($context['count'], $context['distribution']['objective']),
            'options' => ['num_ctx' => 32768, 'num_predict' => 2048, 'temperature' => $stage === 'review' ? 0 : .5]];
        // Limite conservador em bytes: evita truncar anexos ou instruções na janela do modelo.
        if (strlen(json_encode($payload['messages'], JSON_UNESCAPED_UNICODE)) > 28000) throw $this->tooLarge();
        $task = LocalAiTask::firstOrCreate(['request_key' => $key], ['user_id' => $uid, 'stage' => $stage,
            'model' => $model, 'payload' => $payload, 'expires_at' => now()->addHours(2)]);
        if ($task->expires_at->isPast() || $task->status === 'failed') {
            throw new \RuntimeException('A IA local não concluiu esta etapa. Confira se o computador está ligado e o conector está em execução. O rascunho foi preservado.');
        }
        if ($task->status !== 'done') throw new AiDeferred(30, 'waiting_local');
        $result = $task->result;
        if (!is_array($result) || array_is_list($result)) throw new AiResponseException('A IA local retornou uma resposta inválida.');
        $progress->put('ollama:'.$key, $result);
        return $result;
    }

    /** Campos presentes mas vazios também são inválidos; o decodificador local deve impedi-los. */
    public function generationSchema(int $count, int $objective): array
    {
        $requireText = function (array $schema) use (&$requireText): array {
            if (($schema['type'] ?? null) === 'string') $schema['minLength'] = 1;
            foreach ($schema as $key => $value) {
                if (is_array($value)) $schema[$key] = $requireText($value);
            }
            return $schema;
        };
        return $requireText(app(GeneratedExamContent::class)->schema($count, $objective));
    }
}
