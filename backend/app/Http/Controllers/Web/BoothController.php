<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\PracticeSession;
use App\Models\SessionMessage;
use App\Services\Exam\ExamBlueprint;
use App\Services\Exam\ExaminerService;
use App\Services\PublicUrl;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Operator tools for the exhibition booth: AI status, today's numbers, a
 * leaderboard for a second screen, and a one-click reset between visitors.
 */
class BoothController extends Controller
{
    public function __construct(protected ExamBlueprint $blueprint) {}

    /**
     * Operator dashboard (or the PIN form).
     */
    public function index(Request $request, ExaminerService $examiner): View
    {
        if (! $this->unlocked($request)) {
            return view('booth.unlock', ['enabled' => $this->pin() !== null]);
        }

        $today = PracticeSession::query()->takenByPeople()->whereNotNull('exam_mode')->whereDate('created_at', today())->get();
        // Hung-up calls (a coach report) and finished API exams alike: the website only makes calls since 2026-12-02,
        // so counting exam reports alone left the booth stats at 0 all day.
        $finished = $today->filter(fn (PracticeSession $session) => $session->hasReport());

        return view('booth.index', [
            'status' => $examiner->availability(),
            'stats' => [
                'started' => $today->count(),
                'finished' => $finished->count(),
                'minutes' => (int) round($finished->sum('duration_seconds') / 60),
            ],
            'callers' => $this->callers($finished),
            'startUrl' => PublicUrl::to('latihan'),
            'phoneReachable' => PublicUrl::reachableFromPhone(),
        ]);
    }

    /**
     * Full-screen board for a second monitor (auto-refreshes): who already took a call today, no scores.
     */
    public function board(Request $request): View|RedirectResponse
    {
        if (! $this->unlocked($request)) {
            return redirect()->route('booth.index');
        }

        $finished = PracticeSession::query()->takenByPeople()->whereNotNull('exam_mode')->whereDate('created_at', today())->get()
            ->filter(fn (PracticeSession $session) => $session->hasReport());

        return view('booth.board', [
            'callers' => $this->callers($finished, 10),
            // People, not calls: someone who called twice is one line on the board and one in the headline.
            'count' => $this->people($finished)->count(),
            'startUrl' => PublicUrl::to('latihan'),
            'phoneReachable' => PublicUrl::reachableFromPhone(),
        ]);
    }

    /**
     * Public welcome screen for the booth laptop: an examiner "calling in" on a loop.
     * Shows no personal data, only how many people finished a call today (as on the board).
     */
    public function attract(): View
    {
        $finished = PracticeSession::query()->takenByPeople()->whereNotNull('exam_mode')->whereDate('created_at', today())->get()
            ->filter(fn (PracticeSession $session) => $session->hasReport());

        return view('booth.attract', [
            'modes' => $this->blueprint->modes(),
            'today' => $this->people($finished)->count(),
            'startUrl' => PublicUrl::to('latihan'),
            'phoneReachable' => PublicUrl::reachableFromPhone(),
        ]);
    }

    /**
     * Online/offline status for the operator chip on the booth screens.
     */
    public function status(ExaminerService $examiner): JsonResponse
    {
        return response()->json($examiner->connectivity());
    }

    /**
     * Who actually answered the visitors in the last 15 minutes (cloud, the laptop's model, or the offline
     * composer) and how often the free cloud quota was full: settings say what should happen, this says what did.
     * Operator only; counts, no visitor data.
     */
    public function health(Request $request, ExaminerService $examiner): JsonResponse
    {
        abort_unless($this->unlocked($request), 403);

        $groups = ['cloud_llm' => 'cloud', 'openrouter' => 'cloud', 'ollama_cloud' => 'cloud', 'local_llm' => 'local', 'offline_composer' => 'composer'];
        $counts = ['cloud' => 0, 'local' => 0, 'composer' => 0];
        SessionMessage::query()
            ->where('sender', 'ai')
            ->where('created_at', '>=', now()->subMinutes(15))
            ->get(['meta'])
            ->each(function (SessionMessage $message) use ($groups, &$counts) {
                $group = $groups[$message->meta['engine'] ?? ''] ?? null;
                if ($group !== null) {
                    $counts[$group]++;
                }
            });

        $total = array_sum($counts);
        $quotaFull = ExaminerService::quotaFullCount(10);
        $connectivity = $examiner->connectivity();
        $composerShare = $total > 0 ? $counts['composer'] / $total : 0;
        $dailyFull = ExaminerService::dailyQuotaFull();
        $main = (string) config('services.groq.model', 'openai/gpt-oss-120b');

        // Red: visitors mostly get the fallback. Amber: it happens now and then, or the quota is getting tight.
        $level = match (true) {
            $total >= 4 && $composerShare > 0.5, ! $connectivity['internet'] && $counts['local'] === 0 && $total > 0 => 'red',
            $composerShare >= 0.2 || $counts['local'] > 0 || $quotaFull >= 5 || $dailyFull !== [] || ! ExaminerService::cloudConfigured() => 'amber',
            default => 'green',
        };

        return response()->json([
            'level' => $level,
            'turns' => $counts + ['total' => $total],
            'quota_full' => $quotaFull,
            'daily_full' => array_keys($dailyFull),
            'internet' => $connectivity['internet'],
            'advice' => match (true) {
                ! $connectivity['internet'] => 'Internet putus: penguji memakai AI lokal (lambat) atau jawaban cadangan. Cek Wi-Fi atau pakai hotspot HP.',
                isset($dailyFull[$main]) => 'Kuota harian gratis '.$main.' habis (sampai ±'.Carbon::parse($dailyFull[$main])->format('H:i').'): lawan bicara dijawab model cadangan yang kurang luwes. Aktifkan paket berbayar Groq (Developer) atau ganti GROQ_API_KEY dengan akun lain.',
                $level === 'red' && $quotaFull > 0 => 'Kuota AI cloud gratis penuh: sebagian besar giliran dijawab cadangan. Beri jeda antar pengunjung beberapa menit.',
                ! ExaminerService::cloudConfigured() => 'Kunci AI cloud belum diisi (GROQ_API_KEY kosong): lawan bicara memakai AI lokal yang lambat atau jawaban cadangan yang lebih kaku. Isi GROQ_API_KEY di backend/.env, lalu jalankan ulang VOIC.',
                $quotaFull >= 5 => 'Kuota cloud mulai penuh ('.$quotaFull.'x dalam 10 menit). Masih tertangani model cadangan, tapi jangan tambah pengunjung bersamaan.',
                $counts['local'] > 0 => 'Sebagian giliran dijawab AI lokal (lebih lambat). Biasanya karena cloud sempat tidak bisa dihubungi.',
                $level === 'red' => 'Sebagian besar giliran dijawab jawaban cadangan: AI cloud dan AI lokal tidak menjawab. Jalankan php artisan voic:doctor untuk melihat penyebabnya.',
                default => null,
            },
        ]);
    }

