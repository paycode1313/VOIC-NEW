<?php

namespace Tests\Feature;

use App\Services\Exam\ExaminerVoice;
use App\Services\Exam\VoiceLines;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class VoiceLinesTest extends TestCase
{
    protected string $root;

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/voic-voice-lines-'.uniqid();
        config(['exam.voice_lines' => true, 'exam.voice_lines_root' => $this->root, 'services.voicestudio.url' => '', 'services.elevenlabs.key' => '']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->root);
        parent::tearDown();
    }

    /** Write a fake recording for this exact line; returns the data URI the app should hand out. */
    protected function record(string $role, string $language, string $text): string
    {
        $line = collect(VoiceLines::all())->first(fn (array $l) => $l['role'] === $role && $l['language'] === $language && $l['text'] === $text);
        $this->assertNotNull($line, "{$text} is a recordable line");
        File::ensureDirectoryExists(dirname(VoiceLines::path($line['file'])));
        File::put(VoiceLines::path($line['file']), "mp3:{$text}");

        return 'data:audio/mpeg;base64,'.base64_encode("mp3:{$text}");
    }

    public function test_the_lines_are_the_opening_sentences_and_the_backchannels(): void
    {
        $lines = collect(VoiceLines::all());

        $this->assertTrue($lines->contains(fn ($l) => $l['role'] === 'hrd' && $l['language'] === 'id' && $l['text'] === 'So, kamu lagi ngincer posisi apa nih, dan kenapa?'));
        $this->assertTrue($lines->contains(fn ($l) => $l['role'] === 'investor' && $l['language'] === 'en' && $l['text'] === 'Okay, okay.'));
        $this->assertSame(count(ExaminerVoice::BACKCHANNELS) * 2 * 3, $lines->filter(fn ($l) => mb_strlen($l['text']) < 12)->count());
        $lines->each(fn ($l) => $this->assertMatchesRegularExpression('#^audio/voice-lines/[a-z_]+/(id|en)/[0-9a-f]{12}\.mp3$#', $l['file']));
    }

    public function test_a_recorded_sentence_plays_without_asking_the_live_voice_and_others_still_do(): void
    {
        Http::fake(['*' => Http::response(['success' => true, 'audio_data' => 'data:audio/mpeg;base64,bGl2ZQ=='])]);
        $recorded = $this->record('hrd', 'id', 'So, kamu lagi ngincer posisi apa nih, dan kenapa?');
        $voice = app(ExaminerVoice::class);
        $turn = ['role_type' => 'hrd', 'language' => 'id'];

        // Extra spaces from the model do not matter; another examiner or language does.
        $this->assertSame($recorded, $voice->synthesize('So,  kamu lagi ngincer posisi apa nih, dan kenapa? ', $turn));
        Http::assertNothingSent();

        $this->assertSame('data:audio/mpeg;base64,bGl2ZQ==', $voice->synthesize('So, kamu lagi ngincer posisi apa nih, dan kenapa?', ['role_type' => 'investor', 'language' => 'id']));
        $this->assertSame('data:audio/mpeg;base64,bGl2ZQ==', $voice->synthesize('Ceritain lagi dong.', $turn));
        Http::assertSentCount(2);
    }

    public function test_backchannels_use_the_recordings_once_all_of_them_exist(): void
    {
        Http::fake(['*' => Http::response(['success' => true, 'audio_data' => 'data:audio/mpeg;base64,bGl2ZQ=='])]);
        $voice = app(ExaminerVoice::class);
        $lines = ExaminerVoice::BACKCHANNELS['investor']['id'];

        $recorded = array_map(fn (string $line) => $this->record('investor', 'id', $line), $lines);

        $this->assertSame($recorded, $voice->backchannels('investor', 'id'));
        Http::assertNothingSent();
    }

    public function test_switched_off_the_live_voice_is_used(): void
    {
        Http::fake(['*' => Http::response(['success' => true, 'audio_data' => 'data:audio/mpeg;base64,bGl2ZQ=='])]);
        $this->record('dosen_penguji', 'id', 'Baik…');
        config(['exam.voice_lines' => false]);

        $this->assertSame('data:audio/mpeg;base64,bGl2ZQ==', app(ExaminerVoice::class)->synthesize('Baik…', ['role_type' => 'dosen_penguji', 'language' => 'id']));
    }
}
