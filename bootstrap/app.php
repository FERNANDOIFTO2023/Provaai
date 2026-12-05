<?php

/*
 * Inicialização / HTTP e console
 * Configura rotas, middleware e respostas de erro do Laravel. A API preserva strings vazias e
 * responde erros em JSON para manter o contrato com o cliente React.
 */


use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->validateCsrfTokens(except: ['api/local-ai/claim', 'api/local-ai/*/complete', 'api/local-ai/*/fail']);
        $middleware->prepend(\App\Http\Middleware\MeasureExport::class);
        $middleware->convertEmptyStringsToNull(except: [fn (Request $request) => $request->is('api/*')]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->respond(function (\Symfony\Component\HttpFoundation\Response $response, \Throwable $exception, Request $request) {
            $status = $response->getStatusCode();
            if (in_array($status, [403, 404], true) && !$request->is('api/*') && !$request->expectsJson()) {
                return response()->view('app', ['errorStatus' => $status], $status)
                    ->header('Cache-Control', 'no-store');
            }

            return $response;
        });
    })->create();
