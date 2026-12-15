<?php

namespace App\Services\Exam;

use App\Models\PracticeSession;
use App\Models\SessionMessage;
use App\Services\Study\UserStudy;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Turns a finished exam transcript into a band-score report.
 */
class ExamReportService
{
    /**
     * Criteria keys in display order.
     *
     * @var list<string>
     */
    public const CRITERIA = ['fluency', 'vocabulary', 'structure', 'delivery'];

    public function __construct(
        protected ExamBlueprint $blueprint,
        protected SpeakingAnalyzer $analyzer,
        protected ExaminerService $examiner,
        protected ReportRewriter $rewriter,
    ) {}

    /**
     * Seconds to wait for the AI service: a cloud reasoning model (Kimi K3) thinks before it answers.
     */
    protected function aiTimeout(int $local): int
    {
        return ExaminerService::isCloudModel($this->examiner->ollamaModel()) ? 90 : $local;
    }

    /**
     * Build the report, persist scores on the session and return the report.
     *
     * @return array<string, mixed>
     */
    public function finalize(PracticeSession $session, int $durationSeconds): array
    {
        if (ExamFlowService::isCoach($session->exam_state ?? [])) {
            return $this->finalizeCoach($session, $durationSeconds);
        }

        $state = $session->exam_state;
        $mode = $state['mode'];
        $language = $state['language'];

        $answers = $session->messages()
            ->where('sender', 'user')
            ->whereNotNull('exam_part')
            ->orderBy('id')
            ->get()
            ->reject(fn (SessionMessage $message) => in_array($message->meta['kind'] ?? null, ['clarification', 'help'], true))
            ->values();

        $items = $answers->map(fn (SessionMessage $message, int $index) => $this->assessAnswer($message, $mode, $language, $index))->values()->all();

        $eyeContact = $this->averageFacial($answers->all(), 'eye_contact');
        $tension = $this->averageFacial($answers->all(), 'tension');
        $composure = $tension === null ? null : 100 - $tension;
        $criteria = $this->aggregateCriteria($items, $language, $eyeContact !== null);
        $overallBand = $items === [] ? 0.0 : $this->analyzer->toBand(array_sum(array_column($criteria, 'band')) / count($criteria));

        // The stronger versions are written after the report is shown (completeImprovements(), called from the
        // report page): waiting for an AI here kept people on "Menyusun rapor" for seconds, up to 30 on a laptop CPU.
        $items = $this->markPendingImprovements($items, $mode, $language);

        $totalWords = array_sum(array_map(fn ($item) => $item['metrics']['word_count'], $items));
        $speakingSeconds = array_sum(array_map(fn ($item) => $item['metrics']['duration_seconds'], $items));
        $fillerTotals = [];
        foreach ($items as $item) {
            foreach ($item['metrics']['fillers'] as $filler => $count) {
                $fillerTotals[$filler] = ($fillerTotals[$filler] ?? 0) + $count;
            }
        }
        arsort($fillerTotals);

        $report = [
            'version' => 1,
            'mode' => $mode,
            'language' => $language,
            'overall_band' => $overallBand,
            'level' => $this->levelLabel($overallBand, $language),
            'criteria' => $criteria,
            'answers' => $items,
            'stats' => [
                'answers' => count($items),
                'total_words' => $totalWords,
                'speaking_seconds' => $speakingSeconds,
                'average_wpm' => $speakingSeconds >= 10 ? (int) round($totalWords / ($speakingSeconds / 60)) : null,
                'fillers' => $fillerTotals,
                'filler_count' => array_sum($fillerTotals),
                'eye_contact' => $eyeContact,
                'composure' => $composure,
            ],
            'strengths' => $this->strengths($criteria, $language, $eyeContact !== null),
            'focus' => $this->focusAreas($criteria, $items, $language),
        ];

        $fluency = $criteria['fluency']['band'] ?? 0;
        $delivery = $criteria['delivery']['band'] ?? 0;
        $notes = is_array($session->feedback_notes) ? $session->feedback_notes : [];
        $notes['exam_report'] = $report;
        $notes['pace_wpm'] = $report['stats']['average_wpm'];
        $notes['improvements'] = array_column($report['focus'], 'title');
        $notes['strengths'] = $report['strengths'];

        $session->update([
            'duration_seconds' => max($durationSeconds, $speakingSeconds),
            'voice_score' => round($fluency / 9 * 100, 2),
            'face_score' => round($delivery / 9 * 100, 2),
            'overall_score' => round($overallBand / 9 * 100, 2),
            'ai_conclusion' => $this->summary($report, $language),
            'feedback_notes' => $notes,
        ]);

        $this->updateLearningProfile($session, $report);
        app(UserStudy::class)->record($session, $report);

        return $report;
    }

