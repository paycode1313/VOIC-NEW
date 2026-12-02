<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Exam\ExamBlueprint;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    /**
     * Personal overview of the calls: how much was said, the sentences picked up along the way, who to call
     * next, and recent calls. No scores: a call is practice, not a test.
     */
    public function __invoke(Request $request, ExamBlueprint $blueprint): View
    {
        $user = $request->user();
        $sessions = $user->practiceSessions();

        $totalSessions = (clone $sessions)->count();
        $lastMode = (clone $sessions)->whereNotNull('exam_mode')->latest()->value('exam_mode') ?? $this->modeForGoal($user->onboarding_goal);

        return view('dashboard', [
            'totalSessions' => $totalSessions,
            'wordsSpoken' => $this->wordsSpoken($user),
            'phrases' => $this->recentPhrases($user),
            'totalDurationSeconds' => (int) (clone $sessions)->sum('duration_seconds'),
            'recentSessions' => (clone $sessions)->latest()->take(6)->get(),
            'streakData' => $user->getStreakData(),
            'modes' => $blueprint->modes(),
            'blueprint' => $blueprint,
            'nextMode' => $lastMode,
        ]);
    }

    /**
     * Words the user said across all calls (and older mock exams), from the notes written after each one.
     */
    protected function wordsSpoken(User $user): int
    {
        return (int) $user->practiceSessions()->get(['feedback_notes'])->sum(fn ($session) => (int) (
            $session->feedback_notes['coach_report']['stats']['total_words']
            ?? $session->feedback_notes['exam_report']['stats']['total_words']
            ?? 0
        ));
    }

    /**
     * The latest sentences the examiner taught during calls ("bisa juga bilang gini: ..."), newest first.
     *
     * @return list<string>
     */
    protected function recentPhrases(User $user, int $limit = 6): array
    {
        return $user->practiceSessions()->latest()->take(20)->get(['feedback_notes'])
            ->flatMap(fn ($session) => (array) ($session->feedback_notes['coach_report']['phrases'] ?? []))
            ->filter(fn ($phrase) => is_string($phrase) && trim($phrase) !== '')
            ->unique()->take($limit)->values()->all();
    }

    /**
     * Map the onboarding goal to an exam mode.
     */
    protected function modeForGoal(?string $goal): string
    {
        return match ($goal) {
            'wawancara_kerja' => 'wawancara',
            'pitching_startup' => 'pitching',
            default => 'sidang',
        };
    }
}
