<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;

/** Partes privadas e temporárias, isoladas por professor, prova, lote e versão do pedido. */
class AiGenerationProgress
{
    private array $state;

    public function __construct(private string $key)
    {
        $stored = Cache::get($key);
        $this->state = $stored ? json_decode(Crypt::decryptString($stored), true, flags: JSON_THROW_ON_ERROR)
            : ['started' => now()->timestamp, 'pauses' => 0, 'responses' => []];
    }

    public function scope(): string { return $this->key; }

    public function get(string $key): mixed { return $this->state['responses'][$key] ?? null; }

    public function put(string $key, mixed $value): void
    {
        $this->state['responses'][$key] = $value;
        $this->save();
    }

    public function postpone(): void
    {
        if (++$this->state['pauses'] > ($this->get('provider') === 'ollama' ? 240 : 30) || now()->timestamp - $this->state['started'] > ($this->get('provider') === 'ollama' ? 7200 : 3600)) {
            throw new \RuntimeException('A cota da IA não ficou disponível após as retomadas. O rascunho foi preservado. Aguarde a renovação da cota antes de tentar novamente.');
        }
        $this->save();
    }

    private function save(): void { Cache::put($this->key, Crypt::encryptString(json_encode($this->state, JSON_THROW_ON_ERROR)), 10800); }
    public function clear(): void { Cache::forget($this->key); }
}
