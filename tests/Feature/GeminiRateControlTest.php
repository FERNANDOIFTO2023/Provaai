<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\{AiDeferred, AiUsage, GeminiRateControl};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Cache, DB, Http};
use Tests\TestCase;

class GeminiRateControlTest extends TestCase
{
    use RefreshDatabase;

    private function deferred(callable $call, int $seconds): void
    {
        try { $call(); $this->fail('A chamada deveria aguardar.'); }
        catch (AiDeferred $error) { $this->assertSame($seconds, $error->seconds); }
    }

    public function test_all_teachers_share_the_interval_and_waiting_does_not_count_as_api_usage(): void
    {
        config(['provaai.gemini_requests_per_minute' => 10]);
        $this->freezeTime();
        $first = User::factory()->create();
        $second = User::factory()->create();
        Http::fake(['*' => Http::response([])]);
        $call = fn ($uid) => app(AiUsage::class)->request($uid, 'gemini', 'test-model', 'generation', fn () => Http::post('https://example.test'));
        $call($first->id);
        $this->deferred(fn () => $call($second->id), 6);
        $this->travel(5)->seconds();
        $this->deferred(fn () => $call($first->id), 1);
        Http::assertSentCount(1);
        $this->assertSame(1, DB::table('ai_usage_events')->count());
        $this->travel(1)->seconds();
        $call($second->id);
        Http::assertSentCount(2);
        $this->assertSame(2, DB::table('ai_usage_events')->count());
    }

    public function test_lock_contention_defers_without_sending(): void
    {
        config(['provaai.gemini_requests_per_minute' => 10]);
        $lock = Cache::lock('gemini-pace:'.hash('sha256', 'model').':lock', 5);
        $this->assertTrue($lock->get());
        try { $this->deferred(fn () => app(GeminiRateControl::class)->reserve('model'), 2); }
        finally { $lock->release(); }
    }

    public function test_retry_after_blocks_every_teacher_until_the_same_deadline(): void
    {
        config(['provaai.gemini_requests_per_minute' => 10]);
        $this->freezeTime();
        Http::fake(['*' => Http::response([], 429, ['Retry-After' => '30'])]);
        $response = Http::get('https://example.test');
        $rate = app(GeminiRateControl::class);
        $this->deferred(fn () => $rate->limited('model', $response), 30);
        $this->travel(29)->seconds();
        $this->deferred(fn () => $rate->reserve('model'), 1);
        $this->travel(1)->seconds();
        $rate->reserve('model');
        $this->deferred(fn () => $rate->reserve('model'), 6);
    }

    public function test_daily_quota_allows_fallback_instead_of_short_retries(): void
    {
        Http::fake(['*' => Http::response(['error' => ['details' => [['quotaId' => 'GenerateRequestsPerDayPerProjectPerModel-FreeTier']]]], 429)]);
        try { app(GeminiRateControl::class)->limited('model', Http::get('https://example.test')); $this->fail('Cota diária deve liberar a reserva.'); }
        catch (\RuntimeException $error) {
            $this->assertNotInstanceOf(AiDeferred::class, $error);
            $this->assertStringContainsString('diária', $error->getMessage());
        }
    }
}
