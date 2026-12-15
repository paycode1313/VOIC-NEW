<?php

namespace Tests\Feature;

use App\Services\Exam\ExaminerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class CallRateLimitTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $examiner = Mockery::mock(ExaminerService::class);
        $examiner->shouldReceive('availability')->andReturn(['cloud' => true]);
        $examiner->shouldReceive('connectivity')->andReturn(['internet' => true, 'ai_service' => true]);
        $this->app->instance(ExaminerService::class, $examiner);
    }

    public function test_one_caller_running_out_does_not_block_another_on_the_same_wifi(): void
    {
        // Booth phones reach the tunnel from one public IP; each has its own session.
        [$a, $b] = [str_repeat('a', 40), str_repeat('b', 40)];
        $phone = fn (string $cookie) => $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])
            ->withCredentials()->withCookie(config('session.cookie'), $cookie);

        for ($i = 0; $i < 30; $i++) {
            $phone($a)->getJson(route('exam.status'))->assertOk();
        }
        $phone($a)->getJson(route('exam.status'))->assertStatus(429);

        // A second visitor on the same Wi-Fi still gets through, and so does the first one on another route.
        $phone($b)->getJson(route('exam.status'))->assertOk();
        $phone($a)->getJson(route('attract.status'))->assertOk();
    }

    public function test_one_address_still_has_a_ceiling(): void
    {
        // Twenty callers' worth from one IP, then it stops even with a new session each time.
        for ($i = 0; $i < 600; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.9'])->getJson(route('exam.status'))->assertOk();
            $this->flushSession();
        }
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.9'])->getJson(route('exam.status'))->assertStatus(429);
    }
}