    /**
     * Coaching notes: what went well, what to practise, phrases the coach taught, real speaking stats.
     *
     * @return array<string, mixed>
     */
    public function finalizeCoach(PracticeSession $session, int $durationSeconds): array
    {
        // The AI's notes are written after the report is on screen (completeCoachSummary()), like the exam's
        // stronger versions: finishing no longer waits for a model.
        return $this->buildCoachReport($session, $durationSeconds, null);
    }

    /**
     * Write the AI's coaching notes the report is still waiting for, save and return the report.
     *
     * @return array<string, mixed>
     */
    public function completeCoachSummary(PracticeSession $session): array
    {
        $lock = Cache::lock('voic:improve:'.$session->id, 90);

        try {
            $lock->block(60);
        } catch (LockTimeoutException) {
            return $session->refresh()->feedback_notes['coach_report'] ?? [];
        }

        try {
            $session->refresh();
            $report = $session->feedback_notes['coach_report'] ?? [];
            if (($report['summary_source'] ?? null) !== 'pending') {
                return $report;
            }

            $summary = $this->coachSummaryFromModel($session, $session->messages()->orderBy('id')->get()->all(), (string) ($report['language'] ?? 'id'));

            return $this->buildCoachReport($session, (int) $session->duration_seconds, $summary);
        } finally {
            $lock->release();
        }
    }

    /**
     * @param  array{strengths?: list<string>, practice?: list<string>, phrases?: list<string>}|null  $summary  null = the AI's notes come later
     * @return array<string, mixed>
     */
    protected function buildCoachReport(PracticeSession $session, int $durationSeconds, ?array $summary): array
    {
        $state = $session->exam_state;
        $mode = $state['mode'];
        $language = $state['language'];
        $isEn = $language === 'en';
        $messages = $session->messages()->orderBy('id')->get();
        $userMessages = $messages->where('sender', 'user')->values();
        $coachMessages = $messages->where('sender', 'ai')->values();

        $userText = $userMessages->pluck('message')->implode(' ');
        $metrics = $this->analyzer->analyzeAnswer($userText, 0, '', $mode);
        // Typed answers come with no speaking time, so the pace is spoken words over spoken seconds only.
        $spokenMessages = $userMessages->filter(fn (SessionMessage $message) => (int) ($message->meta['duration_seconds'] ?? 0) > 0);
        $speakingSeconds = (int) $spokenMessages->sum(fn (SessionMessage $message) => (int) $message->meta['duration_seconds']);
        $spokenWords = $spokenMessages->count() === $userMessages->count()
            ? $metrics['word_count']
            : $this->analyzer->analyzeAnswer($spokenMessages->pluck('message')->implode(' '), 0, '', $mode)['word_count'];
        $fillers = $metrics['fillers'];
        arsort($fillers);

        $phrases = $this->taughtPhrases($coachMessages->pluck('message')->all());
        $pending = $summary === null;
        $summary ??= [];

        $strengths = $summary['strengths'] ?? [];
        if ($strengths === []) {
            if ($metrics['has_example']) {
                $strengths[] = $isEn ? 'You tell real moments, so it is easy to picture.' : 'Kamu cerita pakai kejadian nyata, jadi gampang kebayang.';
            }
            if (count($metrics['connectors']) >= 2) {
                $strengths[] = $isEn ? 'Your stories flow in a clear order.' : 'Ceritamu runtut dan mudah diikuti.';
            }
            if (count($metrics['domain_terms']) >= 2) {
                $strengths[] = ($isEn ? 'You use fitting terms: ' : 'Kamu memakai istilah yang pas: ').implode(', ', array_slice($metrics['domain_terms'], 0, 3)).'.';
            }
            $strengths[] = $isEn ? 'You kept the conversation going, even when it got hard.' : 'Kamu terus ngobrol dan nggak berhenti walau ada yang susah.';
        }

        $practice = $summary['practice'] ?? [];
        if ($practice === []) {
            if ($metrics['filler_rate'] >= 3) {
                $practice[] = $isEn ? 'Replace fillers ("um", "uh") with a short silent pause.' : 'Ganti kata pengisi ("eh", "ehm") dengan jeda diam sebentar.';
            }
            if (! $metrics['has_numbers']) {
                $practice[] = $isEn ? 'End stories with a measurable result.' : 'Tutup cerita dengan hasil yang terukur, kalau bisa dengan angka.';
            }
            if (! $metrics['has_example']) {
                $practice[] = $isEn ? 'Add one real moment when you tell a story, so it is easy to picture.' : 'Selipkan satu kejadian nyata waktu cerita, biar kebayang.';
            }
            $practice[] = $isEn ? 'Open with your main point in the first sentence.' : 'Sebutkan poin utama di kalimat pertama.';
        }

        $report = [
            'version' => 1,
            'type' => 'coach',
            'mode' => $mode,
            'language' => $language,
            'coach_title' => $this->blueprint->text($this->blueprint->mode($mode)['coach']['title'] ?? '', $language),
            'strengths' => array_slice(array_values(array_unique($strengths)), 0, 3),
            'practice' => array_slice(array_values(array_unique($practice)), 0, 3),
            // Sentences to say are the caller's own: numbers and results they never mentioned are taken out.
            'phrases' => array_slice(array_values(array_unique(array_map(
                fn (string $phrase): string => $this->examiner->withoutInventedClaims($phrase, $userText, $language),
                [...($summary['phrases'] ?? []), ...$phrases],
            ))), 0, 5),
            'stats' => [
                'turns' => $userMessages->count(),
                'total_words' => $metrics['word_count'],
                'speaking_seconds' => $speakingSeconds,
                'spoken_words' => $spokenWords,
                'average_wpm' => $speakingSeconds >= 10 ? (int) round($spokenWords / ($speakingSeconds / 60)) : null,
                'fillers' => $fillers,
                'filler_count' => $metrics['filler_count'],
            ],
            'summary_source' => $pending ? 'pending' : ($summary === [] ? 'rules' : 'ai'),
        ];

        $notes = is_array($session->feedback_notes) ? $session->feedback_notes : [];
        $notes['coach_report'] = $report;
        $notes['pace_wpm'] = $report['stats']['average_wpm'];
        $notes['improvements'] = $report['practice'];
        $notes['strengths'] = $report['strengths'];

        $session->update([
            'duration_seconds' => max($durationSeconds, $speakingSeconds),
            'ai_conclusion' => ($isEn ? 'Coaching session' : 'Sesi coaching').' · '.$report['stats']['turns'].($isEn ? ' turns. Next focus: ' : ' giliran. Fokus berikutnya: ').($report['practice'][0] ?? '-'),
            'feedback_notes' => $notes,
        ]);

        app(UserStudy::class)->record($session, $report);

        return $report;
    }

