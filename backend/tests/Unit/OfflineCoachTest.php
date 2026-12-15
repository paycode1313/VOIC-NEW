<?php

namespace Tests\Unit;

use App\Services\Exam\ExaminerService;
use Tests\TestCase;

/**
 * The coach without any AI (no internet, no local model): seen live, it asked people to "say your answer again"
 * before they had answered, gave the generic "unsure" tip to a salary question, repeated tips and told a
 * "thank you" that the answer was too short.
 */
class OfflineCoachTest extends TestCase
{
    /**
     * @param  list<array{role: string, content: string}>  $history
     */
    private function coach(string $answer, array $history = [], int $turn = 1, string $role = 'hrd', string $question = 'Mau latihan apa?', bool $help = false): string
    {
        return app(ExaminerService::class)->offlineCoach([
            'language' => 'id', 'role_type' => $role, 'mode' => ['hrd' => 'wawancara', 'investor' => 'pitching'][$role] ?? 'sidang',
            'topic' => 'Software Engineer', 'directive' => ExaminerService::DIRECTIVE_COACH, 'question' => $question, 'answer' => $answer,
            'history' => $history, 'turn' => $turn, 'help' => $help,
        ]);
    }

    public function test_asking_to_repeat_gets_the_same_question(): void
    {
        $this->assertSame('Baik, saya ulangi: Lalu hasilnya bagaimana?',
            $this->coach('Maaf pak, bisa diulang pertanyaannya?', turn: 4, role: 'dosen_penguji', question: 'Hmm, menarik. Lalu hasilnya bagaimana?'));
        $this->assertSame('Boleh dong. Tadi aku nanya: Coba deh ulang jawabanmu pakai cara itu, aku dengerin.',
            $this->coach('Maaf kak nggak kedengeran', turn: 4, question: 'Coba deh ulang jawabanmu pakai cara itu, aku dengerin.'));
        $this->assertSame('Boleh dong. Tadi aku nanya: Kamu sekarang lagi sibuk apa aja?',
            $this->coach('Bisa diulang kak?', turn: 5, question: 'Wajar banget kok, santai aja. Pelan-pelan ya: Kamu sekarang lagi sibuk apa aja?'));
    }

    public function test_a_question_back_is_parked_in_role_without_made_up_facts(): void
    {
        $reply = $this->coach('Kak, kantornya WFO atau hybrid ya?', turn: 2);
        $this->assertStringStartsWith('Good question!', $reply);
        $this->assertStringNotContainsString('Triknya', $reply);
        $this->assertDoesNotMatchRegularExpression('/(?<![\p{L}])(WFO|hybrid)(?![\p{L}])/iu', $reply);
        $this->assertStringEndsWith('?', $reply);
    }

    public function test_nervous_gets_calm_and_an_easy_question_not_a_tip(): void
    {
        $reply = $this->coach('Saya gugup banget nih kak.', turn: 3);
        $this->assertStringStartsWith('Wajar banget kok', $reply);
        $this->assertStringEndsWith('?', $reply);
        $this->assertStringNotContainsString('"', $reply);
    }

    public function test_help_starts_from_the_callers_own_words(): void
    {
        $reply = $this->coach('Hmm, bingung jelasinnya kak.', [
            ['role' => 'assistant', 'content' => 'Halo! Kamu lagi ngincer posisi apa?'],
            ['role' => 'user', 'content' => 'Eh, waktu magang saya bikin dashboard penjualan pakai Laravel buat tim sales.'],
        ], turn: 2, help: true);
        $this->assertStringContainsString('"Jadi, waktu magang saya bikin dashboard penjualan', $reply);
        $this->assertStringNotContainsString('Boleh saya pikirkan', $reply);

        $blank = $this->coach('Bingung kak.', turn: 1, role: 'investor', help: true);
        $this->assertStringContainsString('Masalah yang kami selesaikan', $blank);
    }

