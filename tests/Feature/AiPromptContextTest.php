<?php

namespace Tests\Feature;

use App\Services\AiPromptContext;
use Tests\TestCase;

class AiPromptContextTest extends TestCase
{
    public function test_bounds_only_negative_examples_and_preserves_sources_and_scope(): void
    {
        $context = ['subject' => 'Matemática', 'topics' => 'Frações', 'profile' => ['difficulties' => 'Cálculo 1'],
            'sources' => ['allow_external' => false, 'materials' => [['text' => str_repeat('Material integral. ', 500)]]],
            'exclude' => array_map(fn($i) => $i.str_repeat(' Questão anterior completa.', 12), range(1, 100))];
        $compact = app(AiPromptContext::class)->compact($context);
        $this->assertLessThanOrEqual(12, count($compact['exclude']));
        $this->assertLessThanOrEqual(2426, strlen(json_encode($compact['exclude'], JSON_UNESCAPED_UNICODE)));
        $this->assertContains(end($context['exclude']), $compact['exclude']);
        foreach ($compact['exclude'] as $example) $this->assertContains($example, $context['exclude']);
        unset($compact['exclude'], $context['exclude']);
        $this->assertSame($context, $compact);
    }
}
