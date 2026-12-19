<?php

namespace App\Services\Exam;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Promises\LazyPromise;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * The examiner's ears and voice: speech to text for recorded answers (local Whisper, or Groq/OpenAI
 * Whisper in online speed mode) and text to speech for every examiner sentence (a line recorded with
 * OmniVoice when it is one, then a VoiceStudio voice when set, then a cloned ElevenLabs voice, otherwise Edge or
 * Piper through the local AI service). Every method fails quietly:
 * without a voice the room falls back to the browser's speech, without ears to typing.
 */
class ExaminerVoice
{
    /**
     * Tiny reactions the examiner says the moment the candidate stops talking, while the answer is still
     * being transcribed and thought about, so the call never goes silent. Mostly hums, so they do not clash
     * with the opening words of the real reply.
     *
     * @var array<string, array{id: list<string>, en: list<string>}>
     */
    public const BACKCHANNELS = [
        'hrd' => ['id' => ['Hmm…', 'Ooh…', 'Mm, oke…'], 'en' => ['Hmm…', 'Ooh…', 'Mm, okay…']],
        'investor' => ['id' => ['Hmm.', 'Oke, oke.', 'Hmm, oke.'], 'en' => ['Hmm.', 'Okay, okay.', 'Hmm, right.']],
        'dosen_penguji' => ['id' => ['Hmm…', 'Baik…', 'Hmm. Baik.'], 'en' => ['Hmm…', 'I see…', 'Hmm. Right.']],
    ];

    /**
     * Voice a fixed line (opening greeting) with the local TTS, if available.
     */
    public function speak(string $text, string $roleType, string $language): ?string
    {
        return $this->synthesize($text, ['role_type' => $roleType, 'language' => $language]);
    }

    /**
     * Playable source for generated audio: an inline data URI, or a proxied file URL.
     */
    public function audioSource(?string $data, ?string $file): ?string
    {
        if ($data !== null && str_starts_with($data, 'data:audio/')) {
            return $data;
        }

        return $file ? $this->audioUrl($file) : null;
    }

    /**
     * Public URL for a generated audio file, proxied through Laravel so phones on the booth
     * Wi-Fi or a tunnel can play it too.
     */
    public function audioUrl(string $file): string
    {
        return route('exam.audio', ['file' => basename($file)]);
    }

    /**
     * Transcribe one recorded answer. Uses Groq/OpenAI Whisper first in online speed mode,
     * and the local AI service's Whisper otherwise (or as fallback).
     *
     * @return array{text: string, engine: string}|null
     */
    public function transcribe(string $audioPath, string $language, ?string $topic = null, ?string $filename = null): ?array
    {
        $uploadName = $filename ?: basename($audioPath) ?: 'answer.webm';

        if (ExaminerService::onlineFirst()) {
            $cloud = $this->transcribeCloud($audioPath, $language, $topic, $uploadName);
            if ($cloud !== null) {
                return $cloud;
            }
        }

        try {
            $response = Http::connectTimeout(1.5)->timeout(40)
                ->attach('audio', (string) file_get_contents($audioPath), $uploadName)
                ->post($this->baseUrl().'/stt', array_filter([
                    'language' => $language,
                    'prompt' => self::sttPrompt($language, $topic),
                ]));

            if ($response->successful()) {
                return ['text' => trim((string) $response->json('text', '')), 'engine' => (string) $response->json('engine', 'whisper')];
            }
        } catch (\Throwable $exception) {
            Log::info('Local STT unavailable: '.$exception->getMessage());
        }

        if (! ExaminerService::onlineFirst() && ExaminerService::cloudConfigured()) {
            return $this->transcribeCloud($audioPath, $language, $topic, $uploadName);
        }

        return null;
    }

