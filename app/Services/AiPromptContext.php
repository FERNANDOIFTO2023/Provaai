<?php

namespace App\Services;

/** Reduz exemplos negativos; fontes, assuntos e perfil permanecem integrais. */
class AiPromptContext
{
    public function compact(array $context): array
    {
        if (!isset($context['exclude'])) return $context;
        $selected = [];
        $bytes = 0;
        foreach (array_reverse($context['exclude']) as $statement) {
            if (!is_string($statement)) continue;
            $length = strlen(json_encode($statement, JSON_UNESCAPED_UNICODE));
            if ($bytes + $length > 2400) continue;
            $selected[] = $statement;
            $bytes += $length;
            if (count($selected) >= 12) break;
        }
        $context['exclude'] = array_reverse($selected);
        return $context;
    }
}
