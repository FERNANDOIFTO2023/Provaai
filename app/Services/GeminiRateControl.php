<?php

namespace App\Services;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;

/** Uma cadência por modelo para toda a aplicação, independente do professor. */
class GeminiRateControl
{
    private function key(string $model): string { return 'gemini-pace:'.hash('sha256', $model); }

    public function reserve(string $model): void
    {
        $rpm = (int) config('provaai.gemini_requests_per_minute', 10);
        if ($rpm <= 0) return;
        $key = $this->key($model);
        $lock = Cache::lock($key.':lock', 5);
        if (!$lock->get()) throw new AiDeferred(2);
        try {
            $wait = (int) Cache::get($key, 0) - now()->timestamp;
            if ($wait > 0) throw new AiDeferred($wait);
            // Espaçar chamadas evita rajadas nas bordas de janelas de um minuto.
            $interval = (int) ceil(60 / min(60, $rpm));
            Cache::put($key, now()->timestamp + $interval, $interval + 60);
        } finally { $lock->release(); }
    }

    public function limited(string $model, Response $response): never
    {
        $details = $response->json('error.details', []);
        $text = json_encode($details).' '.(string) $response->json('error.message', '');
        // Uma cota diária não se resolve repetindo a mesma chamada após alguns segundos.
        if (preg_match('/per.?day|daily|por dia/i', $text)) {
            if (config('provaai.gemini_only')) throw new \RuntimeException('A cota diária do Gemini foi atingida. Aguarde a renovação da cota para retomar os rascunhos; a troca de provedor está desativada.');
            throw new \RuntimeException('A cota diária do Gemini foi atingida. A geração usará a reserva configurada.');
        }
        $header = $response->header('Retry-After');
        $seconds = is_numeric($header) ? (int) ceil((float) $header) : 60;
        if ($header && !is_numeric($header)) $seconds = max(1, (strtotime($header) ?: now()->timestamp + 60) - now()->timestamp);
        foreach (is_array($details) ? $details : [] as $detail) {
            if (preg_match('/^([0-9.]+)s$/', (string) ($detail['retryDelay'] ?? ''), $match)) {
                $seconds = max($seconds, (int) ceil((float) $match[1]));
            }
        }
        $seconds = max(1, $seconds);
        if ($seconds > 300 && !config('provaai.gemini_only')) throw new \RuntimeException('O Gemini informou uma espera longa de cota. A geração usará a reserva configurada.');
        $key = $this->key($model);
        $lock = Cache::lock($key.':lock', 5);
        if ($lock->get()) {
            try {
                $until = max((int) Cache::get($key, 0), now()->timestamp + $seconds);
                Cache::put($key, $until, $until - now()->timestamp + 60);
            } finally { $lock->release(); }
        }
        throw new AiDeferred($seconds);
    }
}
