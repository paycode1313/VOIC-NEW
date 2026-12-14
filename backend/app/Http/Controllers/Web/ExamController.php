<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Http\Requests\ExamAnswerRequest;
use App\Http\Requests\ExamStreamAnswerRequest;
use App\Http\Requests\StartExamRequest;
use App\Models\AiRole;
use App\Models\PracticeSession;
use App\Models\SessionMessage;
use App\Models\StudySurvey;
use App\Services\Exam\CallAllowance;
use App\Services\Exam\ExamBlueprint;
use App\Services\Exam\ExamFlowService;
use App\Services\Exam\ExaminerService;
use App\Services\Exam\ExaminerVoice;
use App\Services\Exam\ExamProgressService;
use App\Services\Exam\ExamReportService;
use App\Services\PublicUrl;
use App\Services\Study\UserStudy;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExamController extends Controller
{
    public function __construct(protected ExamBlueprint $blueprint) {}

    /**
     * Show the practice mode picker.
     */
    public function index(Request $request): View
    {
        $this->rememberStudyCode($request);
        $language = $this->language($request);

        $recent = $request->user()
            ? $request->user()->practiceSessions()->whereNotNull('exam_mode')->latest()->take(4)->get()
            : collect();

        return view('exam.index', [
            'modes' => $this->blueprint->modes(),
            'blueprint' => $this->blueprint,
            'language' => $language,
            'recentSessions' => $recent,
        ]);
    }

    /**
     * Show the setup screen for one mode.
     */
    public function setup(Request $request, string $mode): View
    {
        abort_unless($this->blueprint->hasMode($mode), 404);
        $this->rememberStudyCode($request);

        // Every session from here is a call with the examiner in its role (a coaching conversation): no mock exam,
        // no parts to pick. The API still starts the mock exam for clients that ask for it.
        return view('exam.setup', [
            'modeKey' => $mode,
            'mode' => $this->blueprint->mode($mode),
            'blueprint' => $this->blueprint,
            'language' => $this->language($request),
        ]);
    }

    /**
     * Invitation links for the user trial (/latihan?kode=P07, see voic:study-links): remember the
     * participant code, so the participant never has to type it.
     */
    protected function rememberStudyCode(Request $request): void
    {
        $code = UserStudy::normalizeCode($request->query('kode'));
        if ($code !== null) {
            $request->session()->put('study_code', $code);
        }
    }

    /**
     * Create the session and open the exam room.
     */
    public function start(StartExamRequest $request, string $mode, ExamFlowService $flow, CallAllowance $allowance): RedirectResponse
    {
        abort_unless($this->blueprint->hasMode($mode), 404);

        $definition = $this->blueprint->mode($mode);
        $language = $request->validated('language') ?? 'id';

        // Today's call minutes (per account, or per IP for guests) are used up.
        // A guest's minutes are counted per browser: a first visit gets a new id (kept for a year).
        $device = $request->user() ? null : ($allowance->deviceId($request) ?? Str::random(32));
        if ($device !== null) {
            Cookie::queue(CallAllowance::DEVICE_COOKIE, $device, 60 * 24 * 365);
        }
        $remaining = $allowance->remainingSeconds($request, $device);
        if ($remaining !== null && $remaining < CallAllowance::MIN_CALL_SECONDS) {
            return back()->withInput()->withErrors(['quota' => $allowance->message($language)]);
        }
        $topic = $request->filled('topic') ? trim((string) $request->validated('topic')) : null;
        $user = $request->user();

        $notes = [
            'language' => $language,
            'context_material' => $request->validated('context_material'),
            'topic' => $topic,
            // Campus (or school/company): the examiner greets the candidate with name and campus.
            'campus' => $request->filled('campus') ? trim((string) $request->validated('campus')) : null,
        ];

        // Retry one question from a report with the coach (coaching sessions only: an exam follows its own plan).
        if ($request->validated('session_type') === ExamFlowService::TYPE_COACH && $request->filled('retry_question')) {
            $notes['retry'] = [
                'question' => trim((string) $request->validated('retry_question')),
                'answer' => trim((string) $request->validated('retry_answer', '')),
            ];
        }

        // User trial: the participant code is remembered for the next practice on this device.
        $studyCode = UserStudy::normalizeCode($request->validated('study_code'));
        if ($studyCode !== null) {
            $notes['study_code'] = $studyCode;
            $request->session()->put('study_code', $studyCode);
        }

        if (! $user) {
            $guestToken = Str::random(40);
            $notes += [
                'is_guest' => true,
                'guest_name' => $request->filled('guest_name') ? trim((string) $request->validated('guest_name')) : 'Pengunjung',
                'guest_token' => $guestToken,
                'guest_ip' => $request->ip(),
                'guest_device' => $device,
            ];
        }

        /** @var PracticeSession $session */
        $session = PracticeSession::create([
            'user_id' => $user?->id,
            'ai_role_id' => AiRole::where('role_type', $definition['role_type'])->value('id'),
            'scenario_type' => ($request->validated('session_type') === ExamFlowService::TYPE_COACH
                ? $this->blueprint->text($definition['coach']['title'], $language)
                : $this->blueprint->text($definition['title'], $language)).($topic ? ' · '.Str::limit($topic, 60) : ''),
            'exam_mode' => $mode,
            'duration_seconds' => 0,
            'feedback_notes' => $notes,
        ]);

        if (! $user) {
            $request->session()->put('active_guest_session_id', $session->id);
            $request->session()->put('guest_session_token', $notes['guest_token']);
            $request->session()->put('pending_claim_session_id', $session->id);
        }

        if ($request->validated('session_type') === ExamFlowService::TYPE_COACH) {
            $flow->startCoach($session, $mode, $language, $topic, $allowance->callSeconds($remaining));
        } else {
            $flow->start($session, $mode, $request->parts(), $language, $topic, focus: $request->validated('focus'));
        }

        return redirect()->route('exam.room', $session);
    }

    /**
     * Show the live exam room.
     */
    public function room(PracticeSession $practiceSession, ExamFlowService $flow): View|RedirectResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('update', $practiceSession);

        if ($practiceSession->hasReport()) {
            return redirect()->route('exam.result', $practiceSession);
        }

        $definition = $this->blueprint->mode($practiceSession->exam_mode);
        $language = $practiceSession->exam_state['language'] ?? 'id';
        $lastMessage = $practiceSession->messages()->where('sender', 'ai')->latest('id')->first();

        return view('exam.room', [
            'session' => $practiceSession,
            'modeKey' => $practiceSession->exam_mode,
            'mode' => $definition,
            'blueprint' => $this->blueprint,
            'language' => $language,
            'initialState' => $flow->payload($practiceSession, $lastMessage),
            'transcript' => $practiceSession->messages()->orderBy('id')->get(['id', 'sender', 'message', 'exam_part']),
        ]);
    }

    /**
     * Receive one answer and return the examiner's next turn.
     */
    public function answer(ExamAnswerRequest $request, PracticeSession $practiceSession, ExamFlowService $flow): JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);

        if (($practiceSession->exam_state['phase'] ?? null) === ExamFlowService::PHASE_COMPLETED) {
            return response()->json(['message' => 'Sesi sudah selesai.'], 409);
        }

        $payload = $flow->answer(
            $practiceSession,
            trim((string) $request->validated('answer')),
            (int) $request->validated('duration_seconds'),
            $request->validated('facial'),
            (int) $request->validated('timestamp_seconds'),
            timeUp: (bool) $request->validated('time_up', false),
            help: (bool) $request->validated('help', false),
        );

        return response()->json($payload);
    }

    /**
     * Same as answer(), but streams NDJSON so the browser can speak each examiner sentence
     * as soon as it exists. Accepts a recorded answer (transcribed by local Whisper) or text.
     *
     * Events: transcript, sentence (text + audio_url), done (exam state), retry, error.
     */
    public function answerStream(ExamStreamAnswerRequest $request, PracticeSession $practiceSession, ExamFlowService $flow, ExaminerVoice $voice): StreamedResponse|JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);

        if (($practiceSession->exam_state['phase'] ?? null) === ExamFlowService::PHASE_COMPLETED) {
            return response()->json(['message' => 'Sesi sudah selesai.'], 409);
        }

        $typed = trim((string) $request->validated('answer', ''));
        $state = $practiceSession->exam_state;

        // Keep the recording so the candidate can replay it in the report (removed by voic:prune).
        $pending = $request->file('audio')?->storeAs(
            $practiceSession->recordingsDirectory(),
            'pending-'.Str::random(12).'.webm',
            'local'
        );
        $audioPath = $pending ? Storage::disk('local')->path($pending) : null;

        return response()->stream(function () use ($request, $practiceSession, $flow, $voice, $audioPath, $pending, $typed, $state) {
            // Latency per turn (ms since the answer arrived), for voic:latency and the pitch deck.
            $startedAt = hrtime(true);
            $elapsed = fn (): int => (int) round((hrtime(true) - $startedAt) / 1e6);
            $latency = ['stt_ms' => null, 'first_sentence_ms' => null, 'first_sound_ms' => null];

            $send = function (array $event) use (&$latency, $elapsed): void {
                if (($event['type'] ?? null) === 'sentence') {
                    $latency['first_sentence_ms'] ??= $elapsed();
                    if (! empty($event['audio_url'])) {
                        $latency['first_sound_ms'] ??= $elapsed();
                    }
                }
                echo json_encode($event, JSON_UNESCAPED_UNICODE)."\n";
                if (ob_get_level() > 0) {
                    ob_flush();
                }
                flush();
            };

            $answer = $typed;
            if ($audioPath !== null && $answer === '') {
                $transcript = $voice->transcribe($audioPath, $state['language'] ?? 'id', $state['topic'] ?? null);
                if ($transcript === null) {
                    Storage::disk('local')->delete($pending);
                    $send(['type' => 'error', 'code' => 'stt_unavailable', 'message' => 'Pengenal suara lokal tidak aktif.']);

                    return;
                }
                $answer = $transcript['text'];
                $latency['stt_ms'] = $elapsed();
                $send(['type' => 'transcript', 'text' => $answer, 'engine' => $transcript['engine']]);

                if ($answer === '') {
                    Storage::disk('local')->delete($pending);
                    $send(['type' => 'retry', 'message' => 'Suaramu belum terdengar jelas, coba ulangi ya.']);

                    return;
                }
            }

            $payload = $flow->answer(
                $practiceSession,
                $answer,
                (int) $request->validated('duration_seconds'),
                $request->validated('facial'),
                (int) $request->validated('timestamp_seconds'),
                fn (string $text, ?string $audioUrl) => $send(['type' => 'sentence', 'text' => $text, 'audio_url' => $audioUrl]),
                (bool) $request->validated('time_up', false),
                (bool) $request->validated('help', false),
            );

            if ($pending !== null) {
                $this->attachRecording($practiceSession, $pending);
            }

            $this->recordLatency($practiceSession, $latency + ['total_ms' => $elapsed(), 'voice' => $audioPath !== null] + $flow->lastTimings());

            $send(['type' => 'done', 'state' => $payload]);
        }, 200, [
            'Content-Type' => 'application/x-ndjson; charset=UTF-8',
            'Cache-Control' => 'no-cache, no-store',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /**
     * Rename the pending upload after the answer it belongs to and remember it on the message.
     */
    protected function attachRecording(PracticeSession $practiceSession, string $pending): void
    {
        $message = $practiceSession->messages()->where('sender', 'user')->latest('id')->first();
        if ($message === null) {
            Storage::disk('local')->delete($pending);

            return;
        }

        $path = $practiceSession->recordingsDirectory().'/'.$message->id.'.webm';
        Storage::disk('local')->move($pending, $path);
        $message->update(['meta' => array_merge($message->meta ?? [], ['recording' => $path])]);
    }

    /**
     * Play back a recorded answer to its owner.
     */
    public function recording(PracticeSession $practiceSession, SessionMessage $message): BinaryFileResponse
    {
        abort_unless($practiceSession->isExam() && $message->sender === 'user', 404);
        Gate::authorize('update', $practiceSession);

        $path = $message->meta['recording'] ?? null;
        abort_unless(is_string($path) && Storage::disk('local')->exists($path), 404);

        return response()->file(Storage::disk('local')->path($path), [
            'Content-Type' => 'audio/webm',
            'Cache-Control' => 'private, max-age=600',
        ]);
    }

    /**
     * Where the exam stands (same shape as the answer's "done" event). After a dropped connection the room
     * compares the examiner's latest message with its own: moved on means the answer arrived, so it is not sent twice.
     */
    public function state(PracticeSession $practiceSession, ExamFlowService $flow): JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('update', $practiceSession);

        $lastMessage = $practiceSession->messages()->where('sender', 'ai')->latest('id')->first();

        return response()->json($flow->payload($practiceSession, $lastMessage));
    }

    /**
     * The visitor picked up the call: its clock starts now (see ExamFlowService::pickUp()).
     */
    public function pickUp(PracticeSession $practiceSession, ExamFlowService $flow): JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('update', $practiceSession);

        return response()->json(['remaining_seconds' => $flow->pickUp($practiceSession)]);
    }

    /**
     * The voice of one sentence of the opening greeting. The room asks for them in order as soon as
     * it loads, so the call opens at once and the examiner starts talking after the first sentence.
     */
    public function opening(PracticeSession $practiceSession, int $index, ExaminerVoice $voice): JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('update', $practiceSession);

        $message = $practiceSession->messages()->where('sender', 'ai')->orderBy('id')->first();
        abort_unless($message !== null && ($message->meta['kind'] ?? null) === 'opening', 404);
        $sentence = ExaminerService::splitSentences($message->message)[$index] ?? null;
        abort_if($sentence === null, 404);

        $roleType = (string) ($this->blueprint->mode($practiceSession->exam_mode)['role_type'] ?? 'dosen_penguji');
        $language = (string) ($practiceSession->exam_state['language'] ?? 'id');
        $synthesize = fn (): ?string => $voice->synthesize($sentence, ['role_type' => $roleType, 'language' => $language]);

        // A reload replays the greeting: reuse the file instead of voicing it again. Not inline audio (cloned voices).
        $key = "voic.opening.{$message->id}.{$index}";
        $audioUrl = Cache::get($key) ?? $synthesize();
        if ($audioUrl !== null && ! str_starts_with($audioUrl, 'data:')) {
            Cache::put($key, $audioUrl, now()->addMinutes(30));
        }

        return response()->json(['audio_url' => $audioUrl]);
    }

    /**
     * One of the sentences in the notes after a call ("Kalimat yang bisa kamu pakai"), said in the examiner's voice,
     * so the caller can hear how to say it (an English sentence in an English voice). Only sentences from this
     * call's notes, so the route cannot voice any text. audio_url is null when no voice answers: the page then
     * lets the browser say it, in the language given.
     */
    public function phrase(PracticeSession $practiceSession, int $index, ExaminerVoice $voice): JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('view', $practiceSession);

        $phrase = $practiceSession->feedback_notes['coach_report']['phrases'][$index] ?? null;
        abort_unless(is_string($phrase) && trim($phrase) !== '', 404);

        $language = ExaminerVoice::looksEnglish($phrase) ? 'en' : (string) ($practiceSession->exam_state['language'] ?? 'id');
        $roleType = (string) ($this->blueprint->mode($practiceSession->exam_mode)['role_type'] ?? 'dosen_penguji');

        $key = 'voic.phrase.'.$practiceSession->id.'.'.md5($phrase);
        $audioUrl = Cache::get($key) ?? $voice->synthesize($phrase, ['role_type' => $roleType, 'language' => $language]);
        if ($audioUrl !== null && ! str_starts_with($audioUrl, 'data:')) {
            Cache::put($key, $audioUrl, now()->addMinutes(30));
        }

        return response()->json(['audio_url' => $audioUrl, 'language' => $language]);
    }

    /**
     * Short voiced reactions ("Hmm…", "Oke, oke.") the room plays the moment the candidate stops
     * talking, so the examiner reacts instantly while the real reply is still being prepared.
     */
    public function backchannels(PracticeSession $practiceSession, ExaminerVoice $voice): JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('update', $practiceSession);

        $roleType = (string) ($this->blueprint->mode($practiceSession->exam_mode)['role_type'] ?? 'dosen_penguji');
        $language = (string) ($practiceSession->exam_state['language'] ?? 'id');

        return response()->json(['clips' => $voice->backchannels($roleType, $language)]);
    }

    /**
     * Proxy a generated voice file from the local AI service, so remote devices can play it.
     */
    public function audio(string $file): StreamedResponse
    {
        abort_unless(preg_match('/^tts_[A-Za-z0-9_]+\.(wav|mp3)$/', $file) === 1, 404);

        $response = Http::timeout(10)->withOptions(['stream' => true])
            ->get(rtrim((string) Config::get('services.ai_service.url', 'http://127.0.0.1:8001'), '/').'/audio/'.$file);
        abort_unless($response->successful(), 404);

        $body = $response->toPsrResponse()->getBody();

        return response()->stream(function () use ($body) {
            while (! $body->eof()) {
                echo $body->read(8192);
            }
        }, 200, [
            'Content-Type' => str_ends_with($file, '.wav') ? 'audio/wav' : 'audio/mpeg',
            'Cache-Control' => 'private, max-age=3600',
            'Access-Control-Allow-Origin' => '*',
        ]);
    }

    /**
     * Finish the exam and build the report.
     */
    public function finish(Request $request, PracticeSession $practiceSession, ExamReportService $reports): JsonResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('update', $practiceSession);

        $validated = $request->validate([
            'duration_seconds' => ['nullable', 'integer', 'min:0', 'max:7200'],
        ]);

        if (! $practiceSession->hasReport()) {
            $reports->finalize($practiceSession, (int) ($validated['duration_seconds'] ?? 0));
        }

        return response()->json([
            'redirect_url' => route('exam.result', $practiceSession),
        ]);
    }

    /**
     * Show the feedback report.
     */
    public function result(PracticeSession $practiceSession): View|RedirectResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('view', $practiceSession);

        if (! $practiceSession->hasReport()) {
            return redirect()->route('exam.room', $practiceSession);
        }

        return $this->resultView($practiceSession, Gate::allows('update', $practiceSession));
    }

    /**
     * The stronger versions of the weakest answers, written after the report is already on screen (see
     * ExamReportService::completeImprovements()). Returns the rendered blocks by answer index.
     */
    public function improvements(PracticeSession $practiceSession, ExamReportService $reports): JsonResponse
    {
        abort_unless($practiceSession->isExam() && $practiceSession->hasReport(), 404);
        Gate::authorize('view', $practiceSession);

        // A coaching session: the coach's notes, the same way.
        if (isset($practiceSession->feedback_notes['coach_report'])) {
            $report = $reports->completeCoachSummary($practiceSession);
            $language = $report['language'] ?? 'id';

            return response()->json(['notes' => view('exam.partials.coach-notes', ['report' => $report, 'isEn' => $language === 'en', 'loadable' => false, 'hearable' => true, 'session' => $practiceSession])->render()]);
        }

        $language = $practiceSession->feedback_notes['exam_report']['language'] ?? 'id';
        $html = [];
        foreach ($reports->completeImprovements($practiceSession) as $key => $item) {
            if (! empty($item['improved'])) {
                $html[$key] = view('exam.partials.improved', ['item' => $item, 'answerKey' => $key, 'language' => $language, 'isEn' => $language === 'en', 'loadable' => false])->render();
            }
        }

        return response()->json(['html' => $html]);
    }

    /**
     * Read-only report opened from the QR code on a phone (signed link, no login needed).
     */
    public function shared(PracticeSession $practiceSession): View
    {
        abort_unless($practiceSession->isExam() && $practiceSession->hasReport(), 404);

        return $this->resultView($practiceSession, false, shared: true);
    }

    /**
     * Delete a session and its recordings at the candidate's request.
     */
    public function destroy(PracticeSession $practiceSession): RedirectResponse
    {
        abort_unless($practiceSession->isExam(), 404);
        Gate::authorize('update', $practiceSession);

        $practiceSession->delete();

        return redirect()->route('exam.index')->with('status', 'Data sesi latihan sudah dihapus.');
    }

    protected function resultView(PracticeSession $practiceSession, bool $canManage, bool $shared = false): View
    {
        if (isset($practiceSession->feedback_notes['coach_report'])) {
            $coach = $practiceSession->feedback_notes['coach_report'];

            return view('exam.coach-result', [
                'session' => $practiceSession,
                'modeKey' => $practiceSession->exam_mode,
                'mode' => $this->blueprint->mode($practiceSession->exam_mode),
                'blueprint' => $this->blueprint,
                'language' => $coach['language'] ?? 'id',
                'report' => $coach,
                'transcript' => $practiceSession->messages()->orderBy('id')->get(['id', 'sender', 'message', 'exam_part', 'meta']),
                'canRate' => $canManage,
                'canManage' => $canManage,
                'shared' => $shared,
                'shareUrl' => $canManage && ! $shared ? $practiceSession->shareUrl() : null, // sharing outside VOIC is the owner's call, not a mentor's
                'phoneQr' => PublicUrl::reachableFromPhone(),
                'study' => $this->studyState($practiceSession, $canManage && ! $shared),
            ]);
        }

        $report = $practiceSession->feedback_notes['exam_report'];

        return view('exam.result', [
            'session' => $practiceSession,
            'modeKey' => $practiceSession->exam_mode,
            'mode' => $this->blueprint->mode($practiceSession->exam_mode),
            'blueprint' => $this->blueprint,
            'language' => $report['language'] ?? 'id',
            'report' => $report,
            'transcript' => $practiceSession->messages()->orderBy('id')->get(['id', 'sender', 'message', 'exam_part', 'meta']),
            'canRate' => $canManage,
            'canManage' => $canManage,
            'shared' => $shared,
            'shareUrl' => $canManage && ! $shared ? $practiceSession->shareUrl() : null, // sharing outside VOIC is the owner's call, not a mentor's
            'phoneQr' => PublicUrl::reachableFromPhone(),
            'drill' => fn (string $criterion) => app(ExamProgressService::class)->drillUrl($practiceSession->exam_mode, $criterion),
            'previousBand' => $this->previousBand($practiceSession),
            'study' => $this->studyState($practiceSession, $canManage && ! $shared),
        ]);
    }

    /**
     * Overall band of the same person's previous report in the same mode, to show the progress ("+0.5").
     * Only for accounts: a guest has no reliable history.
     */
    protected function previousBand(PracticeSession $session): ?float
    {
        if ($session->user_id === null) {
            return null;
        }

        $previous = PracticeSession::query()
            ->where('user_id', $session->user_id)
            ->where('exam_mode', $session->exam_mode)
            ->where('id', '<', $session->id)
            ->latest('id')
            ->take(20)
            ->get(['id', 'feedback_notes'])
            ->first(fn (PracticeSession $earlier) => isset($earlier->feedback_notes['exam_report']['overall_band']));

        return $previous ? (float) $previous->feedback_notes['exam_report']['overall_band'] : null;
    }

    /**
     * Attach the measured latency to the examiner reply this turn produced.
     *
     * @param  array<string, int|bool|null>  $latency
     */
    protected function recordLatency(PracticeSession $practiceSession, array $latency): void
    {
        $reply = $practiceSession->messages()->where('sender', 'ai')->latest('id')->first();
        if ($reply !== null) {
            $reply->update(['meta' => array_merge($reply->meta ?? [], ['latency' => $latency])]);
        }
    }

    /**
     * User-trial banner on the report: which practice this was, and the questionnaire after the third.
     *
     * @return array{code: string, attempt: ?int, total: int, survey: bool}|null
     */
    protected function studyState(PracticeSession $practiceSession, bool $isOwner): ?array
    {
        $code = UserStudy::codeOf($practiceSession);
        if (! $isOwner || $code === null) {
            return null;
        }
        $study = app(UserStudy::class);

        return [
            'code' => $code,
            'attempt' => $study->attemptNumber($practiceSession),
            'total' => UserStudy::ATTEMPTS_FOR_SURVEY,
            'survey' => $study->needsSurvey($practiceSession),
        ];
    }

    /**
     * Store the user-trial questionnaire (once per participant code).
     */
    public function survey(Request $request, PracticeSession $practiceSession): RedirectResponse
    {
        Gate::authorize('update', $practiceSession);
        abort_unless(app(UserStudy::class)->needsSurvey($practiceSession), 404);

        $rules = ['comment' => ['nullable', 'string', 'max:1000']];
        foreach (array_keys(UserStudy::QUESTIONS) as $key) {
            $rules["answers.{$key}"] = ['required', 'integer', 'between:1,5'];
        }
        $validated = $request->validate($rules, ['answers.*.required' => 'Mohon jawab semua pertanyaan.']);

        StudySurvey::create([
            'code' => UserStudy::codeOf($practiceSession),
            'practice_session_id' => $practiceSession->id,
            'answers' => array_map('intval', $validated['answers']),
            'comment' => $validated['comment'] ?? null,
        ]);

        return redirect()->route('exam.result', $practiceSession)->with('status', 'study-survey-saved');
    }

    /**
     * Report which AI engine is answering, so the room can show it honestly.
     */
    public function status(ExaminerService $examiner): JsonResponse
    {
        return response()->json($examiner->availability());
    }

    /**
     * Rate whether an examiner reply felt natural and on-topic. Good ratings become training data.
     */
    public function rate(Request $request, PracticeSession $practiceSession, SessionMessage $message): JsonResponse
    {
        abort_unless($practiceSession->isExam() && $message->sender === 'ai', 404);
        Gate::authorize('update', $practiceSession);

        $validated = $request->validate([
            'rating' => ['required', 'string', 'in:good,bad'],
        ]);

        $message->update(['meta' => array_merge($message->meta ?? [], ['rating' => $validated['rating']])]);

        return response()->json(['rating' => $validated['rating']]);
    }

    /**
     * Interface language from the query string, defaulting to Indonesian.
     */
    protected function language(Request $request): string
    {
        return $request->query('lang') === 'en' ? 'en' : 'id';
    }
}
