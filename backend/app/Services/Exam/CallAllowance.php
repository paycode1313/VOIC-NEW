<?php

namespace App\Services\Exam;

use App\Models\PracticeSession;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Config;

/**
 * Call minutes per person per day (config exam.daily_call_minutes): counted per account, or per IP address
 * for guests (behind the Cloudflare tunnel the visitor's own address, see trustProxies). Calls are capped at
 * exam.coach_minutes each; this stops someone from starting call after call on the AI quota. The booth
 * laptop itself (requests from 127.0.0.1) is not limited: every visitor there shares it.
 */
class CallAllowance
{
    /** Below this many seconds left, a new call is not worth starting. */
    public const MIN_CALL_SECONDS = 60;

    public function dailySeconds(): int
    {
        return max(0, (int) Config::get('exam.daily_call_minutes', 30)) * 60;
    }

    /**
     * Seconds of calls left today for whoever sent the request, or null when there is no limit for them.
     */
    public function remainingSeconds(Request $request): ?int
    {
        $daily = $this->dailySeconds();
        if ($daily === 0 || ($request->user() === null && $this->isLocal($request))) {
            return null;
        }

        return max(0, $daily - $this->usedSeconds($request));
    }

    /**
     * Seconds spent in calls today: from each call's start to its end (or now, while it runs), never more
     * than that call's own limit.
     */
    public function usedSeconds(Request $request): int
    {
        $query = PracticeSession::query()->where('created_at', '>=', now()->startOfDay())->whereNotNull('exam_state');
        $user = $request->user();
        $user ? $query->where('user_id', $user->id) : $query->whereNull('user_id')->where('feedback_notes->guest_ip', $request->ip());

        return (int) $query->get(['id', 'exam_state', 'created_at', 'updated_at'])->sum(function (PracticeSession $session): int {
            $state = $session->exam_state ?? [];
            $start = (int) ($state['started_at'] ?? $session->created_at->timestamp);
            $end = ($state['phase'] ?? null) === ExamFlowService::PHASE_COMPLETED ? $session->updated_at->timestamp : now()->timestamp;
            $cap = (int) ($state['limit_seconds'] ?? max(60, (int) Config::get('exam.coach_minutes', 10) * 60));

            return max(0, min($end - $start, $cap));
        });
    }

    /**
     * The length of the next call: the usual limit, or less when less is left today.
     */
    public function callSeconds(?int $remaining): int
    {
        $usual = max(60, (int) Config::get('exam.coach_minutes', 10) * 60);

        return $remaining === null ? $usual : min($usual, $remaining);
    }

    public function message(string $language): string
    {
        $minutes = intdiv($this->dailySeconds(), 60);

        return $language === 'en'
            ? "You've used today's {$minutes} minutes of calls. Come back tomorrow for more!"
            : "Jatah {$minutes} menit panggilan hari ini sudah habis. Besok ngobrol lagi ya!";
    }

    protected function isLocal(Request $request): bool
    {
        return in_array($request->ip(), ['127.0.0.1', '::1'], true);
    }
}
