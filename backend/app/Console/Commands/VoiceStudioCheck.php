<?php

namespace App\Console\Commands;

use App\Services\Exam\ExaminerVoice;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;

#[Signature('voic:voicestudio
    {--say= : A sentence to speak with each examiner\'s voice (default: a short Indonesian line)}
    {--save= : Folder to save the spoken samples in (MP3), to listen to them}')]
#[Description('Check the VoiceStudio voice: reachable, which voice profiles exist, and how long one sentence takes per examiner')]
class VoiceStudioCheck extends Command
{
    public function handle(ExaminerVoice $voice): int
    {
        $url = rtrim(trim((string) Config::get('services.voicestudio.url', '')), '/');
        if ($url === '') {
            $this->warn('VOICESTUDIO_URL is not set in .env (for example http://127.0.0.1:3900).');

            return self::FAILURE;
        }

        $key = (string) Config::get('services.voicestudio.key', '');
        try {
            $response = Http::connectTimeout(3)->timeout(10)
                ->withHeaders($key !== '' ? ['xi-api-key' => $key] : [])
                ->get($url.'/elevenlabs/v1/voices');
        } catch (\Throwable $exception) {
            $this->error("VoiceStudio is not reachable at {$url}: ".$exception->getMessage());

            return self::FAILURE;
        }
        if (! $response->successful()) {
            $this->error("VoiceStudio answered HTTP {$response->status()}: ".mb_substr($response->body(), 0, 200));

            return self::FAILURE;
        }

        $this->info("VoiceStudio is reachable at {$url}. Voice profiles:");
        $this->table(['voice_id', 'name', 'category', 'language'], collect($response->json('voices', []))->map(fn ($v) => [
            $v['voice_id'] ?? '', $v['name'] ?? '', $v['category'] ?? '', $v['labels']['language'] ?? '',
        ])->all());

        $sentence = (string) ($this->option('say') ?: 'Oke, honestly itu menarik. Coba ceritain lebih detail dong, gimana caranya?');
        $timeout = (float) Config::get('services.voicestudio.timeout', 6);
        $save = $this->option('save');
        $rows = [];
        foreach (Config::get('exam.voicestudio_voices', []) as $role => $voiceId) {
            if (trim((string) $voiceId) === '') {
                $rows[] = [$role, '(not set)', '', ''];

                continue;
            }
            Cache::forget(ExaminerVoice::VOICESTUDIO_DOWN_KEY);
            $started = hrtime(true);
            $audio = $voice->voiceStudio($sentence, $role, 'id');
            $seconds = round((hrtime(true) - $started) / 1e9, 1);
            if ($audio !== null && $save) {
                @mkdir($save, 0777, true);
                file_put_contents(rtrim($save, '/\\')."/{$role}.mp3", base64_decode(substr($audio, strpos($audio, ',') + 1)));
            }
            $rows[] = [$role, $voiceId, $audio !== null ? 'ok' : 'failed or slower than '.$timeout.' s', "{$seconds} s"];
        }
        Cache::forget(ExaminerVoice::VOICESTUDIO_DOWN_KEY);
        $this->table(['examiner', 'voice_id', 'result', 'time'], $rows);
        $this->line('Set the ids as VOIC_VOICESTUDIO_HRD, VOIC_VOICESTUDIO_DOSEN, VOIC_VOICESTUDIO_INVESTOR in .env.');
        $this->line('A live call needs about 3 s per sentence or less; slower sentences use the usual voice instead.');

        return self::SUCCESS;
    }
}
