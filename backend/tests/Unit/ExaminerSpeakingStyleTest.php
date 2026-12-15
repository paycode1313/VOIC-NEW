<?php

namespace Tests\Unit;

use App\Services\Exam\ExaminerService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ExaminerSpeakingStyleTest extends TestCase
{
    /**
     * @return array<string, mixed>
     */
    private function turn(string $roleType, string $name, string $language = 'id', ?string $sessionType = null): array
    {
        return [
            'mode' => match ($roleType) {
                'hrd' => 'wawancara',
                'investor' => 'pitching',
                default => 'sidang',
            },
            'role_type' => $roleType,
            'examiner_name' => $name,
            'language' => $language,
            'topic' => null,
            'context_material' => null,
            'session_type' => $sessionType,
            'coach_title' => 'Coach',
            'coach_skills' => 'struktur jawaban',
        ];
    }

    public function test_every_examiner_gets_a_spoken_style_in_exam_and_coach_prompts(): void
    {
        $examiner = app(ExaminerService::class);

        foreach (['hrd' => 'Kak Nadia', 'investor' => 'Pak William', 'dosen_penguji' => 'Prof. Hendra'] as $role => $name) {
            foreach ([null, 'coach'] as $sessionType) {
                foreach (['id', 'en'] as $language) {
                    $prompt = $examiner->systemPrompt($this->turn($role, $name, $language, $sessionType));
                    $this->assertStringContainsString($examiner->speakingStyle($role, $language === 'en'), $prompt, "{$role} {$sessionType} {$language}");
                }
            }
        }
    }

    public function test_styles_keep_each_examiner_in_character(): void
    {
        $examiner = app(ExaminerService::class);

        // Every examiner says "kamu" and avoids stiff written words.
        $this->assertStringContainsString('"Anda"', $examiner->speakingStyle('hrd', false));
        $this->assertStringContainsString('Hindari kata kaku seperti "tersebut"', $examiner->speakingStyle('hrd', false));
        $this->assertStringContainsString('dengan "kamu"', $examiner->speakingStyle('investor', false));
        $this->assertStringContainsString('Hindari kata kaku seperti "Anda"', $examiner->speakingStyle('investor', false));
        $this->assertStringContainsString('dengan "kamu"', $examiner->speakingStyle('dosen_penguji', false));
        $this->assertStringContainsString('Hindari kata kaku seperti "Anda"', $examiner->speakingStyle('dosen_penguji', false));
        $this->assertStringNotContainsString('bahasa formal', $examiner->systemPrompt($this->turn('dosen_penguji', 'Prof. Hendra')));
        // Every examiner is cool but kind, and writes Indonesian loanwords the KBBI way.
        foreach (['hrd', 'investor', 'dosen_penguji'] as $role) {
            $this->assertStringContainsString('Jangan pernah kasar', $examiner->speakingStyle($role, false));
            $this->assertStringContainsString('Never be rude', $examiner->speakingStyle($role, true));
            $this->assertStringContainsString('"praktik" (bukan praktek)', $examiner->speakingStyle($role, false));
        }
        // Everyone mixes Indonesian and English like people in Jakarta; the thesis examiner a little less.
        $this->assertStringContainsString('ala anak Jaksel', $examiner->speakingStyle('hrd', false));
        $this->assertStringContainsString('kayak dosen muda di Jakarta', $examiner->speakingStyle('dosen_penguji', false));
        $this->assertStringContainsString('"sih", "dong"', $examiner->speakingStyle('investor', true));
        // An unknown role talks like the thesis examiner instead of failing.
        $this->assertSame($examiner->speakingStyle('dosen_penguji', false), $examiner->speakingStyle('lainnya', false));
    }

    public function test_chinese_words_from_the_model_are_removed_before_speaking(): void
    {
        $examiner = app(ExaminerService::class);

        $this->assertSame(
            'Oke, fokus ke startup Jaksel itu masuk akal sebagai awal. Model bisnisnya gimana?',
            $examiner->clean('Oke, fokus ke startup Jaksel itu masuk akal sebagai 切入点 awal. Model bisnisnya gimana?'),
        );
        $this->assertSame('Bagus sekali.', $examiner->clean('Bagus sekali 好的.'));
    }

    public function test_dashes_and_semicolons_become_spoken_pauses(): void
    {
        $examiner = app(ExaminerService::class);

        // The voice reads a dash oddly (or not at all); a comma is the pause the model meant.
        $this->assertSame(
            'Jadi kamu bikin prototipe, mantap! Apa yang bikin lebih cepat, dan gimana ngukurnya?',
            $examiner->clean('Jadi kamu bikin prototipe—mantap! Apa yang bikin lebih cepat; dan gimana ngukurnya?'),
        );
        $this->assertSame('Oke, pasar e-commerce, gede juga.', $examiner->clean('Oke – pasar e-commerce - gede juga.'));
        $this->assertSame('Dua kali lipat, itu lompatan besar.', $examiner->clean('Dua kali lipat (itu lompatan besar).'));
        // A dash between numbers is a range, left for the voice to read as "sampai".
        $this->assertSame('Targetnya 12-15 juta, periode 2025-2026.', $examiner->clean('Targetnya 12–15 juta, periode 2025 – 2026.'));
    }

    public function test_instruction_tags_read_aloud_by_the_model_are_removed(): void
    {
        $examiner = app(ExaminerService::class);

        // Seen live (cloud model, English session): the tag name was spoken.
        $this->assertSame(
            "Cool goal, Rina. Now we're in Part 3, Deep Discussion. If a teammate kept missing deadlines, what would you do?",
            $examiner->clean("Cool goal, Rina. ANNOUNCE: Now we're in Part 3, Deep Discussion. If a teammate kept missing deadlines, what would you do?"),
        );
        // An unclosed quote around the planned question goes too.
        $this->assertSame(
            'Nice start, Rina. Now we will move to What weakness are you currently working on?',
            $examiner->clean('Nice start, Rina. ANNOUNCE: Now we will move to “What weakness are you currently working on?'),
        );
        $this->assertSame('Oke. Kenapa kamu pilih metode itu?', $examiner->clean('Oke. FOKUS: Kenapa kamu pilih metode itu?'));
        $this->assertSame('Oke, kebayang. Terus gimana?', $examiner->clean('TANPA PUJIAN Oke, kebayang. Terus gimana?'));
        // Ordinary capitals are not tags.
        $this->assertSame('Pakai metrik AI, NLP: itu jelas.', $examiner->clean('Pakai metrik AI, NLP: itu jelas.'));
    }

    public function test_the_prompt_asks_for_human_reactions_instead_of_echoing_the_answer(): void
    {
        $examiner = app(ExaminerService::class);

        foreach (['id' => 'Jangan pernah mengulang atau merangkum jawaban peserta', 'en' => 'Never restate or summarise what the candidate just said'] as $language => $rule) {
            foreach (['hrd', 'investor', 'dosen_penguji'] as $role) {
                $prompt = $examiner->systemPrompt($this->turn($role, 'VOIC-INTERVIEW', $language));
                $this->assertStringContainsString($rule, $prompt, "{$role} {$language}");
                // The style examples must not teach the old "repeat the number, then praise" pattern.
                $this->assertDoesNotMatchRegularExpression('/tiga ratus pengguna dalam dua bulan, lumayan|Lima puluh responden lewat kuesioner, saya catat|Three hundred in two months is/u', $prompt);
            }
        }
    }

    public function test_after_a_compliment_the_next_turn_is_asked_not_to_praise(): void
    {
        $examiner = app(ExaminerService::class);
        $turn = fn (string $lastExaminerLine, string $language = 'id') => $this->turn('hrd', 'VOIC-INTERVIEW', $language) + [
            'answer' => 'Saya pakai eager loading dan index.',
            'directive' => ExaminerService::DIRECTIVE_NEXT,
            'planned_question' => 'Apa hobimu?',
            'transition' => '',
            'part' => 1,
            'part_title' => 'Perkenalan',
            'skip_link' => true,
            'history' => [
                ['role' => 'assistant', 'content' => $lastExaminerLine],
                ['role' => 'user', 'content' => 'Jawaban sebelumnya.'],
            ],
        ];

        $this->assertStringContainsString('TANPA PUJIAN', $examiner->turnInstruction($turn('300 milidetik, mantap! Terus gimana?')));
        $this->assertStringContainsString('TANPA PUJIAN', $examiner->turnInstruction($turn('Wah, keren banget. Lanjut ya?')));
        $this->assertStringContainsString('TANPA PUJIAN', $examiner->turnInstruction($turn('Wah, backend pake Laravel pasti seru! Terus?')));
        // Words that only contain a compliment do not count.
        $this->assertStringNotContainsString('TANPA PUJIAN', $examiner->turnInstruction($turn('Topiknya soal bagusnya hasil. Kenapa?')));
        $this->assertStringNotContainsString('TANPA PUJIAN', $examiner->turnInstruction($turn('Oke, kebayang. Terus gimana?')));
        $this->assertStringContainsString('NO PRAISE', $examiner->turnInstruction($turn('Doubled? Nice. Which part was yours?', 'en')));

        // The tag is explained once, in the system prompt.
        $this->assertStringContainsString('TANPA PUJIAN', $examiner->systemPrompt($turn('x')));

        // Coaching too: the coach praised every turn in a live session ("Wah, mantap", "Nice").
        $coach = fn (string $line) => ['directive' => ExaminerService::DIRECTIVE_COACH, 'session_type' => 'coach'] + $turn($line);
        $this->assertMatchesRegularExpression('/\[LATIH( \| TIPS)? \| TANPA PUJIAN\]/', $examiner->turnInstruction($coach('Wah, mantap udah pakai contoh.')));
        $this->assertStringContainsString('TANPA PUJIAN = ', $examiner->systemPrompt($coach('x')));
    }

    public function test_a_call_turn_gets_a_tip_only_on_a_piece_of_story_and_a_goodbye_is_noticed(): void
    {
        $examiner = app(ExaminerService::class);
        $coach = fn (string $answer, int $turnNumber = 3) => ['directive' => ExaminerService::DIRECTIVE_COACH, 'session_type' => 'coach', 'answer' => $answer, 'turn' => $turnNumber, 'help' => false, 'history' => []]
            + $this->turn('hrd', 'VOIC-INTERVIEW', 'id');

        // Seen live 2026-12-14: tips on a question back and on a sentence that was already fine to say.
        $this->assertStringContainsString('TIPS', $examiner->turnInstruction($coach('Jadi waktu magang saya bikin dashboard penjualan buat tim marketing.')));
        $this->assertStringNotContainsString('TIPS', $examiner->turnInstruction($coach('Oke kak, ada pertanyaan lain?')));
        $this->assertStringNotContainsString('TIPS', $examiner->turnInstruction($coach('Iya kak, betul.')));
        $this->assertStringNotContainsString('TIPS', $examiner->turnInstruction($coach('Jadi waktu magang saya bikin dashboard penjualan buat tim marketing.', 4)));

        // "Baik pak, terima kasih." was answered with one more question.
        $this->assertStringContainsString('PAMIT', $examiner->turnInstruction($coach('Baik pak, terima kasih.')));
        $this->assertStringNotContainsString('TIPS', $examiner->turnInstruction($coach('Baik pak, terima kasih.')));
        $this->assertStringContainsString('GOODBYE', $examiner->turnInstruction(['language' => 'en'] + $coach('Okay, thank you so much!')));
        $this->assertStringNotContainsString('PAMIT', $examiner->turnInstruction($coach('Makasih kak, terus soal gaji gimana?')));
        $this->assertStringNotContainsString('PAMIT', $examiner->turnInstruction($coach('Terima kasih juga buat tim saya yang dulu bantu bikin dashboard penjualan mingguan itu.')));

        // Not a goodbye: a hello with thanks, or thanks for the sentence the examiner just gave.
        $this->assertStringNotContainsString('PAMIT', $examiner->turnInstruction($coach('Halo kak, makasih udah mau ngobrol.')));
        $this->assertStringNotContainsString('PAMIT', $examiner->turnInstruction(['question' => 'Btw, bisa juga bilang gini: "Aku pegang konten Instagram kantor." Terus?'] + $coach('Oke makasih kak')));
        $this->assertStringContainsString('PAMIT', $examiner->turnInstruction(['question' => 'Oke, terus gimana timnya?'] + $coach('Oke makasih kak')));

        // Hanging up: at once on a clear goodbye, after "lanjut atau udahan?" on a short yes.
        $this->assertTrue(ExaminerService::endsTheCall('Oke kak, udah dulu ya, dadah'));
        $this->assertTrue(ExaminerService::endsTheCall('bye!'));
        $this->assertFalse(ExaminerService::endsTheCall('Baik pak, terima kasih.'));
        $this->assertFalse(ExaminerService::endsTheCall('Saya pamit dari kantor lama karena pindah kota, terus cari kerja di Bandung.'));
        $this->assertTrue(ExaminerService::confirmsEnd('Udahan aja kak'));
        $this->assertTrue(ExaminerService::confirmsEnd('Cukup, makasih ya'));
        $this->assertFalse(ExaminerService::confirmsEnd('Lanjut dong'));
        $this->assertFalse(ExaminerService::confirmsEnd('Udah sih, tapi saya mau tanya soal timnya?'));
    }

    public function test_whole_english_sentences_are_told_apart_from_jaksel_mixing(): void
    {
        $this->assertSame(1, ExaminerService::englishSentenceCount('Tiga video seminggu, keren. How did you manage to keep the content fresh and avoid burnout?'));
        $this->assertSame(1, ExaminerService::englishSentenceCount('Santai dulu. Contohnya: "I focused on conversion rate and traffic so the team could act." Coba versimu?'));
        $this->assertSame(0, ExaminerService::englishSentenceCount('Oke, fair enough. Tapi honestly, impact-nya ke user kelihatan nggak sih?'));
        $this->assertSame(0, ExaminerService::englishSentenceCount('How did you decide metric apa yang paling penting buat tim marketing?'));
        $this->assertSame(0, ExaminerService::englishSentenceCount('Sure, Raka! Make sense.'));
    }

    public function test_a_hello_gets_no_tip(): void
    {
        $this->assertFalse(ExaminerService::worthATip('Halo kak, saya Raka, fresh graduate statistika dari Unpad.'));
        $this->assertFalse(ExaminerService::worthATip('Selamat pagi pak, saya Fajar, mau presentasi skripsi soal deteksi hoaks.'));
        $this->assertTrue(ExaminerService::worthATip('Aku dulu pegang akun TikTok UKM kampus, tiap minggu bikin tiga video.'));
    }

    public function test_a_ready_sentence_on_a_plain_chat_turn_is_dropped(): void
    {
        $examiner = app(ExaminerService::class);
        $chat = fn (int $turnNumber, bool $help = false) => ['directive' => ExaminerService::DIRECTIVE_COACH, 'session_type' => 'coach', 'language' => 'id', 'turn' => $turnNumber, 'help' => $help, 'history' => [],
            'answer' => 'Aku dulu pegang akun TikTok UKM kampus, tiap minggu bikin tiga video.'];
        // Seen live 2026-12-14 from a fallback model, on turn 2 (no tip that turn).
        $unasked = "Tadi kamu bisa bilang, 'Saya mengelola akun TikTok UKM kampus dengan membuat tiga video setiap minggu.' Kalau ada target KPI, metrik apa yang paling penting buat kamu?";
        $this->assertSame('Kalau ada target KPI, metrik apa yang paling penting buat kamu?', $examiner->resolveModelReply($unasked, $chat(2))['text']);
        // On a tip turn or when they asked for help, it is the point of the turn.
        $this->assertStringContainsString('Saya mengelola akun TikTok', $examiner->resolveModelReply($unasked, $chat(3))['text']);
        $this->assertStringContainsString('Saya mengelola akun TikTok', $examiner->resolveModelReply($unasked, $chat(2, true))['text']);
    }

    public function test_saying_you_are_nervous_counts_like_looking_tense(): void
    {
        $examiner = app(ExaminerService::class);
        $coach = fn (string $answer, string $language = 'id') => ['directive' => ExaminerService::DIRECTIVE_COACH, 'session_type' => 'coach', 'answer' => $answer, 'turn' => 3, 'help' => false, 'history' => [], 'language' => $language]
            + $this->turn('hrd', 'VOIC-INTERVIEW', $language);

        // Seen live 2026-12-14: answered with one more question.
        $this->assertStringContainsString('TEGANG', $examiner->turnInstruction($coach('Sebenarnya saya gugup banget kak ngomong gini')));
        $this->assertStringContainsString('TENSE', $examiner->turnInstruction($coach("Sorry, I'm really nervous right now", 'en')));
        $this->assertStringNotContainsString('TIPS', $examiner->turnInstruction($coach('Jujur aku agak deg-degan nih kak soalnya ini pertama kali aku cerita soal magangku ke orang lain')));
        // A story with the word in it is not about them now.
        $this->assertStringNotContainsString('TEGANG', $examiner->turnInstruction($coach('Waktu itu server down pas jam sibuk, tim langsung panik, terus aku yang cek log dan ketemu masalahnya di cache.')));
    }

    public function test_an_unasked_tip_left_unclosed_or_put_first_is_dropped(): void
    {
        $examiner = app(ExaminerService::class);
        $chat = ['directive' => ExaminerService::DIRECTIVE_COACH, 'session_type' => 'coach', 'language' => 'id', 'turn' => 2, 'help' => false, 'history' => [], 'answer' => 'Saya pernah jualan kaos online pas kuliah, lumayan laku.'];

        // Seen live 2026-12-14 (fallback model): the quote never closed.
        $this->assertSame(
            'Eh, Bayu, kalau lagi presentasi, biasanya kamu suka pakai visual apa?',
            $examiner->resolveModelReply('Tadi kamu bisa bilang, ‘Saya mengelola penjualan kaos online dengan meningkatkan engagement di media sosial, yang. Eh, Bayu, kalau lagi presentasi, biasanya kamu suka pakai visual apa?', $chat)['text'],
        );
        $this->assertSame(
            'What was the biggest challenge you faced while building that API?',
            $examiner->resolveModelReply('"Took care of the API endpoints and made sure they followed REST conventions." What was the biggest challenge you faced while building that API?', ['language' => 'en'] + $chat)['text'],
        );
        // A reaction that quotes a word of theirs stays.
        $this->assertSame('Kamu bilang "lumayan laku", lakunya berapa?', $examiner->resolveModelReply('Kamu bilang "lumayan laku", lakunya berapa?', $chat)['text']);
    }

    public function test_a_reaction_and_the_scripted_line_do_not_say_the_same_opener_twice(): void
    {
        $examiner = app(ExaminerService::class);
        $turn = ['directive' => ExaminerService::DIRECTIVE_REACT, 'language' => 'id', 'scripted' => 'Oke, sekarang kita masuk Bagian 2, Cerita Pengalaman.'];

        $this->assertSame(
            'Oke, aku dengar. Sekarang kita masuk Bagian 2, Cerita Pengalaman.',
            $examiner->resolveModelReply('Oke, aku dengar.', $turn)['text'],
        );
        // Seen live: the model announced the part itself, then the scripted line announced it again.
        $next = ['directive' => ExaminerService::DIRECTIVE_NEXT, 'language' => 'id', 'transition' => 'Bagian 3, Tanya Jawab Penguji',
            'scripted' => 'Sekarang kita lanjut ke Bagian 3, Tanya Jawab Penguji, di sini kita bahas lebih dalam. Kenapa kamu pilih metode itu?'];
        $this->assertSame(
            'Oke, pengurangan 40 persen waktu, angka yang menarik. Sekarang kita lanjut ke Bagian 3, Tanya Jawab Penguji, di sini kita bahas lebih dalam. Kenapa kamu pilih metode itu?',
            $examiner->resolveModelReply('Oke, pengurangan 40 persen waktu, angka yang menarik. Kita masuk Bagian 3, Tanya Jawab Penguji.', $next)['text'],
        );

        // A different opener is kept.
        $this->assertSame(
            'Timeboxing, masuk akal. Oke, sekarang kita masuk Bagian 2, Cerita Pengalaman.',
            $examiner->resolveModelReply('Timeboxing, masuk akal.', $turn)['text'],
        );
    }

    public function test_the_examiner_does_not_answer_its_own_next_question(): void
    {
        $examiner = app(ExaminerService::class);
        $planned = 'Kalau ada temen setim yang bagiannya telat terus, kamu bakal ngapain?';
        $next = ['directive' => ExaminerService::DIRECTIVE_NEXT, 'language' => 'id', 'transition' => 'Bagian 3, Diskusi Mendalam',
            'planned_question' => $planned, 'scripted' => 'Sekarang kita lanjut ke Bagian 3, Diskusi Mendalam. '.$planned];

        // Seen live (gpt-oss): the examiner answered the question itself, then asked about something else.
        $this->assertSame(
            'Oke, target lima tahunmu jelas. Sekarang kita lanjut ke Bagian 3, Diskusi Mendalam. '.$planned,
            $examiner->resolveModelReply('Oke, target lima tahunmu jelas. Kalau temen setim telat, biasanya aku cek dulu apa hambatannya, terus bantu atur prioritas. Sekarang masuk Bagian 3, Diskusi Mendalam. Gimana cara kamu cari jalan tengah itu?', $next)['text'],
        );
        // An ordinary reaction in the first person stays the model's own turn.
        $this->assertSame(
            'Oke, aku catat soal mentoring. Sekarang kita lanjut ke Bagian 3, Diskusi Mendalam. Kalau ada temen setim yang sering telat, kamu bakal gimana?',
            $examiner->resolveModelReply('Oke, aku catat soal mentoring. Sekarang kita lanjut ke Bagian 3, Diskusi Mendalam. Kalau ada temen setim yang sering telat, kamu bakal gimana?', $next)['text'],
        );
    }

    public function test_a_longer_echo_before_the_real_question_does_not_end_the_turn(): void
    {
        $examiner = app(ExaminerService::class);
        $method = new \ReflectionMethod($examiner, 'upToFirstQuestion');

        // Seen live: the turn ended on "Wah, API pelacakan pakai Laravel?" and the real question was cut.
        $this->assertSame(
            'Wah, API pelacakan pakai Laravel? Keren. Bulan pertama mau belajar apa dulu?',
            $method->invoke($examiner, 'Wah, API pelacakan pakai Laravel? Keren. Bulan pertama mau belajar apa dulu? Aku penasaran.'),
        );
        // A short yes/no question with nothing after it is the question.
        $this->assertSame('Kamu yang pimpin timnya?', $method->invoke($examiner, 'Kamu yang pimpin timnya?'));
    }

    public function test_the_cloud_prompt_explains_only_the_tags_of_this_turn(): void
    {
        $examiner = app(ExaminerService::class);
        $turn = $this->turn('hrd', 'VOIC Interview') + [
            'answer' => 'Saya magang enam bulan sebagai backend developer.', 'directive' => ExaminerService::DIRECTIVE_NEXT,
            'planned_question' => 'Apa kelebihanmu?', 'transition' => '', 'part' => 1, 'part_title' => 'Perkenalan', 'skip_link' => true,
            'history' => [], 'question' => 'Boleh kenalan dulu?', 'scripted' => 'Apa kelebihanmu?', 'candidate' => ['name' => 'Rina', 'campus' => null, 'status' => null],
            'session_id' => 1, 'turn' => 1, 'visual' => null,
        ];

        $cloud = $examiner->buildMessages(['cloud' => true] + $turn)[0]['content'];
        $this->assertStringContainsString('[LANJUT: "topik"]', $cloud);
        $this->assertStringNotContainsString('[GALI]', $cloud);
        $this->assertStringNotContainsString('TEGANG', $cloud);
        // The model on this laptop keeps the same system prompt on every turn (its prompt cache).
        $local = $examiner->buildMessages($turn)[0]['content'];
        $this->assertStringContainsString('[GALI]', $local);
        $this->assertStringContainsString('TEGANG', $local);
        $this->assertLessThan(mb_strlen($local) - 800, mb_strlen($cloud));
    }

    public function test_the_local_model_gets_a_compact_prompt_and_the_cloud_the_full_one(): void
    {
        Cache::flush();
        config(['services.groq.key' => 'test-key', 'exam.speed_mode' => 'online', 'exam.local_prompt' => 'compact']);
        $systems = [];
        Http::fake(function ($request) use (&$systems) {
            if (str_contains($request->url(), 'api.groq.com') || str_contains($request->url(), '/exam/respond')) {
                $systems[str_contains($request->url(), 'api.groq.com') ? 'cloud' : 'local'] = (string) ($request->data()['messages'][0]['content'] ?? '');
            }

            // The cloud is out of quota, so the local model answers too.
            return str_contains($request->url(), 'api.groq.com')
                ? Http::response(['error' => ['message' => 'quota']], 503)
                : Http::response(['reply' => 'Magang enam bulan, pengalaman langsung. Sekarang lagi belajar skill apa?', 'passed_quality' => true, 'model' => 'voic-coach']);
        });

        $turn = $this->turn('hrd', 'VOIC-INTERVIEW') + [
            'answer' => 'Saya magang enam bulan sebagai backend developer.', 'directive' => ExaminerService::DIRECTIVE_FOLLOW_UP,
            'planned_question' => null, 'transition' => '', 'part' => 1, 'part_title' => 'Perkenalan', 'skip_focus' => true,
            'history' => [], 'question' => 'Boleh kenalan dulu?', 'scripted' => '', 'candidate' => ['name' => 'Rina', 'campus' => null, 'status' => null],
            'session_id' => 1, 'turn' => 1, 'visual' => null,
        ];
        app(ExaminerService::class)->respond($turn);

        // Full prompt (playbook with style examples) for the cloud, about a sixth of it for the laptop's model.
        $this->assertStringContainsString('Contoh gaya', $systems['cloud']);
        $this->assertStringNotContainsString('Contoh gaya', $systems['local']);
        $this->assertStringContainsString('[GALI]', $systems['local']);
        $this->assertLessThan(mb_strlen($systems['cloud']) / 3, mb_strlen($systems['local']));

        // "full" gives the local model the cloud's prompt again.
        config(['exam.local_prompt' => 'full']);
        app(ExaminerService::class)->respond($turn);
        $this->assertStringContainsString('Contoh gaya', $systems['local']);
    }

    public function test_brand_names_are_spoken_as_words(): void
    {
        $this->assertSame('VOIC Interview', ExaminerService::spokenName('VOIC-INTERVIEW'));
        $this->assertSame('VOIC Sidang', ExaminerService::spokenName('VOIC-SIDANG'));
        $this->assertSame('VOIC Bisnis', ExaminerService::spokenName('VOIC-BISNIS'));
        // Ordinary names stay as they are.
        $this->assertSame('Kak Nadia', ExaminerService::spokenName('Kak Nadia'));
        $this->assertSame('Prof. Hendra', ExaminerService::spokenName('Prof. Hendra'));

        // The examiner speaks as the person in its role, never as the app.
        $prompt = app(ExaminerService::class)->systemPrompt($this->turn('investor', 'VOIC-BISNIS'));
        $this->assertStringStartsWith('Kamu adalah investor muda', $prompt);
        $this->assertStringNotContainsString('VOIC Bisnis', $prompt);
        $this->assertStringContainsString('jangan pernah menyebut dirimu VOIC, AI', $prompt);
    }

    public function test_in_a_call_the_examiner_stops_after_its_question_instead_of_answering_it(): void
    {
        $examiner = app(ExaminerService::class);
        $turn = ['directive' => ExaminerService::DIRECTIVE_COACH, 'session_type' => 'coach', 'language' => 'id'];

        // Seen live (2026-12-10): the cloud model asked, then answered its own question, so the caller could not tell
        // whose turn it was.
        $this->assertSame(
            'Oke, berarti masih ada ruang buat scaling. Gimana kamu rencanain supaya warung lain bisa adopt tutorial kamu?',
            $examiner->resolveModelReply('Oke, berarti masih ada ruang buat scaling. Gimana kamu rencanain supaya warung lain bisa adopt tutorial kamu? honestly, maybe dengan reminder atau konten tambahan.', $turn)['text'],
        );
        // A ready-to-say line after the question is the help itself and stays.
        $tip = 'Gimana kamu jelasinnya ke mereka? Btw, bisa juga bilang gini: "Aku bikin video tutorial tiga menit."';
        $this->assertSame($tip, $examiner->resolveModelReply($tip, $turn)['text']);
        // Without a question nothing changes.
        $this->assertSame('Oke, make sense. Coba ceritain lagi ya.', $examiner->resolveModelReply('Oke, make sense. Coba ceritain lagi ya.', $turn)['text']);
    }

    public function test_a_tip_quoted_as_a_whole_quotes_only_the_sentence_to_say(): void
    {
        $examiner = app(ExaminerService::class);
        $turn = ['directive' => ExaminerService::DIRECTIVE_COACH, 'session_type' => 'coach', 'language' => 'id'];

        // Seen live (2026-12-10, booth rehearsal): the model copied the prompt's example and quoted the whole tip.
        $this->assertSame(
            'Nice, itu contoh yang kuat. Btw, bisa juga bilang gini: "I built a weekly sales dashboard for the marketing team." Terus, tim marketingnya pakai tiap minggu?',
            $examiner->resolveModelReply('Nice, itu contoh yang kuat. "btw, bisa juga bilang gini: I built a weekly sales dashboard for the marketing team." Terus, tim marketingnya pakai tiap minggu?', $turn)['text'],
        );
        // Already right: unchanged.
        $tip = 'Oke. Btw, bisa juga bilang gini: "Aku bikin video tutorial tiga menit." Kamu bikinnya sendiri?';
        $this->assertSame($tip, $examiner->resolveModelReply($tip, $turn)['text']);
        // Advice in quotes (also opened with the prompt's placeholder dots) is said without quotes.
        $this->assertSame('Coba highlight dulu impact-nya. Terus, metriknya apa?', $examiner->resolveModelReply('"..coba highlight dulu impact-nya." Terus, metriknya apa?', $turn)['text']);
        $this->assertSame(
            'Kalau mau ceritain temuan pola, kamu bisa mulai dengan ‘Saya menemukan pola X’. Nah, pakai tools apa?',
            $examiner->resolveModelReply('"Kalau mau ceritain temuan pola, kamu bisa mulai dengan ‘Saya menemukan pola X’." Nah, pakai tools apa?', $turn)['text'],
        );
        // Seen live (2026-12-14): the sentence to say in single quotes after a colon gets double quotes.
        $this->assertSame(
            'Kalau mau ceritain proyek itu, bisa bilang gini: "Aku bikin dashboard penjualan di Looker Studio." Terus tantangannya apa?',
            $examiner->resolveModelReply("Kalau mau ceritain proyek itu, bisa bilang gini: 'Aku bikin dashboard penjualan di Looker Studio.' Terus tantangannya apa?", $turn)['text'],
        );
        $this->assertSame('Btw, bisa juga bilang gini: "Tiga warung di Malang udah pakai." Nah, gimana?', $examiner->resolveModelReply('btw, bisa juga bilang gini: "Tiga warung di Malang udah pakai." Nah, gimana?', $turn)['text']);
        // Seen live (2026-12-14): the lead-in quoted too, the sentence in single quotes inside.
        $this->assertSame(
            'Tadi kamu bisa bilang: "Saya bikin dashboard penjualan pakai Looker Studio buat tim marketing." Eh, metriknya apa?',
            $examiner->resolveModelReply("\"Tadi kamu bisa bilang: 'Saya bikin dashboard penjualan pakai Looker Studio buat tim marketing.'\" Eh, metriknya apa?", $turn)['text'],
        );
        // Seen live (2026-12-14): a quoted remark to the caller is not a sentence for them to say.
        $this->assertSame(
            'IndoBERT memang lebih cocok buat bahasa Indonesia, jadi kamu udah lihat bedanya. Nah, preprocessing-nya gimana?',
            $examiner->resolveModelReply('"IndoBERT memang lebih cocok buat bahasa Indonesia, jadi kamu udah lihat bedanya." Nah, preprocessing-nya gimana?', $turn)['text'],
        );
        // Seen live (2026-12-14): the "tip" was the caller's own sentence word for word; it goes with its lead-in.
        $echo = ['answer' => 'Kontennya kebanyakan behind the scene kegiatan UKM sama tips kuliah gitu sih kak, terus yang paling rame tips kuliah.'] + $turn;
        $this->assertSame(
            'Wah, itu udah pas buat mahasiswa. Kamu ngukur performanya pakai apa?',
            $examiner->resolveModelReply('"Kontennya kebanyakan behind the scene kegiatan UKM sama tips kuliah gitu sih, terus yang paling rame tips kuliah." Wah, itu udah pas buat mahasiswa. Kamu ngukur performanya pakai apa?', $echo)['text'],
        );
        $this->assertSame(
            'Oke. Kamu ngukur performanya pakai apa?',
            $examiner->resolveModelReply('Oke. Btw, bisa juga bilang gini: "Kontennya kebanyakan behind the scene kegiatan UKM sama tips kuliah, yang paling rame tips kuliah." Kamu ngukur performanya pakai apa?', $echo)['text'],
        );
        // A real rewording stays.
        $tip = 'Oke. Btw, bisa juga bilang gini: "Yang paling rame justru konten tips kuliah." Kamu ngukur performanya pakai apa?';
        $this->assertSame($tip, $examiner->resolveModelReply($tip, $echo)['text']);
        // The greeting was said when the call started: a reply does not greet again.
        $this->assertSame('Wah, fresh graduate statistik, keren. Skill apa yang paling kamu suka?', $examiner->resolveModelReply('Hai Tes! Wah, fresh graduate statistik, keren. Skill apa yang paling kamu suka?', $turn)['text']);
        $this->assertSame('Iya, aku masih di sini kok. Lanjut ceritanya?', $examiner->resolveModelReply('Halo, iya, aku masih di sini kok. Lanjut ceritanya?', $turn)['text']);
        $this->assertSame('Halo, oke?', $examiner->resolveModelReply('Halo, oke?', $turn)['text']);
        // A number in the sentence to say that the caller never said becomes "sekian"; one they said stays.
        $said = $turn + ['answer' => 'Gimana ya cara jelasin impact-nya?', 'help' => true, 'history' => [['role' => 'user', 'content' => 'Kita udah coba di tiga warung, tim sales cek tiap pagi.']]];
        $this->assertSame(
            '"Tim sales cek dashboard tiap pagi, dari sekian warung yang udah coba." Coba ucapin pakai kata-katamu, ya?',
            $examiner->resolveModelReply('"Tim sales cek dashboard tiap pagi, dari 12 warung yang udah coba." Coba ucapin pakai kata-katamu, ya?', $said)['text'],
        );
        // A closing result they never mentioned (revenue, here) is cut off at its connector, number and all.
        $this->assertSame(
            '"Dashboard itu bikin tim sales ambil keputusan cepat." Coba ucapin pakai kata-katamu, ya?',
            $examiner->resolveModelReply('"Dashboard itu bikin tim sales ambil keputusan cepat, dan omzet naik sekitar 5% dalam sebulan." Coba ucapin pakai kata-katamu, ya?', $said)['text'],
        );
        $this->assertSame(
            'Btw, bisa juga bilang gini: "Laporan bulanan jadi lebih cepat dibaca tim sales." Terus?',
            $examiner->resolveModelReply('Btw, bisa juga bilang gini: "Laporan bulanan jadi lebih cepat dibaca tim sales, sehingga penjualan meningkat." Terus?', $said)['text'],
        );
        // A result they did say stays; so does one too short to trim.
        $sold = $turn + ['answer' => 'Penjualannya naik pas bulan puasa.', 'help' => true, 'history' => []];
        $this->assertSame(
            'Btw, bisa juga bilang gini: "Kami promo lewat WhatsApp, jadi penjualannya naik pas bulan puasa." Terus?',
            $examiner->resolveModelReply('Btw, bisa juga bilang gini: "Kami promo lewat WhatsApp, jadi penjualannya naik pas bulan puasa." Terus?', $sold)['text'],
        );
        $this->assertSame('Btw, bisa juga bilang gini: "Omzet kami naik." Terus?', $examiner->resolveModelReply('Btw, bisa juga bilang gini: "Omzet kami naik." Terus?', $said)['text']);
        $this->assertSame(
            'Nice. You could say "I built a dashboard the sales team checks every morning." What else?',
            $examiner->resolveModelReply('Nice. You could say "I built a dashboard the sales team checks every morning, so revenue grew." What else?', ['language' => 'en'] + $said)['text'],
        );
        $this->assertSame('Btw, bisa juga bilang gini: "Udah dipakai di 3 warung." Terus?', $examiner->resolveModelReply('Btw, bisa juga bilang gini: "Udah dipakai di 3 warung." Terus?', $said)['text']);
        // The examiner's own talk outside quotes is not touched.
        $this->assertSame('Kalau user bilang "oke" terus 5 temannya ikut "daftar", itu bagus. Gimana?', $examiner->resolveModelReply('Kalau user bilang "oke" terus 5 temannya ikut "daftar", itu bagus. Gimana?', $said)['text']);
        $this->assertSame('Biasanya 80 persen startup gagal di tahun pertama. Kamu siap?', $examiner->resolveModelReply('Biasanya 80 persen startup gagal di tahun pertama. Kamu siap?', $said)['text']);
        $this->assertSame('Nice. You could say "We have a certain number of active users in Malang." What do they like?', $examiner->resolveModelReply('Nice. You could say "We have 12 active users in Malang." What do they like?', ['language' => 'en'] + $said)['text']);
        // The gaps in a pattern sentence are one ellipsis each.
        $this->assertSame('Santai. Coba begini: "Di dashboard itu aku nampilin…, biar tim marketing bisa…".', $examiner->resolveModelReply('Santai. Coba begini: "Di dashboard itu aku nampilin.., biar tim marketing bisa..".', ['help' => true, 'answer' => 'bingung jelasinnya', 'turn' => 1, 'history' => []] + $turn)['text']);
        // Signs the voice would skip are said as words.
        $this->assertSame('Intinya biaya bahan plus operasional per porsi. Berapa?', $examiner->resolveModelReply('Intinya biaya bahan + operasional per porsi. Berapa?', $turn)['text']);
        // An apostrophe in English is not a quote.
        $english = "Nice. You could say: I'm the one who built the dashboard, and it's still used. What was hard?";
        $this->assertSame($english, $examiner->resolveModelReply($english, $turn)['text']);
    }

    public function test_a_sentence_ending_in_a_closing_quote_is_voiced_on_its_own(): void
    {
        // Voiced as one piece, a quoted tip plus the question took 10 s before the caller heard anything.
        $this->assertSame(
            ['Oke, nice.', 'Btw, bisa juga bilang gini: "Aku bikin dashboard mingguan."', 'Terus, metriknya apa?'],
            ExaminerService::splitSentences('Oke, nice. Btw, bisa juga bilang gini: "Aku bikin dashboard mingguan." Terus, metriknya apa?'),
        );
        $this->assertSame(['"Kalau kamu cerita, mulai dari konteks.”', 'Oke?'], ExaminerService::splitSentences('"Kalau kamu cerita, mulai dari konteks.” Oke?'));
    }
}