    /**
     * A visitor picks up the call: forget the previous visitor, then go to that examiner's setup.
     */
    public function pickUp(Request $request): RedirectResponse
    {
        $mode = (string) $request->input('mode');
        abort_unless(array_key_exists($mode, config('exam.modes')), 404);

        $this->forgetVisitor($request);

        return redirect()->route('exam.setup', $mode);
    }

    /**
     * Check the PIN.
     */
    public function unlock(Request $request): RedirectResponse
    {
        $request->validate(['pin' => ['required', 'string', 'max:32']]);
        $pin = $this->pin();

        if ($pin === null || ! hash_equals($pin, (string) $request->input('pin'))) {
            return back()->withErrors(['pin' => 'PIN salah.']);
        }

        $request->session()->put('booth_unlocked', true);

        return redirect()->route('booth.index');
    }

    /**
     * Clear the current visitor's guest session so the next person starts fresh.
     */
    public function nextVisitor(Request $request): RedirectResponse
    {
        abort_unless($this->unlocked($request), 403);

        $this->forgetVisitor($request);

        return redirect()->route('exam.index')->with('status', 'Siap untuk pengunjung berikutnya!');
    }

    /**
     * Drop the guest's access to their session so the next visitor cannot open it.
     */
    protected function forgetVisitor(Request $request): void
    {
        $request->session()->forget(['active_guest_session_id', 'guest_session_token', 'pending_claim_session_id', 'guest_name', 'guest_institution', 'study_code']);
    }

    /**
     * Lock the operator page again.
     */
    public function lock(Request $request): RedirectResponse
    {
        $request->session()->forget('booth_unlocked');

        return redirect()->route('booth.index');
    }

    /**
     * Whether this browser entered the operator PIN.
     */
    public static function isUnlocked(Request $request): bool
    {
        return (bool) $request->session()->get('booth_unlocked', false);
    }

    protected function unlocked(Request $request): bool
    {
        return $this->pin() !== null && self::isUnlocked($request);
    }

    protected function pin(): ?string
    {
        $pin = trim((string) config('exam.booth_pin', ''));

        return $pin === '' ? null : $pin;
    }

    /**
     * One call per person (their latest), newest first. An account counts as one person; a guest by full name and
     * campus; unnamed visitors are never merged.
     *
     * @param  Collection<int, PracticeSession>  $sessions
     * @return Collection<int, PracticeSession>
     */
    protected function people(Collection $sessions): Collection
    {
        return $sessions
            ->sortByDesc(fn (PracticeSession $session) => $session->created_at->getTimestamp() * 100000 + $session->id)
            ->unique(function (PracticeSession $session) {
                if ($session->user_id !== null) {
                    return 'user:'.$session->user_id;
                }
                $name = mb_strtolower(trim((string) ($session->feedback_notes['guest_name'] ?? '')));

                return $name === '' || $name === 'pengunjung'
                    ? 'session:'.$session->id
                    : 'guest:'.$name.'|'.mb_strtolower(trim((string) ($session->feedback_notes['campus'] ?? '')));
            });
    }

    /**
     * Today's calls, newest first, one line per person (their latest call); only first names are shown on screen.
     * A call, not an exam: no score is shown or ranked.
     *
     * @param  Collection<int, PracticeSession>  $finished
     * @return list<array{name: string, callee: string, minutes: int, time: string}>
     */
    protected function callers(Collection $finished, int $limit = 8): array
    {
        return $this->people($finished)
            ->take($limit)
            ->map(function (PracticeSession $session) {
                $examiner = $this->blueprint->mode($session->exam_mode)['examiner'] ?? [];

                return [
                    'name' => Str::ucfirst((string) Str::of($session->getParticipantName())->explode(' ')->first()) ?: 'Pengunjung',
                    'callee' => $this->blueprint->text($examiner['role'] ?? $examiner['name'] ?? '', 'id'),
                    'minutes' => max(1, (int) round(((int) $session->duration_seconds) / 60)),
                    'time' => $session->created_at->format('H:i'),
                ];
            })
            ->values()
            ->all();
    }
}