    /**
     * Whisper continues the style of its prompt. People here mix Indonesian and English in one sentence ("aku handle
     * frontend-nya, which is pakai React"); with a mixed example the English words stay English instead of being
     * forced into Indonesian spelling or dropped. The topic follows, so its terms are spelled right. Under 200
     * characters: the local service cuts the prompt there.
     */
    public static function sttPrompt(string $language, ?string $topic): string
    {
        $style = $language === 'en'
            ? 'Okay so basically, I handled the frontend, pakai React sih, and honestly it was pretty challenging.'
            : 'Oke jadi basically aku handle bagian frontend-nya, which is pakai React, dan honestly lumayan challenging sih.';

        return Str::limit(trim($style.' '.($topic ? Str::limit($topic, 80, '') : '')), 199, '');
    }

    /**
     * What Whisper writes for a recording with nobody talking (it was trained on subtitled videos): the candidate
     * said nothing, so the examiner says nothing either. Same list as _HALLUCINATIONS in ai_service/voice_engine.py.
     */
    public static function isSilenceHallucination(string $text): bool
    {
        $plain = trim(preg_replace('/[^\p{L}\p{N}\s]+/u', '', mb_strtolower($text)) ?? '');

        return $plain === '' || in_array($plain, [
            'terima kasih', 'terima kasih telah menonton', 'terima kasih sudah menonton', 'terima kasih atas perhatiannya',
            'sampai jumpa', 'selamat menonton', 'thank you', 'thanks for watching', 'thank you for watching', 'you', 'bye',
        ], true);
    }

    /**
     * Transcribe a recorded answer via Groq Whisper or OpenAI Whisper.
     *
     * @return array{text: string, engine: string}|null
     */
    protected function transcribeCloud(string $audioPath, string $language, ?string $topic, string $uploadName): ?array
    {
        if (ExaminerService::cloudPaused()) {
            return null;
        }

        $bytes = @file_get_contents($audioPath);
        if ($bytes === false || $bytes === '') {
            return null;
        }

        $providers = [
            [
                'key' => (string) Config::get('services.groq.key', ''),
                'url' => 'https://api.groq.com/openai/v1/audio/transcriptions',
                'model' => 'whisper-large-v3', // not -turbo: turbo translates mixed English ("fair enough" -> "cukup bagus") even with the prompt
                'engine' => 'groq_whisper',
            ],
            [
                'key' => (string) Config::get('services.openai.key', ''),
                'url' => 'https://api.openai.com/v1/audio/transcriptions',
                'model' => 'whisper-1',
                'engine' => 'openai_whisper',
            ],
        ];

        foreach ($providers as $provider) {
            if ($provider['key'] === '') {
                continue;
            }

            try {
                $response = Http::connectTimeout(3)->timeout(25)
                    ->withToken($provider['key'])
                    ->attach('file', $bytes, $uploadName)
                    ->post($provider['url'], array_filter([
                        'model' => $provider['model'],
                        'language' => $language === 'en' ? 'en' : 'id',
                        'prompt' => self::sttPrompt($language, $topic),
                        'response_format' => 'json',
                    ]));

                if ($response->successful()) {
                    $text = trim((string) $response->json('text', ''));

                    return [
                        'text' => self::isSilenceHallucination($text) ? '' : $text,
                        'engine' => $provider['engine'],
                    ];
                }

                Log::warning("Cloud STT {$provider['engine']} failed: HTTP {$response->status()} ".Str::limit($response->body(), 200));
            } catch (ConnectionException $exception) {
                Log::info("Cloud STT {$provider['engine']} unreachable: ".$exception->getMessage());

                return null;
            } catch (\Throwable $exception) {
                Log::warning("Cloud STT {$provider['engine']} error: ".$exception->getMessage());
            }
        }

        return null;
    }

