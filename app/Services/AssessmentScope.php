<?php

namespace App\Services;

use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AssessmentScope
{
    /** Sem tópicos nem materiais, o perfil não pode preencher a lacuna do pedido. */
    public function validate(string $subject, string $topics, ?array $sources): void
    {
        $normalize = fn (string $text) => preg_replace('/[^a-z0-9]+/', '', Str::lower(Str::ascii($text)));
        $hasMaterials = false;
        foreach ($sources['materials'] ?? [] as $material) {
            if (trim($material['text'] ?? '') !== '') {
                $hasMaterials = true;
                break;
            }
        }
        if (! $hasMaterials && ($normalize($topics) === '' || $normalize($topics) === $normalize($subject))) {
            throw ValidationException::withMessages([
                'topics' => 'Detalhe os conteúdos da prova ou adicione materiais de conteúdo à turma. Repetir apenas o nome da matéria não define os tópicos; a dificuldade do aluno não será usada para escolhê-los.',
            ]);
        }
    }
}
