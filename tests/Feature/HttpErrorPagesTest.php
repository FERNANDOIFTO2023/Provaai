<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class HttpErrorPagesTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['app.key' => 'base64:'.base64_encode(str_repeat('e', 32))]);
        Route::get('/_test/forbidden', fn () => abort(403, 'Detalhe interno do recurso'));
        Route::get('/api/_test/forbidden', fn () => abort(403));
    }

    public function test_unknown_page_keeps_404_and_renders_the_error_shell(): void
    {
        $this->get('/pagina-que-nao-existe')->assertNotFound()
            ->assertSee('data-error-status="404"', false)
            ->assertSee('Ops, essa página não está aqui.')
            ->assertSee('Voltar ao início')->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_forbidden_html_uses_generic_copy_even_with_debug_enabled(): void
    {
        config(['app.debug' => true]);
        $this->get('/_test/forbidden')->assertForbidden()
            ->assertSee('data-error-status="403"', false)
            ->assertSee('Esse acesso está restrito.')
            ->assertDontSee('Detalhe interno do recurso');
    }

    public function test_hidden_paths_are_blocked_without_revealing_files(): void
    {
        foreach (['/.env', '/.git/config', '/nested/.env', '/%2eenv'] as $path) {
            $this->get($path)->assertForbidden()
                ->assertSee('data-error-status="403"', false)
                ->assertSee('Este endereço está protegido')
                ->assertDontSee('APP_KEY=');
        }
    }

    public function test_api_and_json_requests_keep_the_original_contract(): void
    {
        $this->get('/api/_test/forbidden')->assertForbidden()->assertJsonStructure(['message'])
            ->assertDontSee('data-error-status');
        $this->getJson('/_test/forbidden')->assertForbidden()->assertJsonStructure(['message']);
        $this->getJson('/api/unknown')->assertNotFound()->assertJsonStructure(['message']);
        $this->postJson('/api/data/sala_classes')->assertUnauthorized();
    }

    public function test_preview_route_is_not_registered_outside_local_environment(): void
    {
        $this->get('/preview/errors/403')->assertNotFound();
    }
}