    /**
     * Whether a sentence is English rather than Indonesian (mixed Jaksel speech counts as Indonesian): more common
     * English function words than Indonesian ones. Used to voice a reusable sentence in the right language.
     */
    public static function looksEnglish(string $text): bool
    {
        $words = preg_split('/[^\p{L}\']+/u', mb_strtolower($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $english = ['the', 'a', 'an', 'and', 'i', 'we', 'you', 'is', 'are', 'was', 'were', 'to', 'of', 'in', 'on', 'with', 'have', 'has', 'that', 'it', 'my', 'our', 'for', 'this', 'they', 'so', 'be', 'can', 'will', 'from', "i'm", "we're", "it's"];
        $indonesian = ['yang', 'dan', 'aku', 'saya', 'kami', 'kita', 'di', 'ke', 'dari', 'itu', 'ini', 'untuk', 'buat', 'jadi', 'udah', 'sudah', 'bisa', 'nggak', 'tidak', 'dengan', 'pakai', 'karena', 'tapi', 'ada', 'kalau', 'mereka', 'dia', 'lebih', 'juga', 'sih', 'banget'];
        $count = fn (array $list): int => count(array_filter($words, fn ($word) => in_array($word, $list, true)));

        return $count($english) > $count($indonesian);
    }

    /**
     * Ask the local service for neural TTS audio of the final text.
     *
     * @param  array<string, mixed>  $turn
     */
    public function synthesize(string $text, array $turn, bool $inline = false): ?string
    {
        // VoiceStudio (self-hosted), then a cloned ElevenLabs voice (with the speaker's permission); when
        // they are down, slow or out of quota the usual voices below take over, so the call never goes silent.
        $roleType = (string) ($turn['role_type'] ?? '');
        // A greeting or backchannel recorded with OmniVoice (VoiceLines): natural intonation, instant, offline.
        $recorded = VoiceLines::clip($text, $roleType, (string) ($turn['language'] ?? 'id'));
        if ($recorded !== null) {
            return $recorded;
        }

        $own = $this->voiceStudio($text, $roleType, (string) ($turn['language'] ?? 'id'))
            ?? $this->clonedVoice($text, $roleType);
        if ($own !== null) {
            return $own;
        }

        try {
            $engine = $this->ttsEngine();
            // The online voice needs 1-3 seconds per sentence, up to 8 with retries on a shaky network; the male
            // examiners use it in every mode (the offline Piper voice is a woman's).
            $response = Http::connectTimeout(1.0)->timeout(12)->post($this->baseUrl().'/tts', [
                'text' => $text,
                'role_type' => $turn['role_type'],
                'language' => $turn['language'],
                'inline' => $inline,
                'engine' => $engine,
            ]);

            return $this->ttsAudio($response);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Voice every sentence of a reply and hand them over in order, each as soon as it and the ones before
     * it are ready. The online voice takes 1-5 s per sentence; asked one after the other, a three-sentence
     * reply kept the caller waiting 10 s or more (measured 2026-12-10), so they are all asked at once.
     *
     * @param  list<string>  $sentences
     * @param  array<string, mixed>  $turn
     * @param  callable(string, ?string): void  $onSentence
     */
    public function synthesizeEach(array $sentences, array $turn, callable $onSentence): void
    {
        // An own voice (VoiceStudio, ElevenLabs) has its own timeouts and fallbacks: one sentence at a time.
        if (count($sentences) < 2 || $this->hasOwnVoice((string) ($turn['role_type'] ?? ''))) {
            foreach ($sentences as $sentence) {
                $onSentence($sentence, $this->synthesize($sentence, $turn, inline: true));
            }

            return;
        }

        $engine = $this->ttsEngine();
        // One pool shares one curl handler, so waiting for the first sentence moves the others along too.
        $pool = new Pool(Http::getFacadeRoot());
        $pending = [];
        foreach ($sentences as $i => $sentence) {
            try {
                $promise = $pool->as((string) $i)->connectTimeout(1.0)->timeout(12)->post($this->baseUrl().'/tts', [
                    'text' => $sentence,
                    'role_type' => $turn['role_type'],
                    'language' => $turn['language'],
                    'inline' => true,
                    'engine' => $engine,
                ]);
                if ($promise instanceof LazyPromise) {
                    $promise->buildPromise();
                }
                $pending[$i] = $promise;
            } catch (\Throwable) {
                $pending[$i] = null;
            }
        }

        foreach ($sentences as $i => $sentence) {
            try {
                $audio = $pending[$i] !== null ? $this->ttsAudio($pending[$i]->wait()) : null;
            } catch (\Throwable) {
                $audio = null;
            }
            $onSentence($sentence, $audio);
        }
    }

    /**
     * Whether this examiner speaks with a VoiceStudio or cloned ElevenLabs voice (see synthesize()).
     */
    protected function hasOwnVoice(string $roleType): bool
    {
        $studio = trim((string) Config::get('services.voicestudio.url', '')) !== ''
            && trim((string) Config::get("exam.voicestudio_voices.{$roleType}", '')) !== ''
            && ! Cache::has(self::VOICESTUDIO_DOWN_KEY);
        $cloned = trim((string) Config::get("exam.cloned_voices.{$roleType}", '')) !== ''
            && (string) Config::get('services.elevenlabs.key', '') !== '';

        return $studio || $cloned;
    }

    /**
     * The audio in a /tts answer of the local AI service: an inline data URI or a file URL, null on failure
     * (an async request hands over the connection error itself instead of throwing it).
     */
    protected function ttsAudio(mixed $response): ?string
    {
        if (! $response instanceof Response || ! $response->successful()) {
            return null;
        }

        $data = $response->json('audio_data');
        $file = $response->json('audio_file');

        return $this->audioSource(is_string($data) ? $data : null, is_string($file) ? $file : null);
    }

    /**
     * Speech in an ElevenLabs voice set up for this examiner (config exam.cloned_voices), as an inline
     * MP3 data URI. Null when no voice is set for the role or the request fails.
     */
    protected function clonedVoice(string $text, string $roleType): ?string
    {
        $voiceId = trim((string) Config::get("exam.cloned_voices.{$roleType}", ''));
        $key = (string) Config::get('services.elevenlabs.key', '');
        if ($voiceId === '' || $key === '' || trim($text) === '') {
            return null;
        }

        return $this->elevenLabsSpeech('https://api.elevenlabs.io', $key, $voiceId, [
            'text' => $text,
            // The model detects Indonesian or English from the text itself.
            'model_id' => (string) Config::get('services.elevenlabs.model', 'eleven_flash_v2_5'),
        ], 10, "Cloned voice for {$roleType}");
    }

    public const VOICESTUDIO_DOWN_KEY = 'voic.voicestudio.down';

    /**
     * Speech from VoiceStudio (github.com/debpalash/VoiceStudio, a self-hosted ElevenLabs alternative) in
     * the voice profile set up for this examiner (config exam.voicestudio_voices), through its
     * ElevenLabs-compatible API, as an inline MP3 data URI. Null when it is not set up, failed in the last
     * minute, or is slower than services.voicestudio.timeout: without an NVIDIA GPU one sentence can take
     * minutes, so it belongs on a GPU machine (another PC on the network, or Colab's free GPU with
     * ai_service/colab/VOIC_suara_voicestudio.ipynb).
     */
    public function voiceStudio(string $text, string $roleType, string $language): ?string
    {
        $url = rtrim(trim((string) Config::get('services.voicestudio.url', '')), '/');
        $voiceId = trim((string) Config::get("exam.voicestudio_voices.{$roleType}", ''));
        if ($url === '' || $voiceId === '' || trim($text) === '' || Cache::has(self::VOICESTUDIO_DOWN_KEY)) {
            return null;
        }

        $audio = $this->elevenLabsSpeech($url.'/elevenlabs', (string) Config::get('services.voicestudio.key', ''), $voiceId, [
            'text' => $text,
            'model_id' => (string) Config::get('services.voicestudio.model', 'eleven_multilingual_v2'),
            'language_code' => $language === 'en' ? 'en' : 'id',
        ], (float) Config::get('services.voicestudio.timeout', 6), "VoiceStudio voice for {$roleType}");

        if ($audio === null) {
            // Do not make every following sentence wait for the timeout too.
            Cache::put(self::VOICESTUDIO_DOWN_KEY, true, now()->addSeconds(60));
        }

        return $audio;
    }

    /**
     * One request to an ElevenLabs-style text-to-speech API (ElevenLabs itself or VoiceStudio), as an
     * inline MP3 data URI, or null.
     *
     * @param  array<string, mixed>  $body
     */
    protected function elevenLabsSpeech(string $baseUrl, string $key, string $voiceId, array $body, float $timeout, string $label): ?string
    {
        try {
            $headers = ['Accept' => 'audio/mpeg'] + ($key !== '' ? ['xi-api-key' => $key] : []);
            $response = Http::connectTimeout(min(3, $timeout))->timeout($timeout)
                ->withHeaders($headers)
                ->post($baseUrl.'/v1/text-to-speech/'.rawurlencode($voiceId).'?output_format=mp3_44100_64', $body);
            if ($response->successful() && str_starts_with((string) $response->header('Content-Type'), 'audio/')) {
                return 'data:audio/mpeg;base64,'.base64_encode($response->body());
            }
            Log::warning("{$label} failed: HTTP {$response->status()} ".Str::limit($response->body(), 200));
        } catch (\Throwable $exception) {
            Log::warning("{$label} failed: ".$exception->getMessage());
        }

        return null;
    }

    /**
     * Voice engine for the examiner: "edge" (natural, online) or "piper" (local, offline).
     */
    public function ttsEngine(): string
    {
        $engine = (string) Config::get('exam.tts_engine', '');
        if (in_array($engine, ['edge', 'piper'], true)) {
            return $engine;
        }

        return Config::get('exam.speed_mode') === 'online' ? 'edge' : 'piper';
    }

    /**
     * Voiced backchannel clips for this examiner (audio sources, usually data URIs), synthesised once and
     * cached. An empty list means the voice service is unavailable, so the room simply stays quiet.
     *
     * @return list<string>
     */
    public function backchannels(string $roleType, string $language): array
    {
        $isEn = $language === 'en';
        $lines = (self::BACKCHANNELS[$roleType] ?? self::BACKCHANNELS['dosen_penguji'])[$isEn ? 'en' : 'id'];

        // All recorded (VoiceLines): no cache, so a new recording is heard at once instead of a day-old live take.
        $recorded = array_map(fn (string $line) => VoiceLines::clip($line, $roleType, $isEn ? 'en' : 'id'), $lines);
        if (! in_array(null, $recorded, true)) {
            return $recorded;
        }

        $engine = $this->ttsEngine();
        // Raise the version when the voices in voice_engine.py change, so old clips are not mixed with the new voice.
        $key = "voic.backchannel.v2.{$roleType}.".($isEn ? 'en' : 'id').".{$engine}".(Config::get('services.voicestudio.url') ? '.vs' : '');

        $cached = Cache::get($key);
        if (is_array($cached) && $cached !== []) {
            return $cached;
        }

        $turn = ['role_type' => $roleType, 'language' => $isEn ? 'en' : 'id'];
        $clips = array_values(array_filter(array_map(
            fn (string $line) => $this->synthesize($line, $turn, inline: true),
            $lines,
        )));

        // Cache only a full set in the configured voice: when the online voice is down, the service falls
        // back to Piper (WAV), and those clips must not stick around once the online voice is back.
        $fallbackVoice = $engine === 'edge' && array_filter($clips, fn (string $clip) => str_starts_with($clip, 'data:audio/wav')) !== [];
        if (count($clips) === count($lines) && ! $fallbackVoice) {
            Cache::put($key, $clips, now()->addDay());
        }

        return $clips;
    }

    /**
     * Base URL of the local FastAPI service.
     */
    protected function baseUrl(): string
    {
        return rtrim((string) Config::get('services.ai_service.url', 'http://127.0.0.1:8001'), '/');
    }
}
