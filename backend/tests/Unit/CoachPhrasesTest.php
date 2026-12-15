<?php

namespace Tests\Unit;

use App\Services\Exam\ExaminerService;
use App\Services\Exam\ExamReportService;
use Tests\TestCase;

class CoachPhrasesTest extends TestCase
{
    /**
     * @param  list<string>  $lines
     * @return list<string>
     */
    private function phrases(array $lines): array
    {
        $method = new \ReflectionMethod(ExamReportService::class, 'taughtPhrases');

        return $method->invoke(app(ExamReportService::class), $lines);
    }

    public function test_only_whole_quoted_example_sentences_are_collected(): void
    {
        // A real coaching line: two quotes, the text between them used to be "collected" too.
        $line = 'Hindari kata “saya terlalu perfeksionis” tanpa contoh, pakai struktur: “Saya dulu sering kesulitan mengatur prioritas, jadi saya mulai pakai teknik Pomodoro.” Coba ulangi jawabannya pakai pola itu, ya?';

        $this->assertSame(['Saya dulu sering kesulitan mengatur prioritas, jadi saya mulai pakai teknik Pomodoro.'], $this->phrases([$line]));
    }

    public function test_a_tip_the_model_put_in_quotes_as_a_whole_gives_only_the_sentence_inside(): void
    {
        // Seen live (2026-12-10): the cloud model quoted its whole tip, the reusable sentence in single quotes inside.
        $line = "\"Btw, bisa juga bilang gini: 'Saya biasanya pakai teknik data profiling dulu di Python buat identifikasi missing values'.\" Oh, terus biasanya kamu validasi datanya gimana?";

        $this->assertSame(['Saya biasanya pakai teknik data profiling dulu di Python buat identifikasi missing values'], $this->phrases([$line]));
    }

    public function test_a_whole_tip_without_inner_quotes_gives_the_sentence_after_the_colon_and_advice_is_left_out(): void
    {
        // Seen in the booth rehearsal (2026-12-10).
        $tip = '"btw, bisa juga bilang gini: I discovered an odd sales dip on the 15th of each month." Terus, kamu cek datanya gimana?';
        $advice = '"Kalau kamu mau cerita pola aneh, coba mulai dengan konteks singkat, terus jelasin temuan." Oke, terus rekomendasinya apa?';
        $dots = '"..coba highlight dulu impact konkret dari dashboard kamu, kayak peningkatan penjualan." Jadi, metriknya apa?';

        $this->assertSame(['I discovered an odd sales dip on the 15th of each month.'], $this->phrases([$tip, $advice, $dots]));
    }

    public function test_straight_quotes_pair_up_too(): void
    {
        $line = 'Coba bilang "Saya terbuka negosiasi berdasarkan tanggung jawab dan pasar." lalu "Boleh saya tahu kisaran dari perusahaan?"';

        $this->assertSame([
            'Saya terbuka negosiasi berdasarkan tanggung jawab dan pasar.',
            'Boleh saya tahu kisaran dari perusahaan?',
        ], $this->phrases([$line]));
    }

    public function test_a_closing_straight_quote_does_not_open_a_phrase(): void
    {
        // Seen live: the closing quote of "perfeksionis" opened a "phrase" that was the coach's own advice.
        $line = 'Eh, bentar, "perfeksionis" itu jawaban klasik yang sering bikin recruiter malas denger. Ganti dengan kelemahan nyata, misalnya "Saya dulu terlalu detail, sekarang saya pakai timeboxing."';

        $this->assertSame(['Saya dulu terlalu detail, sekarang saya pakai timeboxing.'], $this->phrases([$line]));
    }

    public function test_placeholders_become_a_pause_and_templates_are_not_reusable_sentences(): void
    {
        $examiner = app(ExaminerService::class);

        // Seen live: "Kelemahan saya, jadi saya sudah belajar supaya dampaknya minim." (placeholders removed).
        $line = $examiner->clean('Coba pola ini: "Kelemahan saya [sebut kelemahan], jadi saya sudah belajar [cara] supaya dampaknya minim." Ulangi ya.', 5);
        $this->assertSame('Coba pola ini: "Kelemahan saya …, jadi saya sudah belajar … supaya dampaknya minim." Ulangi ya.', $line);
        // A turn tag in brackets still disappears.
        $this->assertSame('Oke, lanjut.', $examiner->clean('Oke, [GALI] lanjut.'));

        // A template with gaps is not offered as a sentence to reuse.
        $this->assertSame([], $this->phrases([$line]));
    }

    public function test_sentences_glued_together_by_the_model_are_split(): void
    {
        $examiner = app(ExaminerService::class);

        // Seen live: "ya?Bagus", "Engineer.Oke", "coding.Wah" made one endless turn.
        $this->assertSame(
            'Coba ucapkan ulang, ya? Bagus, sekarang beri contoh. Oke, coba lagi.',
            $examiner->clean('Coba ucapkan ulang, ya?Bagus, sekarang beri contoh.Oke, coba lagi.Wah, mantap!', 3),
        );
        // Abbreviations and decimals stay as they are.
        $this->assertSame('Gelar S.Kom dan IPK 3.5 itu bagus.', $examiner->clean('Gelar S.Kom dan IPK 3.5 itu bagus.'));
    }
}
