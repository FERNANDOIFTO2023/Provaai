<?php

namespace App\Services;

/** A fila deve retomar a mesma prova, sem contar uma falha ou manter o worker ocupado. */
class AiDeferred extends \RuntimeException
{
    public function __construct(public int $seconds = 60, public string $stage = 'waiting_provider')
    {
        parent::__construct('Aguardando a disponibilidade da IA para continuar a mesma prova.');
    }
}
