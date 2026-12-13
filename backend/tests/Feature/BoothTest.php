<?php

namespace Tests\Feature;

use App\Models\PracticeSession;
use App\Services\Exam\ExaminerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class BoothTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake(['*' => Http::response([], 503)]);
        config(['exam.booth_pin' => '2468', 'exam.public_url' => 'http://192.168.1.50:8000']);
    }

    public function test_operator_page_needs_the_pin(): void
    {
        $this->get(route('booth.index'))->assertOk()->assertSee('PIN operator')->assertDontSee('Pengunjung berikutnya');
        $this->get(route('booth.board'))->assertRedirect(route('booth.index'));

        $this->post(route('booth.unlock'), ['pin' => '0000'])->assertSessionHasErrors('pin');
        $this->post(route('booth.unlock'), ['pin' => '2468'])->assertRedirect(route('booth.index'));

        $this->get(route('booth.index'))->assertOk()
            ->assertSee('Pengunjung berikutnya')
            ->assertSee('http://192.168.1.50:8000/latihan');
    }

    /**
     * Without VOIC_PUBLIC_URL every QR points at this laptop (localhost), which no phone can open:
     * the operator is told on their own page, never on a visitor's report.
     */
    public function test_the_operator_is_warned_when_phones_cannot_reach_the_qr_codes(): void
    {
        $this->withSession(['booth_unlocked' => true])->get(route('booth.index'))->assertOk()->assertDontSee('VOIC_PUBLIC_URL');

        config(['exam.public_url' => null]);
        URL::forceRootUrl('http://127.0.0.1:8000');

        $this->withSession(['booth_unlocked' => true])->get(route('booth.index'))->assertOk()
            ->assertSee('QR belum bisa dibuka dari HP')
            ->assertSee('VOIC_PUBLIC_URL');
    }

    public function test_operator_page_is_disabled_without_a_configured_pin(): void
    {
        config(['exam.booth_pin' => null]);

        $this->get(route('booth.index'))->assertOk()->assertSee('VOIC_BOOTH_PIN');
        $this->post(route('booth.unlock'), ['pin' => ''])->assertSessionHasErrors('pin');
    }

    public function test_the_board_lists_todays_calls_with_first_names_and_no_scores(): void
    {
        // Midday, so "10 minutes ago" is still today whenever the suite runs (it failed at 00:00 WIB).
        $this->travelTo(now()->setTime(12, 0));

        foreach ([['Budi Santoso', 'pitching', 250, 0], ['Rina Wulandari', 'wawancara', 400, 1], ['Kemarin Saja', 'sidang', 300, 2], ['Belum Tutup', 'sidang', 0, 3]] as [$name, $mode, $seconds, $order]) {
            $notes = ['guest_name' => $name];
            if ($name !== 'Belum Tutup') {
                $notes['coach_report'] = ['type' => 'coach', 'stats' => ['turns' => 4]];
            }
            $session = PracticeSession::create([
                'user_id' => null,
                'scenario_type' => 'Ngobrol',
                'exam_mode' => $mode,
                'duration_seconds' => $seconds,
                'feedback_notes' => $notes,
            ]);
            $session->forceFill(['created_at' => $name === 'Kemarin Saja' ? now()->subDay() : now()->subMinutes(10 - $order)])->save();
        }

        // Newest first; a call still going (no report yet) and yesterday's are not on it.
        $this->withSession(['booth_unlocked' => true])->get(route('booth.board'))->assertOk()
            ->assertSee('2 orang udah berani nelpon')
            ->assertSeeInOrder(['Rina', 'nelpon HR Recruiter', '7 mnt', 'Budi', 'nelpon Investor', '4 mnt'])
            ->assertDontSee('Wulandari')
            ->assertDontSee('Kemarin')
            ->assertDontSee('Belum');

        // The operator sees the same calls and the minutes talked, not an average score.
        $this->withSession(['booth_unlocked' => true])->get(route('booth.index'))->assertOk()
            ->assertSee('Telepon selesai')
            ->assertSee('Menit ngobrol')
            ->assertDontSee('band')
            ->assertSeeInOrder(['Rina', 'Budi']);
    }

    public function test_a_visitor_who_calls_again_is_listed_once(): void
    {
        // Rina called three times; anonymous visitors are different people and all stay.
        foreach ([['Rina Wulandari', 'UB'], ['Rina Wulandari', 'UB'], ['rina wulandari', 'ub'], ['Budi Santoso', 'UM'], ['Pengunjung', null], ['Pengunjung', null]] as [$name, $campus]) {
            PracticeSession::create([
                'user_id' => null,
                'scenario_type' => 'Ngobrol',
                'exam_mode' => 'wawancara',
                'duration_seconds' => 120,
                'feedback_notes' => ['guest_name' => $name, 'campus' => $campus, 'coach_report' => ['type' => 'coach']],
            ]);
        }

        $page = $this->withSession(['booth_unlocked' => true])->get(route('booth.board'))->assertOk();
        $this->assertSame(1, substr_count($page->getContent(), '>Rina<'), 'Rina is listed once');
        $this->assertSame(1, substr_count($page->getContent(), '>Budi<'));
        $this->assertSame(2, substr_count($page->getContent(), '>Pengunjung<'));
        // The headline and the welcome screen count people (4), not calls (6).
        $page->assertSee('4 orang udah berani nelpon');
        $this->get(route('attract'))->assertOk()->assertSee('4 orang sudah ditelepon hari ini');
        // An Indonesian month, whatever APP_LOCALE says.
        app()->setLocale('en');
        $this->travelTo(now()->setDate(2026, 12, 14));
        $this->withSession(['booth_unlocked' => true])->get(route('booth.board'))->assertSee('14 Desember');
    }

    public function test_the_board_hides_a_phone_qr_that_points_at_the_laptop_itself(): void
    {
        config(['exam.public_url' => null]);
        URL::forceRootUrl('http://127.0.0.1:8000');

        $this->withSession(['booth_unlocked' => true])->get(route('booth.board'))->assertOk()
            ->assertDontSee('id="board-qr"', false)
            ->assertSee('Angkat teleponnya di laptop booth');
    }

    public function test_the_qr_codes_use_the_tunnel_started_for_the_booth(): void
    {
        config(['exam.public_url' => null]);
        URL::forceRootUrl('http://127.0.0.1:8000');
        $log = tempnam(sys_get_temp_dir(), 'tunnel');
        // As cloudflared writes it: a failed request first (its API address is not the tunnel), then the new address.
        file_put_contents($log, implode("\n", [
            '{"level":"info","message":"Requesting new quick Tunnel on trycloudflare.com..."}',
            '{"level":"error","message":"failed to request quick Tunnel: Post \\"https://api.trycloudflare.com/tunnel\\""}',
            '{"level":"info","message":"|  https://old-dead-link.trycloudflare.com  |"}',
            '{"level":"info","message":"|  https://brave-call-booth.trycloudflare.com  |"}',
        ]));
        config(['exam.tunnel_log' => $log]);

        try {
            $this->withSession(['booth_unlocked' => true])->get(route('booth.board'))->assertOk()
                ->assertSee('id="board-qr"', false)
                ->assertSee('https://brave-call-booth.trycloudflare.com/latihan', false);

            // A tunnel whose window was closed (cloudflared logs its shutdown) is not used, so no QR leads nowhere.
            file_put_contents($log, "\n".'{"level":"info","message":"Initiating graceful shutdown due to signal terminated ..."}'."\n".'{"level":"info","message":"Tunnel server stopped"}', FILE_APPEND);
            $this->assertNull(\App\Services\PublicUrl::tunnel());
            $this->withSession(['booth_unlocked' => true])->get(route('booth.board'))->assertOk()->assertDontSee('id="board-qr"', false);
            // Started again: the new address after the old shutdown counts.
            file_put_contents($log, "\n".'{"level":"info","message":"|  https://second-start.trycloudflare.com  |"}', FILE_APPEND);
            $this->assertSame('https://second-start.trycloudflare.com', \App\Services\PublicUrl::tunnel());

            // Set by hand, VOIC_PUBLIC_URL still wins.
            config(['exam.public_url' => 'http://192.168.1.50:8000']);
            $this->assertSame('http://192.168.1.50:8000/latihan', \App\Services\PublicUrl::to('latihan'));
        } finally {
            unlink($log);
        }

        // Once the script stopped the tunnel and deleted its log, the QR is hidden again.
        config(['exam.public_url' => null]);
        $this->assertFalse(\App\Services\PublicUrl::reachableFromPhone());
    }

    public function test_next_visitor_clears_the_guest_session(): void
    {
        $this->withSession([
            'booth_unlocked' => true,
            'active_guest_session_id' => 5,
            'guest_session_token' => 'abc',
            'guest_name' => 'Budi',
        ])->post(route('booth.next'))->assertRedirect(route('exam.index'));

        $this->assertNull(session('guest_session_token'));
        $this->assertNull(session('active_guest_session_id'));
        $this->assertTrue(session('booth_unlocked'));
    }

    public function test_welcome_screen_is_public_and_shows_the_examiners_calling(): void
    {
        $this->get(route('attract'))->assertOk()
            // A call, not an exam: no examiner wording, report or fixed exam length on the booth screen.
            ->assertSee('sambil nelpon AI.')
            ->assertSee('Ngobrol maks. '.config('exam.coach_minutes').' menit')
            ->assertDontSee('rapor')
            ->assertDontSee('Berani ditelepon')
            ->assertSee('HR Recruiter')
            ->assertSee('Dosen Penguji')
            ->assertSee('Investor')
            ->assertSee('Angkat')
            ->assertSee('http://192.168.1.50:8000/latihan')
            ->assertSee("sessionStorage.setItem('voic_kiosk', '1')", false);
    }

    public function test_the_welcome_screen_hides_a_phone_qr_that_points_at_the_laptop_itself(): void
    {
        config(['exam.public_url' => null]);
        URL::forceRootUrl('http://127.0.0.1:8000');

        $this->get(route('attract'))->assertOk()
            ->assertDontSee('Atau coba dari HP kamu')
            ->assertDontSee('id="attract-qr"', false);
    }

    public function test_picking_up_forgets_the_previous_visitor_and_opens_that_examiner(): void
    {
        $this->withSession([
            'active_guest_session_id' => 5,
            'guest_session_token' => 'abc',
            'guest_name' => 'Budi',
            'study_code' => 'X1',
        ])->post(route('attract.pickup'), ['mode' => 'pitching'])->assertRedirect(route('exam.setup', 'pitching'));

        $this->assertNull(session('active_guest_session_id'));
        $this->assertNull(session('guest_session_token'));
        $this->assertNull(session('guest_name'));
        $this->assertNull(session('study_code'));

        $this->post(route('attract.pickup'), ['mode' => 'nope'])->assertNotFound();
    }

    public function test_pages_send_an_idle_kiosk_back_to_the_welcome_screen_but_not_the_call(): void
    {
        $this->get(route('exam.index'))->assertSee("sessionStorage.getItem('voic_kiosk')", false)
            // Kiosk hides sign-in and site links, and offers a way back to the welcome screen.
            ->assertSee("classList.add('voic-kiosk')", false)
            ->assertSee('data-kiosk-hide href="'.route('register').'"', false)
            ->assertSee('data-kiosk-href="'.route('attract').'"', false);
        $this->get(route('attract'))->assertDontSee('Masih di sini?');
    }

    public function test_welcome_screen_shows_an_online_or_offline_chip_for_the_operator(): void
    {
        $this->get(route('attract'))->assertSee('sambut\/status', false)->assertSee('Mode offline');

        $this->getJson(route('attract.status'))->assertOk()
            ->assertJsonStructure(['internet', 'cloud_ai', 'online_voice', 'ai_service']);
    }

    public function test_next_visitor_requires_the_operator(): void
    {
        $this->post(route('booth.next'))->assertForbidden();
    }

    public function test_the_operator_sees_who_answered_the_visitors_lately(): void
    {
        Cache::flush();
        $this->get(route('booth.health'))->assertForbidden();

        $session = PracticeSession::create(['user_id' => null, 'scenario_type' => 'Wawancara Kerja', 'exam_mode' => 'wawancara']);
        foreach (['cloud_llm', 'cloud_llm', 'cloud_llm', 'offline_composer', null] as $engine) {
            $session->messages()->create(['sender' => 'ai', 'message' => 'Halo', 'meta' => array_filter(['engine' => $engine])]);
        }
        // An hour ago: not part of the picture any more.
        $session->messages()->create(['sender' => 'ai', 'message' => 'Lama', 'meta' => ['engine' => 'offline_composer']])
            ->forceFill(['created_at' => now()->subHour()])->save();
        ExaminerService::noteQuotaFull();
        ExaminerService::noteQuotaFull();

        $this->withSession(['booth_unlocked' => true])->getJson(route('booth.health'))->assertOk()
            ->assertJsonPath('turns', ['cloud' => 3, 'local' => 0, 'composer' => 1, 'total' => 4])
            ->assertJsonPath('quota_full', 2)
            ->assertJsonPath('level', 'amber');

        // Mostly the fallback while the quota is full: red, with advice for the operator.
        foreach (range(1, 4) as $i) {
            $session->messages()->create(['sender' => 'ai', 'message' => 'Halo', 'meta' => ['engine' => 'offline_composer']]);
        }
        Cache::put('voic.connectivity', ['internet' => true, 'cloud_ai' => true, 'online_voice' => true, 'ai_service' => true], 60);
        $this->withSession(['booth_unlocked' => true])->getJson(route('booth.health'))
            ->assertJsonPath('level', 'red')
            ->assertJsonPath('advice', fn ($advice) => str_contains((string) $advice, 'Kuota AI cloud gratis penuh'));
    }

    public function test_the_operator_is_told_when_no_cloud_key_is_set_or_nothing_answers(): void
    {
        Cache::flush();
        config(['services.groq.key' => '', 'services.cerebras.key' => '', 'services.openai.key' => '']);
        Cache::put('voic.connectivity', ['internet' => true, 'cloud_ai' => false, 'online_voice' => true, 'ai_service' => false], 60);
        $this->withSession(['booth_unlocked' => true])->getJson(route('booth.health'))->assertOk()
            ->assertJsonPath('level', 'amber')
            ->assertJsonPath('advice', fn ($advice) => str_contains((string) $advice, 'GROQ_API_KEY kosong'));

        // A key is set, yet every turn came from the fallback (seen with the cloud and the local model both down).
        config(['services.groq.key' => 'test-key']);
        $session = PracticeSession::create(['user_id' => null, 'scenario_type' => 'Wawancara Kerja', 'exam_mode' => 'wawancara']);
        foreach (range(1, 5) as $i) {
            $session->messages()->create(['sender' => 'ai', 'message' => 'Halo', 'meta' => ['engine' => 'offline_composer']]);
        }
        $this->withSession(['booth_unlocked' => true])->getJson(route('booth.health'))
            ->assertJsonPath('level', 'red')
            ->assertJsonPath('advice', fn ($advice) => str_contains((string) $advice, 'voic:doctor'));
    }

    public function test_the_operator_is_told_when_the_free_daily_quota_runs_out(): void
    {
        Cache::flush();
        config(['services.groq.key' => 'test-key', 'services.groq.model' => 'openai/gpt-oss-120b', 'services.groq.fallback_model' => 'qwen/qwen3.8-27b', 'services.groq.third_model' => '']);
        Cache::put('voic.connectivity', ['internet' => true, 'cloud_ai' => true, 'online_voice' => true, 'ai_service' => true], 60);
        // Seen 2026-12-14: the main model's 200,000 tokens a day were gone after about a hundred turns.
        Http::swap(new \Illuminate\Http\Client\Factory);
        Http::fake(function ($request) {
            if (($request->data()['model'] ?? null) === 'openai/gpt-oss-120b') {
                return Http::response(['error' => ['message' => 'Rate limit reached for model `openai/gpt-oss-120b` in organization `org_x` service tier `on_demand` on tokens per day (TPD): Limit 200000, Used 198921, Requested 2367. Please try again in 1h12m3.5s.']], 429);
            }

            return Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => 'Oke, kebayang. Terus gimana?']]]]);
        });

        $this->assertSame('Oke, kebayang. Terus gimana?', app(ExaminerService::class)->callCloudModel([['role' => 'user', 'content' => 'Halo']]));
        $this->assertSame(['openai/gpt-oss-120b'], array_keys(ExaminerService::dailyQuotaFull()));

        $this->withSession(['booth_unlocked' => true])->getJson(route('booth.health'))->assertOk()
            ->assertJsonPath('daily_full', ['openai/gpt-oss-120b'])
            ->assertJsonPath('level', 'amber')
            ->assertJsonPath('advice', fn ($advice) => str_contains((string) $advice, 'Kuota harian gratis openai/gpt-oss-120b habis'));
        $this->artisan('voic:doctor')->expectsOutputToContain('Kuota harian gratis openai/gpt-oss-120b habis');
    }
}
