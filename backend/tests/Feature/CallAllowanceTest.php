<?php

namespace Tests\Feature;

use App\Models\PracticeSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CallAllowanceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Http::fake(['*' => Http::response([], 503)]);
        config(['exam.coach_minutes' => 10, 'exam.daily_call_minutes' => 25]);
    }

    private function startCall(string $ip = '203.0.113.7')
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $ip])->post(route('exam.start', 'wawancara'), [
            'topic' => 'Data Analyst', 'session_type' => 'coach', 'consent' => '1',
        ]);
    }

    private function hangUp(PracticeSession $session): void
    {
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])->postJson(route('exam.finish', $session))->assertOk();
    }

    public function test_a_guest_gets_the_daily_minutes_and_the_last_call_is_shorter(): void
    {
        // Two full 10-minute calls...
        foreach ([1, 2] as $_) {
            $this->startCall()->assertRedirect();
            $this->travel(10)->minutes();
            $this->hangUp(PracticeSession::latest('id')->firstOrFail());
        }

        // ...leave 5 of the 25 minutes: the third call lasts 5 minutes.
        $this->startCall()->assertRedirect();
        $third = PracticeSession::latest('id')->firstOrFail();
        $this->assertSame(300, $third->exam_state['limit_seconds']);
        $this->assertSame('203.0.113.7', $third->feedback_notes['guest_ip']);
        $this->travel(5)->minutes();
        $this->hangUp($third);

        // Used up: no fourth call today, with a friendly message.
        $this->startCall()->assertSessionHasErrors('quota');
        $this->assertSame(3, PracticeSession::count());

        // Someone else (another address) still can, and so can this guest tomorrow.
        $this->startCall('198.51.100.4')->assertRedirect();
        $this->travel(1)->days();
        $this->startCall()->assertRedirect();
    }

    public function test_hanging_up_early_only_counts_the_minutes_talked(): void
    {
        $this->startCall()->assertRedirect();
        $this->travel(3)->minutes();
        $this->hangUp(PracticeSession::latest('id')->firstOrFail());

        $this->startCall()->assertRedirect();
        $this->assertSame(600, PracticeSession::latest('id')->firstOrFail()->exam_state['limit_seconds']);
    }

    public function test_the_booth_laptop_itself_is_not_limited(): void
    {
        config(['exam.daily_call_minutes' => 1]);
        foreach ([1, 2, 3] as $_) {
            $this->startCall('127.0.0.1')->assertRedirect();
            $this->travel(10)->minutes();
        }
        $this->assertSame(3, PracticeSession::count());
    }

    public function test_accounts_are_counted_per_account_on_the_website_and_in_the_app(): void
    {
        config(['exam.daily_call_minutes' => 10]);
        $user = User::factory()->create();

        $this->actingAs($user)->startCall('127.0.0.1')->assertRedirect();
        $this->travel(10)->minutes();

        $this->actingAs($user)->startCall('127.0.0.1')->assertSessionHasErrors('quota');
        $this->actingAs($user, 'sanctum')->postJson('/api/v1/exam/wawancara/start', ['consent' => true, 'session_type' => 'coach'])
            ->assertStatus(429)
            ->assertJsonPath('code', 'daily_limit');
    }
}
