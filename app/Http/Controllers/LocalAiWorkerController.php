<?php

namespace App\Http\Controllers;

use App\Models\LocalAiTask;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, DB};
use Illuminate\Support\Str;

class LocalAiWorkerController extends Controller
{
    public function claim()
    {
        // Um único processamento local por vez, inclusive com dois conectores abertos.
        return Cache::lock('local-ai-claim', 10)->get(function () {
            return DB::transaction(function () {
                LocalAiTask::where('expires_at', '<=', now())->delete();
                LocalAiTask::where('status', 'running')->where('lease_until', '<=', now())
                    ->where('attempts', '>=', 2)->update(['status' => 'failed', 'lease' => null]);
                if (LocalAiTask::where('status', 'running')->where('lease_until', '>', now())->exists()) return response()->noContent();
                $task = LocalAiTask::where(fn ($q) => $q->where('status', 'pending')
                    ->orWhere(fn ($q) => $q->where('status', 'running')->where('lease_until', '<=', now())))
                    ->orderBy('created_at')->lockForUpdate()->first();
                if (!$task) return response()->noContent();
                $task->forceFill(['status' => 'running', 'lease' => (string) Str::uuid(),
                    'lease_until' => now()->addMinutes(12), 'attempts' => $task->attempts + 1])->save();
                return response()->json(['id' => $task->id, 'lease' => $task->lease, 'payload' => $task->payload]);
            });
        }) ?: response()->noContent();
    }

    public function complete(Request $request, string $id)
    {
        $data = $request->validate(['lease' => 'required|uuid', 'result' => 'required|array',
            'input_tokens' => 'nullable|integer|min:0|max:1000000', 'output_tokens' => 'nullable|integer|min:0|max:1000000',
            'duration_ms' => 'required|integer|min:0|max:720000']);
        abort_if(array_is_list($data['result']), 422);
        return DB::transaction(function () use ($id, $data) {
            $task = LocalAiTask::whereKey($id)->where('lease', $data['lease'])->lockForUpdate()->firstOrFail();
            // Repetir o envio após perder a resposta HTTP não duplica a métrica.
            if ($task->status === 'done' && $task->expires_at->isFuture()) return response()->noContent();
            abort_unless($task->status === 'running' && $task->lease_until->isFuture() && $task->expires_at->isFuture(), 409);
            $task->forceFill(['status' => 'done', 'result' => $data['result'], 'payload' => [], 'lease_until' => null])->save();
            $input = $data['input_tokens'] ?? null;
            $output = $data['output_tokens'] ?? null;
            DB::table('ai_usage_events')->insert(['user_id' => $task->user_id, 'provider' => 'ollama', 'model' => $task->model,
                'stage' => $task->stage, 'input_tokens' => $input, 'output_tokens' => $output,
                'total_tokens' => $input !== null && $output !== null ? $input + $output : null,
                'duration_ms' => $data['duration_ms'], 'http_status' => 200, 'created_at' => now()]);
            return response()->noContent();
        });
    }

    public function fail(Request $request, string $id)
    {
        $data = $request->validate(['lease' => 'required|uuid']);
        $changed = LocalAiTask::whereKey($id)->where('lease', $data['lease'])->where('status', 'running')
            ->where('lease_until', '>', now())->update(['status' => 'failed', 'lease' => null]);
        abort_unless($changed, 409);
        return response()->noContent();
    }
}
