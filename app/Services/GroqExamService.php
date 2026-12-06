<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class GroqExamService extends ExamPartsService
{
    protected function request(string $stage, array $context, string $uid, \Closure $remaining, ?AiGenerationProgress $progress, bool $jsonOnly = false): array
    {
        $context = app(AiPromptContext::class)->compact($context);
        $key = 'groq:'.hash('sha256', json_encode([$stage, $context, $jsonOnly]));
        if (($cached = $progress?->get($key)) !== null) return $cached;
        if ($progress?->get('oversize:'.$key)) throw new AiRequestTooLarge;
        if (!$jsonOnly && $progress?->get('json-mode:'.$key)) {
            return $this->request($stage, $context, $uid, $remaining, $progress, true);
        }
        $cooldown = 'groq-cooldown:'.hash('sha256', (string) config('provaai.groq_key'));
        $wait = (int) Cache::get($cooldown, 0) - now()->timestamp;
        if ($wait > 0) throw new AiDeferred($wait);
        if ($remaining() < 8) throw new AiDeferred(1, 'continuing');
        $review = $stage === 'review';
        $schema = $review ? app(ExamReview::class)->schema($context)
            : app(GeneratedExamContent::class)->schema($context['count'], $context['distribution']['objective']);
        $format = ['type' => 'json_object'];
        if (!$jsonOnly && in_array(config('provaai.groq_model'), ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'], true)) {
            $format = ['type' => 'json_schema', 'json_schema' => ['name' => $review ? 'revisao' : 'prova', 'strict' => true, 'schema' => $schema]];
        }
        $body = ['model' => config('provaai.groq_model'), 'messages' => [
            ['role' => 'system', 'content' => file_get_contents(resource_path('prompts/'.$stage.'.txt'))],
            ['role' => 'user', 'content' => json_encode($context, JSON_UNESCAPED_UNICODE)]],
            'response_format' => $format, 'temperature' => $review ? 0 : .7,
            'reasoning_effort' => 'low', 'include_reasoning' => false,
            'max_completion_tokens' => $review ? 1024 : min(4000, max(1500, 650 * $context['count'] + 512))];
        $timeout = min($review ? 15 : 40, $remaining());
        $response = app(AiUsage::class)->request($uid, 'groq', $body['model'], $stage, fn () => Http::withToken(config('provaai.groq_key'))
            ->connectTimeout(min(8, $timeout))->timeout($timeout)->post('https://api.groq.com/openai/v1/chat/completions', $body));
        if (!$response->successful()) {
            $code = $response->json('error.code');
            Log::warning('groq_request_failed', ['stage' => $stage, 'status' => $response->status(),
                'code' => is_string($code) && preg_match('/^[a-z_]{1,60}$/', $code) ? $code : null]);
            if ($response->status() === 429) {
                $header = $response->header('retry-after');
                $seconds = is_numeric($header) ? (int) ceil((float) $header)
                    : ($header ? max(1, (strtotime($header) ?: now()->timestamp + 60) - now()->timestamp) : 60);
                if ($seconds > 300) throw new \RuntimeException('O Groq atingiu uma cota de longa duração. Aguarde a renovação da cota ou confira o plano da API. O rascunho foi preservado.');
                $seconds = max(1, $seconds);
                Cache::put($cooldown, now()->timestamp + $seconds, $seconds);
                throw new AiDeferred($seconds);
            }
            if ($response->status() === 413) {
                $progress?->put('oversize:'.$key, true);
                throw new AiRequestTooLarge;
            }
            if ($response->status() === 400 && $code === 'json_validate_failed' && !$jsonOnly) {
                // O provedor pode rejeitar seu próprio JSON mesmo em modo estrito. Valida a nova resposta localmente.
                $progress?->put('json-mode:'.$key, true);
                return $this->request($stage, $context, $uid, $remaining, $progress, true);
            }
            throw new \RuntimeException(match ($response->status()) {
                401, 403 => 'O Groq recusou a chave ou as permissões. Confira a configuração da API.',
                400 => 'O Groq não conseguiu produzir o formato solicitado. O rascunho foi preservado.',
                default => 'O Groq não concluiu a etapa. O rascunho foi preservado; tente novamente.',
            });
        }
        $choice = $response->json('choices.0');
        if (!empty($choice['message']['refusal']) || ($choice['finish_reason'] ?? '') === 'content_filter') {
            throw new AiProviderRefusal('O Groq recusou o pedido. Revise as instruções; o rascunho foi preservado.');
        }
        if (($choice['finish_reason'] ?? '') !== 'stop' || !empty($choice['message']['refusal'])) {
            throw new \RuntimeException('O Groq retornou uma resposta incompleta ou recusou o pedido. O rascunho foi preservado.');
        }
        $data = json_decode($choice['message']['content'] ?? '', true);
        if (!is_array($data) || array_is_list($data)) throw new AiResponseException('O Groq retornou JSON inválido. O rascunho foi preservado.');
        $progress?->put($key, $data);
        return $data;
    }

    protected function tooLarge(): \RuntimeException
    {
        return new \RuntimeException('O conteúdo desta etapa ultrapassa o limite por requisição do Groq, mesmo dividido. Reduza os materiais ou amplie o limite da API. O rascunho foi preservado.');
    }
}
