<?php

namespace Tests\Feature;

use App\Models\PracticeSession;
use App\Services\Exam\ExamFlowService;
use App\Services\Exam\ExaminerService;
use App\Services\Exam\ExaminerVoice;
use App\Services\Exam\ExamReportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * A stuck candidate ("bingung mau ngomong apa", "bahasa Inggrisnya apa ya", the "Bantu aku ngomong" button) gets a
 * sentence to say, like a speaking tutor, and the same question stays open.
 */
class ExamHelpTest extends TestCase
{
    use RefreshDatabase;

    public function test_stuck_candidates_are_recognised(): void
    {
        $flow = app(ExamFlowService::class);

        $this->assertTrue($flow->needsHelp('Duh, aku bingung mau ngomong apa', 'id'));
        $this->assertTrue($flow->needsHelp('Apa ya bahasa Inggrisnya?', 'id'));
        // Seen live 2026-12-14, with the comma speech recognition puts in.
        $this->assertTrue($flow->needsHelp('Hmm, the hardest part was, eh, apa ya, bahasa Inggrisnya ngatur database yang lambat.', 'en'));
        $this->assertTrue($flow->needsHelp('Gimana ya cara jelasin hasil penelitian saya?', 'id'));
        $this->assertTrue($flow->needsHelp('Nggak tau mau jawab gimana', 'id'));
        $this->assertTrue($flow->needsHelp('Nggak tahu', 'id'));
        $this->assertTrue($flow->needsHelp('Sorry, how do I say it?', 'en'));
        $this->assertTrue($flow->needsHelp("I'm stuck", 'en'));
        // An English session answered in Indonesian: the idea is there, the English is not.
        $this->assertTrue($flow->needsHelp('Saya pernah kerja di startup dan saya pegang bagian frontend', 'en'));

        $this->assertFalse($flow->needsHelp('I built the frontend of a payment app with React for two years.', 'en'));
        $this->assertFalse($flow->needsHelp('Saya sempat bingung waktu memilih metode, akhirnya saya pakai YOLOv8 karena datanya kecil.', 'id'));
        $this->assertFalse($flow->needsHelp('', 'id'));
    }

    public function test_a_stuck_candidate_gets_a_sentence_to_say_and_the_question_stays_open(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startExam('en');

        $response = $this->postJson(route('exam.answer', $session), [
            'answer' => 'Hmm, how do I say it in English?',
            'duration_seconds' => 5,
            'timestamp_seconds' => 10,
        ])->assertOk();

        $text = $response->json('examiner_message.text');
        $this->assertMatchesRegularExpression('/"[^"]{10,}"/', $text, 'A sentence to say, in quotes.');
        $this->assertStringContainsString('own words', $text);

        $state = $session->refresh()->exam_state;
        $this->assertSame(0, $state['question_index']);
        $this->assertSame(0, $state['followups_used']);
        $this->assertSame(1, $state['helps_used']);

        $asked = $session->messages()->where('sender', 'user')->latest('id')->first();
        $this->assertSame('help', $asked->meta['kind']);
        $this->assertSame(ExaminerService::DIRECTIVE_HELP, $session->messages()->where('sender', 'ai')->latest('id')->first()->meta['kind']);
    }

    public function test_the_help_flag_works_and_help_is_limited_per_question(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startExam('id');

        // API clients may send the flag; what was said goes along (here: a real start of an answer).
        $this->postJson(route('exam.answer', $session), [
            'answer' => 'Saya lulusan informatika, terus',
            'help' => true,
            'duration_seconds' => 5,
            'timestamp_seconds' => 10,
        ])->assertOk();
        $this->assertSame(1, $session->refresh()->exam_state['helps_used']);

        $this->postJson(route('exam.answer', $session), [
            'answer' => 'Bingung mau ngomong apa',
            'duration_seconds' => 5,
            'timestamp_seconds' => 20,
        ])->assertOk();
        $this->assertSame(2, $session->refresh()->exam_state['helps_used']);

        // Twice per question is help; a third time the conversation goes on as usual.
        $this->postJson(route('exam.answer', $session), [
            'answer' => 'Bingung mau ngomong apa',
            'duration_seconds' => 5,
            'timestamp_seconds' => 30,
        ])->assertOk();
        $last = $session->messages()->where('sender', 'ai')->latest('id')->first();
        $this->assertNotSame(ExaminerService::DIRECTIVE_HELP, $last->meta['kind']);
    }