    public function test_each_partner_keeps_their_own_voice_between_tips(): void
    {
        $story = 'Saya pakai collaborative filtering karena datanya dari riwayat pinjam mahasiswa.';
        $dosen = $this->coach($story, turn: 2, role: 'dosen_penguji');
        $this->assertDoesNotMatchRegularExpression('/(?<![\p{L}])(wah|seru|nice|wow|I get it)(?![\p{L}])/iu', $dosen);
        $this->assertStringEndsWith('?', $dosen);

        // A hello is not asked how the story ended.
        $hello = $this->coach('Halo kak, saya Rina, fresh graduate informatika dari Unpad.', turn: 1);
        $this->assertStringStartsWith('Halo juga!', $hello);
        $this->assertStringNotContainsString('hasil', mb_strtolower($hello));

        $en = app(ExaminerService::class)->offlineCoach([
            'language' => 'en', 'role_type' => 'investor', 'mode' => 'pitching', 'topic' => 'Data', 'directive' => ExaminerService::DIRECTIVE_COACH,
            'question' => 'Hey! Tell me about yourself?', 'answer' => 'Hi, I am Rina, a fresh graduate in computer science.', 'history' => [], 'turn' => 1,
        ]);
        $this->assertStringStartsWith('Hey, nice to meet you.', $en);

        // A hello with an answer in it is an answer.
        $answer = $this->coach('Halo kak, aku lagi ngincer posisi data analyst soalnya suka ngulik data.', turn: 1);
        $this->assertStringNotContainsString('Nice to meet you', $answer);
    }

    public function test_the_goodbye_thanks_in_each_partners_voice(): void
    {
        $close = fn (string $role) => app(ExaminerService::class)->offlineCoach([
            'language' => 'id', 'role_type' => $role, 'mode' => $role === 'hrd' ? 'wawancara' : 'sidang', 'topic' => 'Data',
            'directive' => ExaminerService::DIRECTIVE_COACH_CLOSE, 'question' => 'Mau udahan?', 'answer' => 'Udahan dulu ya, dadah.',
            'history' => [['role' => 'user', 'content' => 'Waktu magang saya bikin dashboard, laporan seminggu jadi sehari.']], 'turn' => 6,
        ]);
        $this->assertStringContainsString('makasih udah ngobrol', $close('hrd'));
        $this->assertStringContainsString('Terima kasih sudah bercerita', $dosen = $close('dosen_penguji'));
        $this->assertDoesNotMatchRegularExpression('/(?<![\p{L}])(udah|jago|next time)(?![\p{L}])/iu', $dosen);
        // "seminggu jadi sehari" is a result with a number in it: no "say it with a number" for next time.
        $this->assertStringNotContainsString('angka', $dosen);
    }

    public function test_asking_to_practise_a_topic_gets_that_topic(): void
    {
        $reply = $this->coach('Saya mau latihan jawab pertanyaan kelemahan, soalnya saya suka bingung jawabnya.');
        $this->assertStringContainsString('kelemahan', $reply);
        $this->assertStringNotContainsString('ucapkan ulang', $reply);
        $this->assertStringEndsWith('?', $reply);

        $salary = $this->coach('Hmm kalau ditanya gaji saya bingung harus jawab berapa.', turn: 4);
        $this->assertStringContainsString('rentang', $salary);
        $this->assertStringNotContainsString('Boleh saya pikirkan sebentar', $salary);
    }

    public function test_thanks_gets_a_warm_reply_not_a_critique(): void
    {
        $reply = $this->coach('Oke makasih kak, membantu banget.', turn: 5);
        $this->assertStringStartsWith('Sama-sama', $reply);
        $this->assertStringNotContainsString('masih singkat', $reply);
    }

    public function test_a_tip_already_given_is_not_repeated(): void
    {
        $first = $this->coach('Saya nggak tahu sih.', turn: 1);
        $this->assertStringContainsString('Boleh saya pikirkan sebentar', $first);

        $second = $this->coach('Saya nggak tahu juga sih.', [
            ['role' => 'assistant', 'content' => $first],
            ['role' => 'user', 'content' => 'Saya nggak tahu sih.'],
        ], turn: 2);
        $this->assertStringNotContainsString('Boleh saya pikirkan sebentar', $second);
    }
}
