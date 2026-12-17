<?php

namespace Tests\Feature;

use App\Models\PracticeSession;
use App\Models\User;
use App\Services\Exam\CallAllowance;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CoachSessionTest extends TestCase
{
    use RefreshDatabase;

    private function startCoach(string $mode = 'wawancara'): PracticeSession
    {
        $this->post(route('exam.start', $mode), [
            'topic' => 'Data Analyst',
            'session_type' => 'coach',
            'consent' => '1',
        ])->assertRedirect();

        return PracticeSession::latest('id')->firstOrFail();
    }

    public function test_setup_only_offers_the_call(): void
    {
        // The app is a call with the examiner in its role, no mock exam to pick (not even with ?type=exam).
        foreach ([[], ['type' => 'exam'], ['focus' => 'structure', 'parts' => [3]]] as $query) {
            $this->get(route('exam.setup', ['mode' => 'wawancara'] + $query))->assertOk()
                ->assertSee('name="session_type" value="coach"', false)
                ->assertSee('Ngobrol dengan HR')
                ->assertDontSee('Simulasi ujian')
                ->assertDontSee('name="parts[]"', false);
        }
    }

    public function test_coach_opens_with_a_friendly_question_and_an_open_ended_call(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startCoach();

        $this->assertTrue($session->isCoaching());
        $opening = $session->messages()->first()->message;
        $this->assertStringContainsString('santai aja', $opening);
        // Short: at a booth the visitor waits for the whole greeting before they can talk.
        $this->assertLessThanOrEqual(2, preg_match_all('/[.?!](\s|$)/u', $opening));
        $this->assertStringEndsWith('?', $opening);

        $this->get(route('exam.room', $session))->assertOk()->assertSee('remaining_seconds', false);
        $this->assertSame('Ngobrol dengan HR · Data Analyst', $session->scenario_type);
    }

    public function test_the_call_clock_starts_when_the_call_is_picked_up_and_only_once(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startCoach();

        // The visitor spent four minutes on the "Yuk ngobrol" screen (mic test, camera permission, reading).
        $this->travel(4)->minutes();
        $this->getJson(route('exam.state', $session))->assertOk()->assertJsonPath('remaining_seconds', 360);

        // Picking up starts the ten minutes; the wait is not counted against the call or today's minutes.
        $this->postJson(route('exam.pickup', $session))->assertOk()->assertJsonPath('remaining_seconds', 600);
        $this->assertSame(0, app(CallAllowance::class)->usedSeconds(request()));

        // Only the first pick-up counts: calling it again later cannot reset the clock.
        $this->travel(3)->minutes();
        $this->postJson(route('exam.pickup', $session))->assertOk()->assertJsonPath('remaining_seconds', 420);

        // Someone else's call cannot be picked up.
        $this->flushSession();
        $this->postJson(route('exam.pickup', $session))->assertForbidden();
    }

    public function test_coach_turn_teaches_with_the_coach_persona_and_never_moves_through_parts(): void
    {
        $reply = 'Seru banget, magang di e-commerce itu modal bagus. Coba buka dengan hasilnya, misalnya: "Saya membantu tim menaikkan konversi 15 persen." Sekarang coba ucapkan ulang perkenalanmu dengan kalimat itu.';
        Http::fake([
            '*/exam/respond' => Http::response(['reply' => $reply]),
            '*' => Http::response([], 503),
        ]);
        $session = $this->startCoach();

        $response = $this->postJson(route('exam.answer', $session), [
            'answer' => 'Halo kak, saya Rina, lulusan statistika, pernah magang jadi analis data di e-commerce.',
            'duration_seconds' => 9,
            'timestamp_seconds' => 9,
        ])->assertOk()
            ->assertJsonPath('session_type', 'coach')
            ->assertJsonPath('completed', false);

        // The full coaching reply (4 sentences, ends without a question) is kept, except the number she never said
        // in the sentence to say: she fills in her own.
        $this->assertSame(str_replace('konversi 15 persen', 'konversi sekian persen', $reply), $response->json('examiner_message.text'));
        // One call lasts at most 10 minutes.
        $this->assertSame(600, $response->json('limit_seconds'));
        $this->assertGreaterThan(580, $response->json('remaining_seconds'));

        Http::assertSent(function ($request) {
            if (! str_ends_with($request->url(), '/exam/respond')) {
                return false;
            }
            $system = $request['messages'][0]['content'];

            return $request['directive'] === 'coach'
                && str_contains($system, 'BUKAN tes')
                && str_contains($system, 'pola STAR');
        });
    }

    public function test_offline_call_mostly_chats_and_tips_every_third_turn(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startCoach();
        $say = fn (string $answer, int $at) => $this->postJson(route('exam.answer', $session), [
            'answer' => $answer, 'duration_seconds' => 8, 'timestamp_seconds' => $at,
        ])->assertOk()->json('examiner_message.text');

        // Turns 1 and 2: a reaction and one curious question, no lesson.
        $first = $say('Eh saya eh lulusan statistika dan sekarang lagi cari kerja jadi data analyst.', 10);
        $this->assertStringEndsWith('?', $first);
        $this->assertStringNotContainsString('"eh"', $first);
        $second = $say('Hasilnya lumayan, laporan bulanan jadi lebih cepat dibaca sama tim sales.', 20);
        $this->assertStringNotContainsString('Coba ucapkan ulang', $second);
        $this->assertNotSame($first, $second);

        // Turn 3: a concrete tip, still friendly.
        $third = $say('Eh terus eh saya juga bikin dashboard pakai Excel buat tim.', 30);
        $this->assertStringContainsString('"eh"', $third);
    }

    public function test_offline_tips_ask_for_the_callers_own_result_instead_of_putting_one_in_their_mouth(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startCoach('sidang');
        $replies = [];
        foreach ([
            'Penelitian saya tentang deteksi penyakit daun padi pakai jaringan saraf konvolusi.',
            'Datanya saya ambil sendiri dari sawah di Kediri, fotonya pakai kamera ponsel.',
            'Saya pakai arsitektur MobileNet karena ringan dan bisa jalan di ponsel petani.',
            'Rencananya nanti aplikasinya dikasih ke kelompok tani di sekitar Kediri.',
            'Saya juga sempat bandingkan dengan model lain yang lebih berat di laptop kampus.',
            'Pembimbing saya bilang bagian metode sudah cukup rapi tapi analisisnya perlu ditambah.',
        ] as $i => $answer) {
            $replies[] = $this->postJson(route('exam.answer', $session), ['answer' => $answer, 'duration_seconds' => 9, 'timestamp_seconds' => 10 * ($i + 1)])
                ->assertOk()->json('examiner_message.text');
        }

        // The tips came (no number, no result in the answers), with gaps for the caller's own facts.
        $this->assertStringContainsString('angkamu sendiri', implode(' ', $replies));
        $this->assertStringContainsString('"Hasilnya, …"', implode(' ', $replies));
        foreach ($replies as $reply) {
            $this->assertStringNotContainsString('dua hari lebih cepat', $reply);
            $this->assertStringNotContainsString('87 persen', $reply);
        }

        // Nothing the caller never said is kept as a sentence they learned.
        $this->postJson(route('exam.finish', $session))->assertOk();
        foreach ($session->refresh()->feedback_notes['coach_report']['phrases'] as $phrase) {
            $this->assertStringNotContainsString('Hasilnya', $phrase);
        }
    }

    public function test_session_closes_when_time_is_up_and_shows_coaching_notes(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startCoach();

        $this->postJson(route('exam.answer', $session), [
            'answer' => 'Saya pernah memimpin proyek dashboard penjualan, waktu itu datanya berantakan, jadi saya bersihkan dan hasilnya laporan selesai dua hari lebih cepat.',
            'duration_seconds' => 14,
            'timestamp_seconds' => 14,
        ])->assertOk();

        // Wrap-up hint in the last 90 seconds, then the timer runs out while the person is silent.
        $this->travel(9)->minutes();
        $this->travel(31)->seconds();
        $this->postJson(route('exam.answer', $session), ['answer' => '', 'duration_seconds' => 0, 'timestamp_seconds' => 600, 'time_up' => true])
            ->assertOk()
            ->assertJsonPath('completed', true);

        $this->assertSame(1, $session->messages()->where('sender', 'user')->count());
        $closing = $session->messages()->where('sender', 'ai')->latest('id')->first();
        $this->assertSame('coach_close', $closing->meta['kind']);
        $this->assertStringNotContainsString('?', $closing->message);

        $this->postJson(route('exam.finish', $session))->assertOk();
        $notes = $session->refresh()->feedback_notes['coach_report'];
        $this->assertSame('coach', $notes['type']);
        $this->assertSame(1, $notes['stats']['turns']);
        $this->assertNotEmpty($notes['strengths']);
        $this->assertNotEmpty($notes['practice']);
        $this->assertArrayNotHasKey('exam_report', $session->feedback_notes);

        $this->get(route('exam.result', $session))->assertOk()
            ->assertSee('Catatan dari obrolan tadi')
            ->assertSee('Sudah bagus')
            ->assertSee('Latih berikutnya')
            ->assertDontSee('Band');

        $this->postJson(route('exam.answer', $session), ['answer' => 'lagi', 'duration_seconds' => 1, 'timestamp_seconds' => 1])->assertStatus(409);
    }

    public function test_a_call_is_closed_by_the_server_after_ten_minutes_even_if_the_app_keeps_talking(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startCoach();

        // An app that never sends time_up (or a tampered page): the first answer after 10:00 closes the call.
        $this->travel(10)->minutes();
        $this->travel(1)->seconds();
        $this->postJson(route('exam.answer', $session), ['answer' => 'Masih mau cerita lagi nih kak.', 'duration_seconds' => 3, 'timestamp_seconds' => 601])
            ->assertOk()
            ->assertJsonPath('completed', true)
            ->assertJsonPath('remaining_seconds', 0);

        $this->postJson(route('exam.answer', $session), ['answer' => 'Halo?', 'duration_seconds' => 1, 'timestamp_seconds' => 610])->assertStatus(409);
    }

    public function test_coach_phrases_are_collected_from_quoted_examples(): void
    {
        $reply = 'Bagus. Coba bilang: "Saya terbiasa menjelaskan data rumit dengan bahasa sederhana untuk tim bisnis." Sekarang coba ulangi dengan kalimat itu.';
        Http::fake([
            '*/exam/respond' => Http::response(['reply' => $reply]),
            '*' => Http::response([], 503),
        ]);
        $session = $this->startCoach();
        // Asked for help, so the ready-to-say sentence is the point of the turn (on a plain chat turn it is dropped).
        $this->postJson(route('exam.answer', $session), ['answer' => 'Gimana ya cara jelasin data ke tim bisnis supaya mereka paham?', 'duration_seconds' => 6, 'timestamp_seconds' => 6])->assertOk();

        $this->postJson(route('exam.finish', $session))->assertOk();

        $this->assertContains('Saya terbiasa menjelaskan data rumit dengan bahasa sederhana untuk tim bisnis.', $session->refresh()->feedback_notes['coach_report']['phrases']);
        $this->get(route('exam.result', $session))->assertSee('Kalimat yang bisa kamu pakai');
    }

    public function test_a_sentence_in_the_notes_can_be_heard_in_its_own_language(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startCoach();
        $this->postJson(route('exam.answer', $session), ['answer' => 'Saya bikin dashboard penjualan buat tim sales.', 'duration_seconds' => 6, 'timestamp_seconds' => 6])->assertOk();
        $this->postJson(route('exam.finish', $session))->assertOk();
        $notes = $session->refresh()->feedback_notes;
        $notes['coach_report']['phrases'] = ['Aku bikin dashboard penjualan buat tim sales.', 'We have three shops using it, and the owners say it is easy.'];
        $session->forceFill(['feedback_notes' => $notes])->save();

        // Each sentence has a button that asks for its voice.
        $this->get(route('exam.result', $session))->assertOk()->assertSee('Dengar')
            ->assertSee(str_replace('/', '\\/', route('exam.phrase', [$session, 0])), false)->assertSee(str_replace('/', '\\/', route('exam.phrase', [$session, 1])), false);

        // Without a voice service there is no audio: the page lets the browser say it, in the sentence's language.
        $this->getJson(route('exam.phrase', [$session, 0]))->assertOk()->assertJson(['audio_url' => null, 'language' => 'id']);
        $this->getJson(route('exam.phrase', [$session, 1]))->assertOk()->assertJson(['audio_url' => null, 'language' => 'en']);
        // Only the sentences of these notes, and only for whoever may read them.
        $this->getJson(route('exam.phrase', [$session, 2]))->assertNotFound();
        $this->flushSession();
        $this->actingAs(User::factory()->create())->getJson(route('exam.phrase', [$session, 0]))->assertForbidden();
        // The public copy of the notes has no button.
        $this->get($session->shareUrl())->assertOk()->assertSee('We have three shops')->assertDontSee('voicPhrase(', false);
    }

    public function test_coaching_sessions_stay_out_of_band_progress_and_leaderboard(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $user = User::factory()->create();
        $this->actingAs($user);
        $session = $this->startCoach();
        $this->postJson(route('exam.answer', $session), ['answer' => 'Halo kak, saya Rina dari statistika.', 'duration_seconds' => 4, 'timestamp_seconds' => 4])->assertOk();
        $this->postJson(route('exam.finish', $session))->assertOk();

        $this->get(route('dashboard'))->assertOk()->assertSee($session->reportUrl(), false)->assertDontSee('Perkembangan band keseluruhan');
        $this->get(route('practice.history'))->assertOk()->assertSee('coach');
    }

    public function test_a_weak_answer_from_the_report_can_be_practised_again_with_the_coach(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $user = User::factory()->create();
        $this->actingAs($user);

        // A finished exam with a weak answer.
        $this->post(route('exam.start', 'wawancara'), ['topic' => 'Data Analyst', 'session_type' => 'exam', 'parts' => [1], 'consent' => '1'])->assertRedirect();
        $exam = PracticeSession::latest('id')->firstOrFail();
        for ($i = 0; $i < 8 && ($exam->refresh()->exam_state['phase'] ?? null) !== 'completed'; $i++) {
            $this->postJson(route('exam.answer', $exam), ['answer' => 'Saya suka data karena seru aja sih.', 'duration_seconds' => 6, 'timestamp_seconds' => $i * 10])->assertOk();
        }
        $this->postJson(route('exam.finish', $exam), ['duration_seconds' => 120])->assertOk();
        $answer = $exam->refresh()->feedback_notes['exam_report']['answers'][0];

        // Every answer card offers a retry with the coach.
        $this->get(route('exam.result', $exam))->assertOk()->assertSee('Latih ulang pertanyaan ini');

        $this->post(route('exam.start', 'wawancara'), [
            'session_type' => 'coach', 'language' => 'id', 'topic' => 'Data Analyst', 'consent' => '1',
            'retry_question' => $answer['question'], 'retry_answer' => $answer['answer'],
        ])->assertRedirect();
        $coach = PracticeSession::latest('id')->firstOrFail();

        // The coach opens with that very question and asks for another go.
        $opening = $coach->messages()->first()->message;
        $this->assertStringContainsString('latih ulang', $opening);
        $this->assertStringContainsString($answer['question'], $opening);

        // The coach model knows the first answer, to compare and show the progress.
        $this->postJson(route('exam.answer', $coach), ['answer' => 'Saya tertarik ke data karena waktu magang saya bikin dashboard penjualan yang dipakai tiap minggu.', 'duration_seconds' => 12, 'timestamp_seconds' => 20])->assertOk();
        Http::assertSent(fn ($request) => str_contains((string) json_encode($request->data()), 'Saya suka data karena seru aja sih.')
            && str_contains((string) json_encode($request->data(), JSON_UNESCAPED_UNICODE), 'melatih ulang'));
    }

    public function test_without_the_local_ai_the_cloud_writes_the_coaching_notes(): void
    {
        Cache::flush();
        config(['services.groq.key' => 'test-key', 'exam.speed_mode' => 'online']);
        Http::fake(function ($request) {
            if (! str_contains($request->url(), 'api.groq.com')) {
                return Http::response([], 503);
            }
            $last = (string) collect($request->data()['messages'])->last()['content'];
            if (str_contains($last, 'Ringkas telepon latihan ini')) {
                return Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => "BAGUS:\n- Kamu sudah menyebut magang enam bulan sebagai bukti.\nLATIH:\n- Tutup jawaban kelemahan dengan langkah perbaikan.\nKALIMAT:\n- \"Kelemahan saya terlalu detail, sekarang saya pakai timeboxing.\""]]]]);
            }

            return Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => 'Oke, kebayang. Coba ulangi dengan satu contoh ya?']]]]);
        });

        $session = $this->startCoach();
        $this->postJson(route('exam.answer', $session), ['answer' => 'Saya mau latihan jawab pertanyaan kelemahan.', 'duration_seconds' => 5, 'timestamp_seconds' => 5])->assertOk();
        $this->postJson(route('exam.finish', $session), ['duration_seconds' => 60])->assertOk();

        // "Selesai" does not wait for the AI: the rule-based notes show with a spinner first.
        $this->assertSame('pending', $session->refresh()->feedback_notes['coach_report']['summary_source']);
        Http::assertNotSent(fn ($request) => str_contains((string) json_encode($request->data()), 'Ringkas telepon latihan ini'));
        $this->get(route('exam.result', $session))->assertOk()->assertSee('Lagi nulis catatan');

        // The report page then asks for the AI's notes, which replace the block.
        $notes = $this->postJson(route('exam.improvements', $session))->assertOk()->json('notes');
        $this->assertStringContainsString('Kamu sudah menyebut magang enam bulan sebagai bukti.', $notes);
        $this->assertStringNotContainsString('Lagi nulis catatan', $notes);

        $report = $session->refresh()->feedback_notes['coach_report'];
        $this->assertSame('ai', $report['summary_source']);
        $this->assertSame(['Kamu sudah menyebut magang enam bulan sebagai bukti.'], $report['strengths']);
        $this->assertSame(['Tutup jawaban kelemahan dengan langkah perbaikan.'], $report['practice']);
        $this->assertContains('Kelemahan saya terlalu detail, sekarang saya pakai timeboxing.', $report['phrases']);
    }

    public function test_sentences_in_the_notes_keep_only_numbers_and_results_the_caller_said(): void
    {
        Cache::flush();
        config(['services.groq.key' => 'test-key', 'exam.speed_mode' => 'online']);
        Http::fake(function ($request) {
            if (! str_contains($request->url(), 'api.groq.com')) {
                return Http::response([], 503);
            }
            $last = (string) collect($request->data()['messages'])->last()['content'];
            if (str_contains($last, 'Ringkas telepon latihan ini')) {
                return Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => "BAGUS:\n- Kamu menyebut tiga cabang.\nLATIH:\n- Sebutkan hasilnya.\nKALIMAT:\n- \"Saya bikin dashboard penjualan untuk 3 cabang, dan omzet naik 20% dalam sebulan.\"\n- \"Tim saya hemat 5 jam tiap minggu.\""]]]]);
            }

            return Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => 'Oke, kebayang. Terus gimana hasilnya?']]]]);
        });

        $session = $this->startCoach();
        $this->postJson(route('exam.answer', $session), ['answer' => 'Saya bikin dashboard penjualan untuk 3 cabang.', 'duration_seconds' => 5, 'timestamp_seconds' => 5])->assertOk();
        $this->postJson(route('exam.finish', $session), ['duration_seconds' => 60])->assertOk();
        $this->postJson(route('exam.improvements', $session))->assertOk();

        $phrases = $session->refresh()->feedback_notes['coach_report']['phrases'];
        // The caller said 3 branches, nothing about revenue or hours saved.
        $this->assertContains('Saya bikin dashboard penjualan untuk 3 cabang.', $phrases);
        $this->assertContains('Tim saya hemat sekian jam tiap minggu.', $phrases);
        $this->assertStringNotContainsString('20%', implode(' ', $phrases));
        $this->assertStringNotContainsString('omzet', implode(' ', $phrases));
    }

    public function test_the_talking_pace_only_counts_what_was_said_out_loud(): void
    {
        Cache::flush();
        config(['services.groq.key' => '']);
        Http::fake(fn () => Http::response([], 503));

        $spoken = 'saya bikin laporan penjualan mingguan untuk tim sales di kantor cabang supaya mereka tahu produk mana yang paling laku tiap minggu itu';
        $typed = 'terus saya juga bikin dashboard kecil pakai spreadsheet supaya manajer bisa lihat angka harian tanpa nunggu laporan selesai dan tim bisa langsung ambil keputusan soal stok barang di gudang';
        $session = $this->startCoach();
        // Spoken: 22 words in 11 seconds. Typed answers come with no speaking time.
        $this->postJson(route('exam.answer', $session), ['answer' => $spoken, 'duration_seconds' => 11, 'timestamp_seconds' => 15])->assertOk();
        $this->postJson(route('exam.answer', $session), ['answer' => $typed, 'duration_seconds' => 0, 'timestamp_seconds' => 90])->assertOk();
        $this->postJson(route('exam.finish', $session), ['duration_seconds' => 120])->assertOk();

        $stats = $session->refresh()->feedback_notes['coach_report']['stats'];
        $this->assertSame(11, $stats['speaking_seconds']);
        $this->assertSame(22, $stats['spoken_words']);
        $this->assertSame(120, $stats['average_wpm']);

        // Only typing: no pace at all.
        $typedOnly = $this->startCoach();
        $this->postJson(route('exam.answer', $typedOnly), ['answer' => $typed, 'duration_seconds' => 0, 'timestamp_seconds' => 40])->assertOk();
        $this->postJson(route('exam.finish', $typedOnly), ['duration_seconds' => 60])->assertOk();
        $this->assertNull($typedOnly->refresh()->feedback_notes['coach_report']['stats']['average_wpm']);
    }

    public function test_the_caller_can_end_the_call_by_saying_so(): void
    {
        Cache::flush();
        config(['services.groq.key' => '']);
        Http::fake(fn () => Http::response([], 503));

        // A thank-you is answered with "lanjut atau udahan?", not with one more question...
        $session = $this->startCoach();
        $this->postJson(route('exam.answer', $session), ['answer' => 'Baik kak, terima kasih.', 'duration_seconds' => 3, 'timestamp_seconds' => 30])
            ->assertOk()->assertJsonPath('completed', false);
        $this->assertStringContainsString('udahan', $session->messages()->where('sender', 'ai')->latest('id')->first()->message);
        // ...and "udahan aja" then closes it like the timer would.
        $this->postJson(route('exam.answer', $session), ['answer' => 'Udahan aja kak', 'duration_seconds' => 2, 'timestamp_seconds' => 40])
            ->assertOk()->assertJsonPath('completed', true);
        $this->assertSame('coach_close', $session->messages()->where('sender', 'ai')->latest('id')->first()->meta['kind']);

        // "Lanjut" keeps the call going.
        $going = $this->startCoach();
        $this->postJson(route('exam.answer', $going), ['answer' => 'Oke makasih kak', 'duration_seconds' => 2, 'timestamp_seconds' => 20])->assertOk();
        $this->postJson(route('exam.answer', $going), ['answer' => 'Lanjut dong kak', 'duration_seconds' => 2, 'timestamp_seconds' => 30])
            ->assertOk()->assertJsonPath('completed', false);

        // A clear goodbye ends it at once.
        $bye = $this->startCoach();
        $this->postJson(route('exam.answer', $bye), ['answer' => 'Oke kak, udah dulu ya, dadah', 'duration_seconds' => 2, 'timestamp_seconds' => 20])
            ->assertOk()->assertJsonPath('completed', true);
    }

    public function test_a_reply_that_slipped_into_english_is_asked_again_in_indonesian(): void
    {
        Cache::flush();
        config(['services.groq.key' => 'test-key', 'exam.speed_mode' => 'online']);
        $asked = 0;
        Http::fake(function ($request) use (&$asked) {
            if (! str_contains($request->url(), 'api.groq.com')) {
                return Http::response([], 503);
            }
            $last = (string) collect($request->data()['messages'])->last()['content'];
            if (str_contains($last, 'Ringkas telepon')) {
                return Http::response([], 503);
            }
            $asked++;
            $reply = str_contains($last, 'Tulis ulang balasan yang sama dalam bahasa Indonesia')
                ? 'Tiga video seminggu, lumayan padat ya. Gimana caranya kamu jaga kontennya tetap fresh?'
                : 'Three videos a week, that is a serious workload. How did you keep the content fresh?';

            return Http::response(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => $reply]]]]);
        });

        $session = $this->startCoach();
        $this->postJson(route('exam.answer', $session), ['answer' => 'Aku dulu pegang akun TikTok UKM kampus, tiap minggu bikin tiga video.', 'duration_seconds' => 6, 'timestamp_seconds' => 10])->assertOk();

        $this->assertSame(2, $asked);
        $this->assertSame('Tiga video seminggu, lumayan padat ya. Gimana caranya kamu jaga kontennya tetap fresh?', $session->messages()->where('sender', 'ai')->latest('id')->first()->message);
        // Which cloud model wrote it is kept with the message.
        $this->assertSame(config('services.groq.model'), $session->messages()->where('sender', 'ai')->latest('id')->first()->meta['model'] ?? null);

        // A caller who talks English gets English back without a second ask.
        $asked = 0;
        $this->postJson(route('exam.answer', $session), ['answer' => 'I handled the campus TikTok account and made three videos every week.', 'duration_seconds' => 6, 'timestamp_seconds' => 30])->assertOk();
        $this->assertSame(1, $asked);
    }
}
