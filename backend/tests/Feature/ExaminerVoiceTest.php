<?php

namespace Tests\Feature;

use App\Services\Exam\ExaminerVoice;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ExaminerVoiceTest extends TestCase
{
    public function test_sentences_of_a_reply_are_voiced_at_the_same_time_and_handed_over_in_order(): void
    {
        config(['services.voicestudio.url' => '', 'services.elevenlabs.key' => '']);
        $asked = 0;
        Http::fake(function ($request) use (&$asked) {
            $asked++;
            if (! str_ends_with($request->url(), '/tts')) {
                return Http::response([], 404);
            }

            return $request['text'] === 'Dua.'
                ? Http::response([], 500)
                : Http::response(['success' => true, 'audio_data' => 'data:audio/mpeg;base64,'.base64_encode($request['text'])]);
        });

        $handed = [];
        app(ExaminerVoice::class)->synthesizeEach(['Satu.', 'Dua.', 'Tiga.'], ['role_type' => 'hrd', 'language' => 'id'],
            function (string $sentence, ?string $audio) use (&$handed, &$asked) {
                // Every sentence was already asked for before the first one is handed over (the online voice
                // takes 1-5 s per sentence; one after the other made a three-sentence reply wait 10 s or more).
                $handed[] = [$sentence, $audio, $asked];
            });

        $this->assertSame([
            ['Satu.', 'data:audio/mpeg;base64,'.base64_encode('Satu.'), 3],
            // A sentence the voice failed on is still handed over, without audio (the browser speaks it).
            ['Dua.', null, 3],
            ['Tiga.', 'data:audio/mpeg;base64,'.base64_encode('Tiga.'), 3],
        ], $handed);
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/tts') && $request['inline'] === true && $request['role_type'] === 'hrd');
    }

    public function test_an_unreachable_voice_service_hands_over_every_sentence_without_audio(): void
    {
        config(['services.voicestudio.url' => '', 'services.elevenlabs.key' => '', 'services.ai_service.url' => 'http://127.0.0.1:9']);
        Http::fake(fn () => throw new ConnectionException('refused'));

        $handed = [];
        app(ExaminerVoice::class)->synthesizeEach(['Satu.', 'Dua.'], ['role_type' => 'investor', 'language' => 'id'],
            function (string $sentence, ?string $audio) use (&$handed) {
                $handed[] = [$sentence, $audio];
            });

        $this->assertSame([['Satu.', null], ['Dua.', null]], $handed);
    }
}