    /**
     * Example sentences the coach put in quotes, so the candidate can reuse them.
     *
     * @param  list<string>  $coachLines
     * @return list<string>
     */
    protected function taughtPhrases(array $coachLines): array
    {
        $phrases = [];
        foreach ($coachLines as $line) {
            // “…” and "…" pairs only: a closing quote and the next opening one are not a phrase.
            // A straight quote opens before a word and closes after one, so the closing quote of a short
            // quote ("perfeksionis" itu ...) never opens a new one.
            preg_match_all('/“([^“”]{15,220})”|(?<![\p{L}\p{N}])"(?=\S)([^"]{15,220})(?<=\S)"(?![\p{L}\p{N}])/u', (string) $line, $matches, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
            foreach ($matches as $match) {
                [$phrase, $offset] = ($match[1][1] ?? -1) >= 0 ? $match[1] : $match[2];
                $phrase = trim($phrase);
                // The whole tip in quotes ("Btw, bisa juga bilang gini: 'Saya biasanya ...'."): the sentence inside.
                if (preg_match('/:\s*[\'‘]([^\'‘’]{15,})[\'’]\W*$/u', $phrase, $inner)) {
                    $phrase = trim($inner[1]);
                } elseif (preg_match('/^(?:btw|by the way)\b[^:]{0,40}:\s*(.{15,})$/iu', $phrase, $inner)) {
                    // ...or without inner quotes ("btw, bisa juga bilang gini: I discovered an odd sales dip ...").
                    $phrase = trim($inner[1]);
                }
                // An example sentence, not a word to look at ("hindari kata “saya terlalu perfeksionis”").
                $before = mb_strtolower(substr((string) $line, max(0, $offset - 40), min(40, $offset)));
                // A template with gaps ("Kelemahan saya …, jadi …") is not a sentence to reuse as it is.
                // Advice in quotes ("Kalau kamu mau cerita pola aneh, coba mulai dengan konteks...") is not a sentence
                // the caller says (seen in the booth rehearsal, 2026-12-10).
                $advice = preg_match('/^(?:\.{2,}|…)?\s*(?:kalau kamu|jika kamu|coba|cobain|jangan|sebaiknya|usahakan|pastikan|highlight|try|make sure|if you|you (?:could|should|can|might))\b/iu', $phrase);
                if ($advice || str_contains($phrase, '…') || str_contains($phrase, '...') || count(preg_split('/\s+/u', $phrase) ?: []) < 5 || preg_match('/(hindari|jangan|bukan|avoid|instead of|not)\b[^.!?]*$/u', $before)) {
                    continue;
                }
                $phrases[] = $phrase;
            }
        }

        return array_values(array_unique($phrases));
    }

    /**
     * Ask the local model for a short coaching summary; empty array when unavailable.
     *
     * @param  list<SessionMessage>  $messages
     * @return array{strengths?: list<string>, practice?: list<string>, phrases?: list<string>}
     */
    protected function coachSummaryFromModel(PracticeSession $session, array $messages, string $language): array
    {
        // Without the local AI ("online" mode on a laptop without a GPU) the cloud writes the notes, so the
        // report is about this conversation and not only the generic fallback lines.
        $transcript = array_map(fn (SessionMessage $message) => ['role' => $message->sender === 'user' ? 'user' : 'coach', 'content' => $message->message], $messages);
        $fromCloud = fn (): array => array_filter($this->rewriter->coachSummaryWithCloud($transcript, $language));

        if ($this->examiner->onlineFirst() && ($cloud = $fromCloud()) !== []) {
            return $cloud;
        }

        $local = $this->coachSummaryFromLocalModel($session, $messages, $language);

        return $local !== [] || $this->examiner->onlineFirst() ? $local : $fromCloud();
    }

    /**
     * @param  list<SessionMessage>  $messages
     * @return array{strengths?: list<string>, practice?: list<string>, phrases?: list<string>}
     */
    protected function coachSummaryFromLocalModel(PracticeSession $session, array $messages, string $language): array
    {
        try {
            $response = Http::connectTimeout(1.5)->timeout($this->aiTimeout(45))->post(rtrim((string) Config::get('services.ai_service.url', 'http://127.0.0.1:8001'), '/').'/exam/coach-summary', [
                'model' => $this->examiner->ollamaModel(),
                'mode' => $session->exam_mode,
                'role_type' => $this->blueprint->mode($session->exam_mode)['role_type'],
                'language' => $language,
                'transcript' => array_map(fn (SessionMessage $message) => ['role' => $message->sender === 'user' ? 'user' : 'coach', 'content' => $message->message], $messages),
            ]);

            if (! $response->successful()) {
                return [];
            }

            $clean = fn ($items) => array_values(array_filter(array_map(fn ($item) => trim((string) $item), (array) $items), fn ($item) => $item !== '' && mb_strlen($item) <= 240));

            return array_filter([
                'strengths' => $clean($response->json('strengths', [])),
                'practice' => $clean($response->json('practice', [])),
                'phrases' => $clean($response->json('phrases', [])),
            ]);
        } catch (\Throwable $exception) {
            Log::info('Coach summary unavailable: '.$exception->getMessage());

            return [];
        }
    }

    /**
     * Keep a small per-user memory (weak spots, practised modes) on the user profile.
     *
     * @param  array<string, mixed>  $report
     */
    protected function updateLearningProfile(PracticeSession $session, array $report): void
    {
        $user = $session->user;
        if ($user === null) {
            return;
        }

        $profile = $user->getAiLearningProfile();
        $weaknesses = array_values(array_unique([...array_column($report['focus'], 'title'), ...($profile['identified_weaknesses'] ?? [])]));
        $mastered = $profile['mastered_topics'] ?? [];
        if ($report['overall_band'] >= 6.5 && ! in_array($session->scenario_type, $mastered, true)) {
            $mastered[] = $session->scenario_type;
        }

        $user->update(['ai_learning_profile' => array_merge($profile, [
            'total_turns_learned' => (int) ($profile['total_turns_learned'] ?? 0) + (int) $report['stats']['answers'],
            'identified_weaknesses' => array_slice($weaknesses, 0, 5),
            'mastered_topics' => array_slice($mastered, -6),
            'preferred_pace_wpm' => $report['stats']['average_wpm'] ?? ($profile['preferred_pace_wpm'] ?? 120),
            'last_trained_at' => now()->toIso8601String(),
        ])]);
    }

    /**
     * Analyze and score one answer.
     *
     * @return array<string, mixed>
     */
    protected function assessAnswer(SessionMessage $message, string $mode, string $language, int $index): array
    {
        $meta = $message->meta ?? [];
        $question = (string) ($meta['question'] ?? '');
        $metrics = $this->analyzer->analyzeAnswer($message->message, (int) ($meta['duration_seconds'] ?? 0), $question, $mode);
        $facial = is_array($message->facial_status) ? $message->facial_status : null;
        // Only the cue card talk itself is held to the long-turn length, not the follow-up question after it.
        $longTurn = isset($meta['kind']) ? $meta['kind'] === 'long_turn' : null;
        $scores = $this->analyzer->scoreAnswer($metrics, (int) $message->exam_part, $facial, $longTurn);

        return [
            'index' => $index + 1,
            'message_id' => $message->id,
            'has_recording' => isset($meta['recording']),
            'part' => (int) $message->exam_part,
            'kind' => $meta['kind'] ?? 'answer',
            'question' => $this->questionOnly($question),
            'answer' => $message->message,
            'metrics' => $metrics,
            'scores' => $scores,
            'band' => $this->analyzer->toBand(array_sum($scores) / count($scores)),
            'notes' => $this->answerNotes($metrics, (int) $message->exam_part, SpeakingAnalyzer::targetWords((int) $message->exam_part, $longTurn), $mode, $language),
            'improved' => null,
            'improved_source' => null,
        ];
    }

    /**
     * Keep only the question sentence(s) from an examiner turn.
     */
    protected function questionOnly(string $text): string
    {
        $sentences = preg_split('/(?<=[.!?])\s+/u', trim($text)) ?: [];
        $questions = array_values(array_filter($sentences, fn ($sentence) => str_ends_with(trim($sentence), '?')));

        if ($questions !== []) {
            return implode(' ', array_slice($questions, -2));
        }

        return implode(' ', array_slice($sentences, -1));
    }

    /**
     * Concrete, transcript-based notes for one answer.
     *
     * @param  array<string, mixed>  $metrics
     * @return list<array{type: string, text: string}>
     */
    protected function answerNotes(array $metrics, int $part, int $target, string $mode, string $language): array
    {
        $isEn = $language === 'en';
        $notes = [];

        if ($metrics['word_count'] < $target * 0.5) {
            $notes[] = ['type' => 'warn', 'text' => $isEn
                ? "Only {$metrics['word_count']} words. Aim for around {$target} so you can give a reason and an example."
                : "Hanya {$metrics['word_count']} kata. Targetkan sekitar {$target} kata agar sempat memberi alasan dan contoh."];
        }

        if ($metrics['filler_count'] >= 2) {
            $list = implode(', ', array_map(fn ($word, $count) => "\"{$word}\" ×{$count}", array_keys($metrics['fillers']), $metrics['fillers']));
            $notes[] = ['type' => 'warn', 'text' => ($isEn ? 'Filler words: ' : 'Kata pengisi: ').$list.($isEn ? '. Pause silently instead.' : '. Lebih baik diam sejenak daripada mengisi jeda.')];
        }

        if ($metrics['wpm'] !== null && $metrics['wpm'] > SpeakingAnalyzer::PACE_MAX) {
            $notes[] = ['type' => 'warn', 'text' => $isEn ? "Fast pace ({$metrics['wpm']} wpm). Slow down on key points." : "Tempo cepat ({$metrics['wpm']} kata/menit). Pelankan di poin penting."];
        } elseif ($metrics['wpm'] !== null && $metrics['wpm'] < SpeakingAnalyzer::PACE_MIN && $metrics['word_count'] >= 15) {
            $notes[] = ['type' => 'warn', 'text' => $isEn ? "Slow pace ({$metrics['wpm']} wpm) with long pauses." : "Tempo lambat ({$metrics['wpm']} kata/menit), banyak jeda panjang."];
        }

        if (! $metrics['has_example'] && $metrics['word_count'] >= 10) {
            $notes[] = ['type' => 'tip', 'text' => $isEn ? 'Add a concrete example to make it believable.' : 'Tambahkan contoh konkret supaya lebih meyakinkan.'];
        }

        if (! $metrics['has_numbers'] && in_array($mode, ['pitching', 'wawancara', 'sidang'], true) && $part !== 1) {
            $notes[] = ['type' => 'tip', 'text' => match ($mode) {
                'pitching' => $isEn ? 'Investors want numbers: users, revenue, CAC, retention.' : 'Investor butuh angka: jumlah pengguna, pendapatan, CAC, retensi.',
                'sidang' => $isEn ? 'Quote your results (accuracy, sample size, significance).' : 'Sebutkan hasil terukur (akurasi, jumlah sampel, signifikansi).',
                default => $isEn ? 'Quantify the result (time saved, % growth, team size).' : 'Ukur hasilnya (waktu yang dihemat, % peningkatan, ukuran tim).',
            }];
        }

        if (count($metrics['connectors']) >= 2) {
            $notes[] = ['type' => 'good', 'text' => ($isEn ? 'Good linking words: ' : 'Kata penghubung bagus: ').implode(', ', array_slice($metrics['connectors'], 0, 4)).'.'];
        }

        if (count($metrics['domain_terms']) >= 2) {
            $notes[] = ['type' => 'good', 'text' => ($isEn ? 'Relevant terms used: ' : 'Istilah relevan: ').implode(', ', array_slice($metrics['domain_terms'], 0, 5)).'.'];
        }

        return $notes;
    }

    /**
     * Average the four criteria across answers, weighting the long turn double.
     *
     * @param  list<array<string, mixed>>  $items
     * @return array<string, array{label: string, band: float, description: string}>
     */
    protected function aggregateCriteria(array $items, string $language, bool $hasCamera = true): array
    {
        $isEn = $language === 'en';
        $deliveryDescription = $hasCamera
            ? ($isEn ? 'Eye contact, composure and steady pace.' : 'Kontak mata, ketenangan, dan tempo stabil.')
            : ($isEn ? 'Estimated from pace only, turn the camera on for eye contact.' : 'Estimasi dari tempo saja, nyalakan kamera untuk mengukur kontak mata.');
        $labels = [
            'fluency' => [$isEn ? 'Fluency & Coherence' : 'Kelancaran & Alur', $isEn ? 'Pace, fillers and how well ideas connect.' : 'Tempo, kata pengisi, dan keterhubungan ide.'],
            'vocabulary' => [$isEn ? 'Vocabulary' : 'Kosakata & Istilah', $isEn ? 'Word variety and field-specific terms.' : 'Variasi kata dan istilah sesuai bidang.'],
            'structure' => [$isEn ? 'Content & Structure' : 'Isi & Struktur', $isEn ? 'Relevance, framework, examples and evidence.' : 'Relevansi, kerangka jawaban, contoh, dan bukti.'],
            'delivery' => [$isEn ? 'Delivery & Presence' : 'Delivery & Kepercayaan Diri', $deliveryDescription],
        ];

        $result = [];
        foreach (self::CRITERIA as $key) {
            $sum = 0.0;
            $weight = 0.0;
            foreach ($items as $item) {
                $itemWeight = $item['part'] === 2 ? 2.0 : 1.0;
                $sum += $item['scores'][$key] * $itemWeight;
                $weight += $itemWeight;
            }

            $result[$key] = [
                'label' => $labels[$key][0],
                'band' => $weight > 0 ? $this->analyzer->toBand($sum / $weight) : 0.0,
                'description' => $labels[$key][1],
            ];
        }

        return $result;
    }

    /**
     * The three weakest answers get a stronger version. For now they show the answer framework and wait
     * ("pending") for completeImprovements() to write the real one.
     *
     * @param  list<array<string, mixed>>  $items
     * @return list<array<string, mixed>>
     */
    protected function markPendingImprovements(array $items, string $mode, string $language): array
    {
        $order = array_keys($items);
        usort($order, fn ($a, $b) => $items[$a]['band'] <=> $items[$b]['band']);

        foreach (array_slice($order, 0, 3) as $key) {
            $items[$key]['improved'] = $this->frameworkTemplate($mode, $items[$key]['part'], $language);
            $items[$key]['improved_source'] = 'pending';
        }

        return $items;
    }

    /**
     * Write the stronger versions the report is still waiting for, save them and return the report's answers.
     * One request at a time per session: a second one (another tab) waits for the first and reads its result.
     *
     * @return list<array<string, mixed>>
     */
    public function completeImprovements(PracticeSession $session): array
    {
        $lock = Cache::lock('voic:improve:'.$session->id, 90);

        try {
            $lock->block(60);
        } catch (LockTimeoutException) {
            return $session->refresh()->feedback_notes['exam_report']['answers'] ?? [];
        }

        try {
            $session->refresh();
            $notes = $session->feedback_notes ?? [];
            $report = $notes['exam_report'] ?? null;
            if (! is_array($report)) {
                return [];
            }

            $pending = array_keys(array_filter($report['answers'], fn ($item) => ($item['improved_source'] ?? null) === 'pending'));
            if ($pending === []) {
                return $report['answers'];
            }

            $improved = $this->rewriteAnswers($report['answers'], $pending, (string) $session->exam_mode, (string) ($report['language'] ?? 'id'), $session->exam_state['topic'] ?? null);
            foreach ($pending as $key) {
                if (isset($improved[$key])) {
                    $report['answers'][$key]['improved'] = $improved[$key];
                }
                $report['answers'][$key]['improved_source'] = isset($improved[$key]) ? 'ai' : 'framework';
            }

            $notes['exam_report'] = $report;
            $session->forceFill(['feedback_notes' => $notes])->save();

            return $report['answers'];
        } finally {
            $lock->release();
        }
    }

    /**
     * Stronger versions of the given answers: the cloud and/or the local model, whichever is set up first.
     *
     * @param  list<array<string, mixed>>  $items
     * @param  list<int>  $targets
     * @return array<int, string>
     */
    protected function rewriteAnswers(array $items, array $targets, string $mode, string $language, ?string $topic): array
    {
        if ($targets === []) {
            return [];
        }

        $improved = [];
        $roleType = $this->blueprint->mode($mode)['role_type'];
        // The cloud writes a stronger version when the local AI cannot ("online" mode on a laptop without a GPU):
        // without it the report only shows a generic framework, not the candidate's own answer made better.
        $fromCloud = function () use (&$improved, $targets, $items, $roleType, $language): void {
            $missing = array_values(array_filter($targets, fn ($key) => ! isset($improved[$key])));
            if ($missing === []) {
                return;
            }
            // All of them in one request; any the model skipped are asked one by one below.
            $batch = $this->rewriter->improveManyWithCloud(
                array_combine($missing, array_map(fn ($key) => ['question' => (string) $items[$key]['question'], 'answer' => (string) $items[$key]['answer']], $missing)),
                $roleType,
                $language,
            );
            if ($batch === null) {
                return; // The cloud did not answer at all (quota, network): no point asking again per answer.
            }
            $improved += $batch;
            foreach ($targets as $key) {
                if (isset($improved[$key])) {
                    continue;
                }
                $text = $this->rewriter->improveWithCloud((string) $items[$key]['question'], (string) $items[$key]['answer'], $roleType, $language);
                if ($text === null) {
                    return; // No cloud (or it failed): do not wait for the other answers too.
                }
                $improved[$key] = $text;
            }
        };

        if ($this->examiner->onlineFirst()) {
            $fromCloud();
        }

        $remaining = array_values(array_filter($targets, fn ($key) => ! isset($improved[$key])));
        $baseUrl = (string) Config::get('services.ai_service.url', 'http://127.0.0.1:8001');

        try {
            $response = $remaining === [] ? null : Http::connectTimeout(1.5)->timeout($this->aiTimeout(30))->post("{$baseUrl}/exam/improve", [
                'model' => $this->examiner->ollamaModel(),
                'mode' => $mode,
                'role_type' => $roleType,
                'language' => $language,
                'topic' => $topic,
                'items' => array_map(fn ($key) => [
                    'key' => $key,
                    'question' => $items[$key]['question'],
                    'answer' => $items[$key]['answer'],
                ], $remaining),
            ]);

            if ($response?->successful()) {
                foreach ((array) $response->json('items', []) as $row) {
                    // Same clean-up as the cloud rewrite (no "Situasi:" labels, a sensible length).
                    $text = $this->rewriter->tidyImproved((string) ($row['improved'] ?? ''));
                    if (isset($row['key']) && $text !== null) {
                        $improved[(int) $row['key']] = $text;
                    }
                }
            }
        } catch (\Throwable $exception) {
            Log::info('Local improve endpoint unavailable: '.$exception->getMessage());
        }

        if (! $this->examiner->onlineFirst()) {
            $fromCloud();
        }

        return $improved;
    }

    /**
     * Answer framework shown when no model can rewrite the answer.
     */
    protected function frameworkTemplate(string $mode, int $part, string $language): string
    {
        $isEn = $language === 'en';

        return match ($mode) {
            'wawancara' => $isEn
                ? 'Use STAR: "At [place], we faced [situation]. My job was [task]. I [2 concrete actions]. As a result, [measurable result], and I learned [lesson]."'
                : 'Pakai STAR: "Waktu di [tempat], kami menghadapi [situasi]. Tugas saya [tanggung jawab]. Saya lalu [2 tindakan konkret]. Hasilnya [dampak terukur], dan saya belajar [pelajaran]."',
            'sidang' => $isEn
                ? 'Answer as: claim → reason → evidence → limitation. "I chose [method] because [reason]. This is supported by [data/result]. Its limitation is [x], which I handled by [y]."'
                : 'Jawab dengan pola klaim → alasan → bukti → batasan. "Saya memilih [metode] karena [alasan]. Ini didukung oleh [data/hasil]. Keterbatasannya [x], yang saya tangani dengan [y]."',
            default => $isEn
                ? 'Lead with the number: "Today we have [metric]. That matters because [insight]. Compared to [competitor], we win on [edge]. Next we will [milestone]."'
                : 'Buka dengan angka: "Saat ini kami punya [metrik]. Ini penting karena [insight]. Dibanding [kompetitor], kami unggul di [keunggulan]. Berikutnya kami akan [milestone]."',
        };
    }

    /**
     * @param  array<string, array{label: string, band: float, description: string}>  $criteria
     * @return list<string>
     */
    protected function strengths(array $criteria, string $language, bool $hasCamera = true): array
    {
        // Without camera data, delivery is only an estimate, so it is never claimed as a strength.
        $sorted = $hasCamera ? $criteria : array_diff_key($criteria, ['delivery' => true]);
        uasort($sorted, fn ($a, $b) => $b['band'] <=> $a['band']);

        return array_values(array_map(
            fn ($criterion) => ($language === 'en' ? 'Strongest: ' : 'Terkuat: ').$criterion['label'].' ('.number_format($criterion['band'], 1).')',
            array_slice($sorted, 0, 2)
        ));
    }

    /**
     * The two weakest criteria with an actionable drill each.
     *
     * @param  array<string, array{label: string, band: float, description: string}>  $criteria
     * @param  list<array<string, mixed>>  $items
     * @return list<array{criterion: string, title: string, drill: string}>
     */
    protected function focusAreas(array $criteria, array $items, string $language): array
    {
        $isEn = $language === 'en';
        $sorted = $criteria;
        uasort($sorted, fn ($a, $b) => $a['band'] <=> $b['band']);

        $drills = [
            'fluency' => $isEn
                ? 'Record a 60-second answer, count your fillers, then redo it replacing each filler with a silent pause.'
                : 'Rekam jawaban 60 detik, hitung kata pengisinya, lalu ulangi dengan mengganti setiap "eh" menjadi jeda diam.',
            'vocabulary' => $isEn
                ? 'Write 10 key terms for your field and use at least 3 of them in every answer.'
                : 'Tulis 10 istilah kunci bidangmu dan pakai minimal 3 di setiap jawaban.',
            'structure' => $isEn
                ? 'Answer every question in three beats: direct answer, reason, concrete example with a number.'
                : 'Jawab setiap pertanyaan dalam tiga ketukan: jawaban langsung, alasan, contoh konkret dengan angka.',
            'delivery' => $isEn
                ? 'Put a sticker next to your camera and keep your eyes on it while you speak.'
                : 'Tempel stiker di samping kamera dan arahkan pandangan ke situ selama berbicara.',
        ];

        return array_values(array_map(
            fn ($key) => ['criterion' => $key, 'title' => $criteria[$key]['label'], 'drill' => $drills[$key]],
            array_slice(array_keys($sorted), 0, 2)
        ));
    }

    /**
     * Average of one camera metric (eye_contact, tension, ...) over the answers that have it.
     *
     * @param  list<SessionMessage>  $answers
     */
    protected function averageFacial(array $answers, string $key): ?int
    {
        $values = array_values(array_filter(array_map(
            fn (SessionMessage $message) => is_array($message->facial_status) && isset($message->facial_status[$key]) ? (float) $message->facial_status[$key] : null,
            $answers
        ), fn ($value) => $value !== null));

        return $values === [] ? null : (int) round(array_sum($values) / count($values));
    }

    protected function levelLabel(float $band, string $language): string
    {
        $isEn = $language === 'en';

        return match (true) {
            $band >= 8.0 => $isEn ? 'Excellent' : 'Sangat Siap',
            $band >= 6.5 => $isEn ? 'Good' : 'Siap',
            $band >= 5.0 => $isEn ? 'Developing' : 'Berkembang',
            default => $isEn ? 'Needs practice' : 'Perlu Latihan',
        };
    }

    /**
     * One-paragraph summary saved as the session conclusion.
     *
     * @param  array<string, mixed>  $report
     */
    protected function summary(array $report, string $language): string
    {
        $band = number_format($report['overall_band'], 1);
        $focus = $report['focus'][0]['title'] ?? null;
        $strong = $report['strengths'][0] ?? null;

        if ($language === 'en') {
            return trim("Overall band {$band} ({$report['level']}) from {$report['stats']['answers']} answers. ".($strong ? "{$strong}. " : '').($focus ? "Main focus for next practice: {$focus}." : ''));
        }

        return trim("Band keseluruhan {$band} ({$report['level']}) dari {$report['stats']['answers']} jawaban. ".($strong ? "{$strong}. " : '').($focus ? "Fokus latihan berikutnya: {$focus}." : ''));
    }
}