    public function test_help_turns_are_not_scored(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        $session = $this->startExam('id');

        $this->postJson(route('exam.answer', $session), ['answer' => 'Bantu aku dong', 'duration_seconds' => 3, 'timestamp_seconds' => 5])->assertOk();
        $this->assertSame('help', $session->messages()->where('sender', 'user')->first()->meta['kind']);

        $answers = [
            'Saya lulusan informatika dari Universitas Brawijaya dan pernah magang dua kali sebagai frontend developer di startup.',
            'Saya suka posisi ini karena saya senang membangun tampilan yang dipakai banyak orang setiap hari.',
            'Kelebihan saya teliti, kelemahan saya kadang terlalu lama merapikan detail kecil sebelum rilis.',
            'Lima tahun lagi saya ingin memimpin tim frontend kecil dan membimbing developer junior.',
            'Saya biasanya belajar dari dokumentasi resmi lalu langsung mencoba di proyek kecil.',
        ];
        foreach ($answers as $i => $answer) {
            if ($session->refresh()->exam_state['phase'] === ExamFlowService::PHASE_COMPLETED) {
                break;
            }
            $this->postJson(route('exam.answer', $session), ['answer' => $answer, 'duration_seconds' => 20, 'timestamp_seconds' => 30 * ($i + 1)])->assertOk();
        }

        $report = app(ExamReportService::class)->finalize($session->refresh(), 120);
        $this->assertNotEmpty($report['answers']);
        $this->assertNotContains('Bantu aku dong', array_column($report['answers'], 'answer'));
    }

    public function test_the_examiner_never_introduces_itself_as_the_app(): void
    {
        Http::fake(['*' => Http::response([], 503)]);
        // Twelve sessions in a row: more than a guest may start per minute.
        $this->withoutMiddleware(ThrottleRequests::class);

        foreach (['wawancara', 'sidang', 'pitching'] as $mode) {
            foreach (['id', 'en'] as $language) {
                $this->post(route('exam.start', $mode), ['topic' => 'Topik uji', 'language' => $language, 'parts' => [1], 'consent' => '1'])->assertRedirect();
                $opening = PracticeSession::latest('id')->firstOrFail()->messages()->first()->message;
                $this->assertStringNotContainsString('VOIC', $opening, "{$mode}/{$language}: {$opening}");

                $this->post(route('exam.start', $mode), ['topic' => 'Topik uji', 'language' => $language, 'session_type' => 'coach', 'consent' => '1'])->assertRedirect();
                $opening = PracticeSession::latest('id')->firstOrFail()->messages()->first()->message;
                $this->assertStringNotContainsString('VOIC', $opening, "coach {$mode}/{$language}: {$opening}");
            }
        }
    }

    public function test_silence_gets_silence_back(): void
    {
        Http::fake(['*' => Http::response([], 503)]);

        foreach (['exam', 'coach'] as $type) {
            $this->post(route('exam.start', 'wawancara'), ['topic' => 'Frontend Developer', 'language' => 'id', 'parts' => [1], 'session_type' => $type, 'consent' => '1'])->assertRedirect();
            $session = PracticeSession::latest('id')->firstOrFail();

            $this->postJson(route('exam.answer', $session), ['answer' => '', 'duration_seconds' => 8, 'timestamp_seconds' => 10])
                ->assertOk()->assertJsonPath('examiner_message', null);

            // Nothing was said, so nothing is recorded and nobody talks: still just the greeting.
            $this->assertSame(1, $session->messages()->count(), $type);
        }
    }

    public function test_what_whisper_writes_for_a_silent_recording_counts_as_silence(): void
    {
        foreach (['Terima kasih.', 'Terima kasih telah menonton!', 'Thanks for watching.', '...', ' you '] as $ghost) {
            $this->assertTrue(ExaminerVoice::isSilenceHallucination($ghost), $ghost);
        }
        foreach (['Terima kasih, Pak, saya mulai dari latar belakang.', '2000.', 'Oke'] as $real) {
            $this->assertFalse(ExaminerVoice::isSilenceHallucination($real), $real);
        }
    }

    public function test_whisper_is_shown_mixed_speech_so_english_words_stay_english(): void
    {
        // Without it Whisper wrote "Oke, cukup" for "Oke, fair enough" (it translated the English).
        $prompt = ExaminerVoice::sttPrompt('id', 'Deteksi cacat kain menggunakan YOLOv8');
        $this->assertStringContainsString('which is pakai React', $prompt);
        $this->assertStringContainsString('YOLOv8', $prompt);
        $this->assertLessThan(200, mb_strlen($prompt), 'The local service cuts the prompt at 200 characters.');
        $this->assertStringContainsString('pakai React sih', ExaminerVoice::sttPrompt('en', null));
    }

    private function startExam(string $language): PracticeSession
    {
        $this->post(route('exam.start', 'wawancara'), [
            'topic' => 'Frontend Developer',
            'language' => $language,
            'parts' => [1],
            'consent' => '1',
        ])->assertRedirect();

        return PracticeSession::latest('id')->firstOrFail();
    }
}
