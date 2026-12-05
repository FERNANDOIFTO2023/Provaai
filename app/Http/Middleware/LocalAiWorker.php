<?php

namespace App\Http\Middleware;

use App\Services\OllamaExamService;
use Closure;
use Illuminate\Http\Request;

class LocalAiWorker
{
    public function handle(Request $request, Closure $next)
    {
        abort_unless(OllamaExamService::configured(), 404);
        // O proxy de produção reserva Authorization para sua própria autenticação.
        $token = $request->header('X-Provaai-Worker-Token') ?? $request->bearerToken();
        abort_unless(is_string($token) && hash_equals((string) config('provaai.ollama_worker_token'), $token), 401);
        abort_if(strlen($request->getContent()) > 1024 * 1024, 413);
        return $next($request)->header('Cache-Control', 'no-store');
    }
}
