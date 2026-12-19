<?php

namespace App\Services\Exam;

use Illuminate\Support\Facades\Config;

/**
 * Lines every caller hears (the opening greeting, the "Hmm…" backchannels), recorded once with OmniVoice, the
 * engine behind VoiceStudio (ai_service/make_voice_lines.py), in a clone of the examiner's own online voice:
 * the same person, with livelier intonation, and instant, offline. Matched on the exact sentence; anything else
 * (and a greeting with the caller's name in it) is voiced live as before.
 */
class VoiceLines
{
    public const DIR = 'audio/voice-lines';

    /**
     * Every recordable line, from the config and ExaminerVoice::BACKCHANNELS.
     *
     * @return list<array{role: string, language: string, text: string, file: string}>
     */
    public static function all(): array
    {
        $lines = [];
        foreach ((array) Config::get('exam.modes', []) as $mode) {
            $role = (string) ($mode['role_type'] ?? '');
            foreach ((array) ($mode['coach']['opening'] ?? []) as $language => $opening) {
                foreach (ExaminerService::splitSentences((string) $opening) as $sentence) {
                    $lines[] = self::line($role, (string) $language, $sentence);
                }
            }
        }
        foreach (ExaminerVoice::BACKCHANNELS as $role => $byLanguage) {
            foreach ($byLanguage as $language => $texts) {
                foreach ($texts as $text) {
                    $lines[] = self::line($role, $language, $text);
                }
            }
        }

        return array_values(array_filter($lines, fn (array $line) => $line['role'] !== '' && $line['text'] !== ''));
    }

    /**
     * The recorded clip of this exact sentence as an MP3 data URI, or null when there is none.
     */
    public static function clip(string $text, string $role, string $language): ?string
    {
        if (! Config::get('exam.voice_lines', true)) {
            return null;
        }
        $path = self::path(self::line($role, $language, $text)['file']);
        if (! is_file($path) || ($bytes = @file_get_contents($path)) === false || $bytes === '') {
            return null;
        }

        return 'data:audio/mpeg;base64,'.base64_encode($bytes);
    }

    /**
     * Where a line's file is on disk (its `file` is relative to public/).
     */
    public static function path(string $file): string
    {
        $root = trim((string) Config::get('exam.voice_lines_root', ''));

        return $root !== '' ? rtrim($root, '/\\').'/'.$file : public_path($file);
    }

    /**
     * @return array{role: string, language: string, text: string, file: string}
     */
    protected static function line(string $role, string $language, string $text): array
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', $text));
        $language = $language === 'en' ? 'en' : 'id';

        return [
            'role' => $role,
            'language' => $language,
            'text' => $text,
            'file' => self::DIR."/{$role}/{$language}/".substr(md5($text), 0, 12).'.mp3',
        ];
    }
}
