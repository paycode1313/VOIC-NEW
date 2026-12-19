<?php

namespace App\Console\Commands;

use App\Services\Exam\VoiceLines;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('voic:voice-lines
    {--json : Print the lines as JSON (read by ai_service/make_voice_lines.py)}')]
#[Description('List the greeting and backchannel lines recorded with OmniVoice, and which recordings are missing')]
class VoiceLinesList extends Command
{
    public function handle(): int
    {
        $lines = array_map(fn (array $line) => $line + ['recorded' => is_file(VoiceLines::path($line['file']))], VoiceLines::all());

        if ($this->option('json')) {
            $this->line((string) json_encode($lines, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));

            return self::SUCCESS;
        }

        $this->table(['examiner', 'lang', 'recorded', 'text'], array_map(
            fn (array $line) => [$line['role'], $line['language'], $line['recorded'] ? 'yes' : 'no', $line['text']],
            $lines,
        ));
        $missing = count(array_filter($lines, fn (array $line) => ! $line['recorded']));
        $this->line($missing === 0
            ? 'All lines are recorded.'
            : "{$missing} not recorded yet (they use the usual voice): run ai_service/make_voice_lines.py with the OmniVoice Python.");

        return self::SUCCESS;
    }
}
