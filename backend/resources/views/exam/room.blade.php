@php
    $isEn = $language === 'en';
    $examinerName = $blueprint->text($mode['examiner']['role'] ?? $mode['examiner']['name'], $language);
    $examinerTitle = $blueprint->text($mode['examiner']['title'], $language);
    // RGB triplet for the glow behind the examiner (matches the mode accent).
    $glow = ['amber' => '245 158 11', 'indigo' => '99 102 241', 'violet' => '139 92 246'][$mode['accent']] ?? '99 102 241';
    $roomConfig = [
        'language' => $language,
        'roleType' => $mode['role_type'],
        'initialState' => $initialState,
        'transcript' => $transcript->map(fn ($m) => ['id' => $m->id, 'sender' => $m->sender, 'message' => $m->message, 'exam_part' => $m->exam_part])->values(),
        'answerUrl' => route('exam.answer', $session),
        'finishUrl' => route('exam.finish', $session),
        'statusUrl' => route('exam.status'),
        'streamUrl' => route('exam.answer.stream', $session),
        'stateUrl' => route('exam.state', $session),
        'pickupUrl' => route('exam.pickup', $session),
        'backchannelUrl' => route('exam.backchannels', $session),
        // Template: the room puts the sentence number in place of the trailing 0.
        'openingUrl' => route('exam.opening', [$session, 0]),
        'avatar' => [
            'image' => asset($mode['examiner']['avatar']),
            'rig' => $mode['examiner']['rig'] ?? null,
        ],
    ];
@endphp

{{-- The exam room looks and behaves like a video call: the examiner fills the screen, your camera is a
     small tile, what is said appears as live captions, and the controls sit in a bar at the bottom. --}}
<x-exam-layout :lang="$language" :title="$blueprint->text($mode['title'], $language)" :full-height="true" :call="true">
    <div x-data="examRoom(@js($roomConfig))"
         x-init="panel = window.innerWidth >= 1280; setInterval(() => { if (started) elapsed++ }, 1000)"
         class="flex h-full flex-col" style="--glow: {{ $glow }}">

        {{-- ===================== Lobby (before joining) ===================== --}}
        <div x-show="!started" class="flex min-h-0 flex-1 flex-col">
            <div class="flex shrink-0 items-center justify-between px-4 py-3 sm:px-6">
                <a href="{{ route('exam.index', $isEn ? ['lang' => 'en'] : []) }}" class="flex shrink-0 items-center" aria-label="VOIC">
                    <img src="/images/logo/voic-logo-horizontal.svg" alt="VOIC" class="h-7 w-auto dark:hidden" width="99" height="28"><img src="/images/logo/voic-logo-horizontal-dark.svg" alt="VOIC" class="hidden h-7 w-auto dark:block" width="99" height="28">
                </a>
                <span class="text-xs text-slate-600 dark:text-slate-400">{{ $blueprint->text($mode['title'], $language) }}</span>
            </div>

            <div class="mx-auto grid min-h-0 w-full max-w-6xl flex-1 items-center gap-6 overflow-y-auto px-4 pb-8 sm:px-6 lg:grid-cols-[1.4fr_1fr] lg:gap-10">
                {{-- Preview tile: the examiner is already in the room --}}
                <div class="relative isolate aspect-video w-full overflow-hidden rounded-3xl bg-white dark:bg-[#15161b] ring-1 ring-slate-900/10 dark:ring-white/10">
                    <div class="pointer-events-none absolute inset-0 -z-10 [background:radial-gradient(60%_80%_at_50%_45%,rgb(var(--glow)/0.45),transparent_70%)]"></div>
                    <div class="flex h-full flex-col items-center justify-center">
                        <div class="relative">
                            <span class="voic-ring absolute inset-0 rounded-full border-2" style="border-color: rgb(var(--glow) / 0.5)"></span>
                            <img src="{{ asset($mode['examiner']['avatar']) }}" alt="{{ $examinerName }}" class="relative h-32 w-32 rounded-full object-cover shadow-2xl ring-4 ring-white dark:ring-[#0c0d10] sm:h-44 sm:w-44">
                        </div>
                        @if (! empty($mode['examiner']['catchphrase']))
                            <p class="voic-bubble voic-rise mt-4 hidden px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-200 sm:block" style="--d: 400ms">“{{ $blueprint->text($mode['examiner']['catchphrase'], $language) }}”</p>
                        @endif
                    </div>
                    <div class="absolute bottom-3 left-4 rounded-lg bg-white/90 dark:bg-[#15161b]/90 px-2.5 py-1 text-sm font-semibold backdrop-blur">{{ $examinerName }}</div>
                    <div class="absolute right-4 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 dark:bg-[#15161b]/90 px-2.5 py-1 text-xs font-semibold backdrop-blur">
                        <span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                        {{ $isEn ? 'Waiting for you' : 'Menunggumu bergabung' }}
                    </div>
                </div>

                {{-- Join panel --}}
                <div class="text-center lg:text-left">
                    <p class="text-sm font-semibold" style="color: rgb(var(--glow))">{{ $examinerTitle }}</p>
                    <h1 class="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl"
                        x-text="isCoach ? t('Yuk ngobrol', 'Let\'s chat') : t('Siap bergabung?', 'Ready to join?')"></h1>
                    <p x-show="isCoach" x-cloak class="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{{ $isEn ? 'Not a test, just a call. Talk naturally, in English, Indonesian or a mix, ask anything, and now and then you get a smoother way to say it.' : 'Bukan tes, cuma telepon. Ngobrol aja senatural mungkin, boleh campur Indonesia-Inggris, boleh nanya apa pun, sesekali kamu dikasih cara ngomong yang lebih enak.' }}</p>
                    @if (! empty($session->feedback_notes['retry']['question']))
                        {{-- Opened from "Latih ulang pertanyaan ini" on a report. --}}
                        <div class="mt-4 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-[#15161b] p-4 shadow-sm">
                            <p class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{{ $isEn ? 'Practising again' : 'Latih ulang' }}</p>
                            <p class="mt-1 font-semibold leading-snug">“{{ $session->feedback_notes['retry']['question'] }}”</p>
                        </div>
                    @endif
                    <p x-show="!isCoach && holdToTalk" class="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                        {{ $isEn
                            ? "{$examinerName} speaks first. To answer, hold the mic button while you talk and let go to send. Hold it while they talk to cut in."
                            : "{$examinerName} bakal ngomong duluan. Mau jawab? Tahan tombol mic sambil ngomong, lepas buat kirim. Mau motong? Tahan aja." }}
                    </p>
                    <p x-show="!isCoach && !holdToTalk" class="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                        {{ $isEn
                            ? "{$examinerName} speaks first. To answer, click the mic (or press Space) to turn it on, talk, then click it again to send. Click it while they talk to cut in."
                            : "{$examinerName} bakal ngomong duluan. Mau jawab? Klik mic (atau Spasi) buat nyalain, ngomong, lalu klik lagi buat kirim. Mau motong? Klik aja micnya." }}
                    </p>

                    <div class="mx-auto mt-6 max-w-sm space-y-3 lg:mx-0">
                        <button type="button" @click="checkMic()" x-show="!micReady && !typingMode"
                                class="flex w-full items-center justify-center gap-2 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] px-5 py-3 text-sm font-semibold hover:bg-slate-900/10 dark:hover:bg-white/10">
                            <svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3z"/><path d="M19 11a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.92V20H8a1 1 0 100 2h8a1 1 0 100-2h-3v-2.08A7 7 0 0019 11z"/></svg>
                            {{ $isEn ? 'Test microphone' : 'Tes mikrofon' }}
                        </button>
                        <div x-show="micReady" x-cloak class="rounded-2xl bg-slate-900/[0.06] dark:bg-white/[0.08] p-4 text-left ring-1 ring-slate-900/10 dark:ring-white/10">
                            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $isEn ? 'Say something, the bar should move' : 'Coba ngomong, bar-nya harus gerak' }}</p>
                            <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08]">
                                <div class="h-full rounded-full bg-emerald-400 transition-[width] duration-75" :style="`width: ${micLevel}%`"></div>
                            </div>
                        </div>
                        <p x-show="typingMode && !aiStatus?.stt_local && !aiStatus?.stt_cloud" x-cloak class="text-xs text-amber-700 dark:text-amber-300">{{ $isEn ? 'This browser has no speech recognition. You will type your answers.' : 'Browser ini nggak bisa mengenali suara. Kamu jawab dengan mengetik ya.' }}</p>
                        <button type="button" @click="begin()"
                                class="flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-base font-bold text-white shadow-lg transition hover:brightness-110"
                                style="background: rgb(var(--glow))">
                            <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z"/></svg>
                            <span x-text="isCoach ? t('Mulai ngobrol', 'Start chatting') : t('Gabung sekarang', 'Join now')"></span>
                        </button>
                        <p class="text-xs text-slate-600 dark:text-slate-400">{{ $isEn ? 'Headphones make it clearer, and a quiet spot helps.' : 'Pakai headset biar lebih jernih, dan cari tempat yang agak tenang.' }}</p>
                    </div>
                </div>
            </div>
        </div>

        {{-- ===================== In the call ===================== --}}
        <div x-show="started" x-cloak class="flex min-h-0 flex-1 flex-col">

            {{-- Top bar: who, which part, how long --}}
            <div class="flex shrink-0 items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
                <div class="flex min-w-0 items-center gap-3">
                    <img src="/images/logo/voic-logo-mark.svg" alt="VOIC" class="h-6 w-6 shrink-0" width="24" height="24">
                    <span class="inline-flex items-center gap-1.5 rounded-md bg-rose-500/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                        <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400"></span>Live
                    </span>
                    <span class="truncate text-sm font-semibold">{{ $examinerName }}</span>
                    <span class="hidden font-mono text-sm text-slate-600 dark:text-slate-400 sm:inline" x-text="isCoach ? coachClock : (Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0'))"></span>
                </div>
                <ol x-show="!isCoach" class="flex min-w-0 items-center gap-1 overflow-x-auto text-xs font-semibold">
                    <template x-for="p in state.parts" :key="p.number">
                        <li class="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1"
                            :class="p.status === 'current' ? 'bg-slate-900 dark:bg-[#1b1c22] text-white' : ((p.status === 'done' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400') + ' hidden sm:inline-flex')">
                            <template x-if="p.status === 'done'"><svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg></template>
                            <span x-text="'{{ $isEn ? 'Part' : 'Bagian' }} ' + p.number"></span>
                            {{-- Phones show only the current part: "Bagian 2/3". --}}
                            <span x-show="p.status === 'current'" class="-ml-1 sm:hidden" x-text="'/' + state.parts.length"></span>
                            <span class="hidden lg:inline" x-text="'· ' + p.title"></span>
                        </li>
                    </template>
                </ol>
                {{-- Calls are capped at exam.coach_minutes (10): the time left, amber in the last minute; at 0:00 the call ends itself. --}}
                <span x-show="isCoach" x-cloak class="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums"
                      :class="coachRemaining <= 60 ? 'bg-amber-400/15 text-amber-700 dark:text-amber-300' : 'bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-600 dark:text-slate-400'"
                      :title="state.part_title"
                      :aria-label="t('Sisa waktu panggilan ', 'Call time left ') + coachRemainingLabel">
                    <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z"/></svg>
                    <span x-text="t('Sisa ', '') + coachRemainingLabel + (isEn ? ' left' : '')"></span>
                </span>
            </div>

            <div class="flex min-h-0 flex-1 gap-3 px-3 sm:px-5">

                {{-- Main tile --}}
                <section class="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#15161b] ring-1 transition"
                         :class="status === 'speaking' ? 'ring-[rgb(var(--glow)/0.7)]' : (isListening ? 'ring-sky-400/50' : 'ring-slate-900/10 dark:ring-white/10')">
                    <div class="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-700 [background:radial-gradient(55%_70%_at_50%_42%,rgb(var(--glow)/0.5),transparent_72%)]"
                         :class="status === 'speaking' ? 'opacity-100' : 'opacity-40'"></div>

                    {{-- Examiner --}}
                    <div class="flex min-h-0 flex-1 items-center justify-center p-6 pb-24 sm:pb-28">
                        {{-- Live avatar: the canvas animates the portrait (resources/js/avatar.js); the photo is the fallback. --}}
                        <div class="relative h-36 w-36 sm:h-52 sm:w-52 xl:h-64 xl:w-64">
                            <span x-show="status === 'speaking'" x-cloak class="voic-ring absolute inset-0 rounded-full border-2" style="border-color: rgb(var(--glow) / 0.6)"></span>
                            <span x-show="status === 'speaking'" x-cloak class="voic-ring absolute inset-0 rounded-full border-2 [animation-delay:900ms]" style="border-color: rgb(var(--glow) / 0.6)"></span>
                            <div class="relative h-full w-full overflow-hidden rounded-full bg-slate-900 dark:bg-[#1b1c22] shadow-2xl shadow-black/60 ring-[3px] transition duration-300"
                                 :class="status === 'speaking' ? 'ring-[rgb(var(--glow)/0.8)]' : (isListening ? 'ring-sky-400/80' : 'ring-slate-900/10 dark:ring-white/10')">
                                <img x-show="!avatarReady" src="{{ asset($mode['examiner']['avatar']) }}" alt="{{ $examinerName }}" class="h-full w-full object-cover">
                                <canvas x-ref="avatarCanvas" x-show="avatarReady" x-cloak class="h-full w-full" role="img" aria-label="{{ $examinerName }}"></canvas>
                            </div>
                        </div>
                    </div>

                    {{-- Skeleton of the report while it is being built --}}
                    <div x-show="status === 'finishing'" x-cloak x-transition.opacity.duration.300ms
                         class="absolute inset-0 z-20 flex items-center justify-center bg-white/80 dark:bg-[#15161b]/80 p-6 backdrop-blur-sm" role="status">
                        <div class="w-full max-w-md rounded-3xl bg-white dark:bg-[#15161b] p-6 shadow-xl ring-1 ring-slate-900/5 dark:ring-white/5">
                            <div class="flex items-center gap-4">
                                <span class="voic-skeleton voic-skeleton-circle block h-20 w-20 shrink-0"></span>
                                <div class="flex-1 space-y-2.5">
                                    <span class="voic-skeleton block h-4 w-2/3"></span>
                                    <span class="voic-skeleton block h-3 w-full"></span>
                                    <span class="voic-skeleton block h-3 w-4/5"></span>
                                </div>
                            </div>
                            <div class="mt-6 space-y-3">
                                @foreach ([92, 74, 84, 66] as $width)
                                    <div class="flex items-center gap-3">
                                        <span class="voic-skeleton block h-3 w-20 shrink-0"></span>
                                        <span class="voic-skeleton block h-2.5" style="width: {{ $width }}%"></span>
                                    </div>
                                @endforeach
                            </div>
                            {{-- What is happening while the report is built (a few seconds with the cloud rewrite): one step ticks after another. --}}
                            @php
                                $reportSteps = $isEn
                                    ? ['Measuring your pace', 'Marking filler words', 'Scoring four criteria', 'Writing stronger versions of your answers']
                                    : ['Ngukur tempo bicaramu', 'Nandain kata pengisi', 'Menilai empat kriteria', 'Nulis versi jawaban yang lebih kuat'];
                            @endphp
                            <ol x-data="{ step: 0, timer: null }"
                                x-effect="if (status === 'finishing' && ! timer) { step = 0; timer = setInterval(() => step = Math.min(step + 1, {{ count($reportSteps) - 1 }}), 1100) } else if (status !== 'finishing' && timer) { clearInterval(timer); timer = null }"
                                class="mt-6 space-y-2 text-sm" aria-live="polite">
                                @foreach ($reportSteps as $i => $label)
                                    <li class="flex items-center gap-2.5 transition-opacity duration-300" :class="step >= {{ $i }} ? 'opacity-100' : 'opacity-40'">
                                        <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors duration-300"
                                              :class="step > {{ $i }} ? 'bg-emerald-500 text-white' : (step === {{ $i }} ? 'bg-slate-900/10 dark:bg-white/10' : 'bg-slate-900/5 dark:bg-white/5')">
                                            <svg x-show="step > {{ $i }}" x-cloak class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>
                                            <span x-show="step === {{ $i }}" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 dark:border-white/20 border-t-slate-700"></span>
                                        </span>
                                        <span class="font-semibold text-slate-700 dark:text-slate-300">{{ $label }}<span x-show="step === {{ $i }}">…</span></span>
                                    </li>
                                @endforeach
                            </ol>
                        </div>
                    </div>

                    {{-- Name plate + status, top left (captions own the bottom, your camera the top right) --}}
                    <div class="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2 sm:left-4 sm:top-4">
                        <span class="inline-flex items-center gap-1.5 rounded-lg bg-white/90 dark:bg-[#15161b]/90 px-2.5 py-1 text-xs font-semibold backdrop-blur" aria-live="polite">
                            <span x-show="status === 'speaking'" class="flex h-3 items-end gap-[2px]" aria-hidden="true">
                                <span class="voic-eq w-[3px] rounded-full bg-slate-900 dark:bg-[#1b1c22]"></span>
                                <span class="voic-eq w-[3px] rounded-full bg-slate-900 dark:bg-[#1b1c22] [animation-delay:150ms]"></span>
                                <span class="voic-eq w-[3px] rounded-full bg-slate-900 dark:bg-[#1b1c22] [animation-delay:300ms]"></span>
                            </span>
                            <span x-show="isListening" x-cloak class="relative flex h-2 w-2" aria-hidden="true">
                                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75"></span>
                                <span class="relative inline-flex h-2 w-2 rounded-full bg-sky-400"></span>
                            </span>
                            <span x-show="status === 'thinking' || status === 'finishing'" x-cloak class="flex gap-0.5" aria-hidden="true">
                                <span class="h-1 w-1 animate-bounce rounded-full bg-slate-900 dark:bg-[#1b1c22]"></span>
                                <span class="h-1 w-1 animate-bounce rounded-full bg-slate-900 dark:bg-[#1b1c22] [animation-delay:120ms]"></span>
                                <span class="h-1 w-1 animate-bounce rounded-full bg-slate-900 dark:bg-[#1b1c22] [animation-delay:240ms]"></span>
                            </span>
                            <span x-text="{
                                speaking: t('Sedang bicara', 'Speaking'),
                                listening: holding ? t('Mendengarkan kamu…', 'Listening to you…') : t('Giliranmu', 'Your turn'),
                                long_turn: t('Mendengarkan, nggak dipotong', 'Listening, no interruptions'),
                                thinking: t('Lagi mikir…', 'Thinking…'),
                                prep: t('Waktu persiapan', 'Preparation'),
                                finishing: isCoach ? t('Nyiapin catatan', 'Writing your notes') : t('Menyusun rapor', 'Building report'),
                                error: t('Ada kendala', 'Something went wrong'),
                                ready: t('Siap', 'Ready')
                            }[status]"></span>
                        </span>
                    </div>

                    {{-- Cue card (Part 2), floating over the call --}}
                    <template x-if="cueCard && (status === 'prep' || status === 'long_turn')">
                        <div class="absolute inset-x-3 top-14 z-20 mx-auto max-w-lg rounded-2xl bg-white dark:bg-[#15161b] p-5 text-left text-slate-900 dark:text-slate-100 shadow-2xl sm:top-16">
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{{ $isEn ? 'Topic card' : 'Kartu topik' }}</span>
                                <span class="rounded-full px-3 py-1 font-mono text-sm font-bold"
                                      :class="status === 'prep' ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'"
                                      x-text="(status === 'prep' ? t('Persiapan ', 'Prep ') : t('Bicara ', 'Talk ')) + countdownLabel"></span>
                            </div>
                            <p class="mt-3 text-lg font-bold leading-snug" x-text="cueCard.prompt"></p>
                            <p class="mt-3 text-sm text-slate-500 dark:text-slate-400">{{ $isEn ? 'You should say:' : 'Yang perlu kamu sampaikan:' }}</p>
                            <ul class="mt-1.5 space-y-1 text-sm">
                                <template x-for="point in cueCard.points" :key="point">
                                    <li class="flex gap-2"><span class="text-slate-500 dark:text-slate-400">•</span><span x-text="point"></span></li>
                                </template>
                            </ul>
                            <div x-show="status === 'prep'" class="mt-4">
                                <textarea x-model="notes" rows="3" placeholder="{{ $isEn ? 'Jot down keywords (only you can see this)…' : 'Tulis kata kunci (cuma kamu yang lihat)…' }}"
                                          class="w-full rounded-xl border-black/10 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] text-sm focus:border-slate-900 dark:focus:border-white focus:ring-slate-900"></textarea>
                                <button type="button" @click="startLongTurn()" class="mt-2 w-full rounded-full bg-slate-900 dark:bg-white px-5 py-2.5 text-sm font-bold text-white dark:text-slate-900">
                                    {{ $isEn ? "I'm ready, start talking" : 'Aku siap, mulai bicara' }}
                                </button>
                            </div>
                            <p x-show="status === 'long_turn' && notes" class="mt-3 whitespace-pre-wrap rounded-xl bg-slate-100 dark:bg-white/[0.06] p-3 text-xs text-slate-600 dark:text-slate-400" x-text="notes"></p>
                        </div>
                    </template>

                    {{-- Live captions: what the examiner says, and what you are saying --}}
                    <div x-show="captions" class="pointer-events-none absolute inset-x-0 bottom-4 z-0 flex flex-col items-center gap-2 px-4 sm:bottom-5">
                        {{-- Skeleton caption while the examiner prepares the reply --}}
                        <div x-show="status === 'thinking'" x-cloak x-transition.opacity aria-hidden="true"
                             class="flex w-full max-w-md flex-col items-center gap-2 rounded-xl bg-white/90 dark:bg-[#15161b]/90 px-4 py-3 backdrop-blur">
                            <span class="voic-skeleton block h-3 w-full"></span>
                            <span class="voic-skeleton block h-3 w-3/5"></span>
                        </div>
                        <p x-show="subtitle && !(cueCard && (status === 'prep' || status === 'long_turn'))"
                           class="max-w-3xl rounded-xl bg-white/90 dark:bg-[#15161b]/90 px-4 py-2 text-center text-base font-medium leading-relaxed backdrop-blur sm:text-lg"
                           :class="status === 'speaking' ? 'opacity-100' : 'opacity-75'" x-text="subtitle"></p>
                        <p x-show="!typingMode && (holding || status === 'long_turn')" x-cloak
                           class="max-w-3xl rounded-xl bg-sky-500/20 px-4 py-1.5 text-center text-sm text-sky-800 dark:text-sky-300 ring-1 ring-sky-400/30 backdrop-blur">
                            <span class="font-semibold">{{ $isEn ? 'You' : 'Kamu' }}:</span>
                            <span x-text="voiceMode === 'local' || !liveAnswer ? t('lagi ngomong… ', 'talking… ') + recordSeconds + t(' dtk', 's') : finalText"></span>
                            <span class="text-sky-200/60" x-text="interim"></span>
                        </p>
                    </div>

                    {{-- Your camera, picture-in-picture --}}
                    <div class="absolute right-3 top-3 z-10 w-32 overflow-hidden rounded-2xl bg-slate-100 dark:bg-white/[0.06] shadow-xl ring-1 transition sm:right-4 sm:top-4 sm:w-48 xl:w-56"
                         :class="vad.speaking ? 'ring-2 ring-sky-400' : 'ring-slate-900/10 dark:ring-white/10'">
                        <div class="relative aspect-video">
                            <video x-ref="video" x-show="cameraOn" muted playsinline class="h-full w-full -scale-x-100 object-cover"></video>
                            <div x-show="!cameraOn" class="absolute inset-0 flex items-center justify-center">
                                {{-- The label below already says "Kamu": an icon here, so the two never sit on top of each other on a phone. --}}
                                <span class="inline-flex h-8 w-8 -translate-y-2 items-center justify-center rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-500 dark:text-slate-400 sm:h-12 sm:w-12 sm:-translate-y-1" aria-hidden="true">
                                    <svg class="h-4 w-4 sm:h-6 sm:w-6" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"/></svg>
                                </span>
                            </div>
                            <span x-show="cameraOn && expression" x-cloak x-text="expressionLabel()"
                                  :class="expression === 'tense' || expression === 'away' ? 'bg-amber-500/90' : (expression === 'surprised' ? 'bg-sky-600/90' : 'bg-emerald-600/90')"
                                  class="absolute right-1.5 top-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white sm:text-xs"></span>
                            <span class="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-white/90 dark:bg-[#15161b]/90 px-1.5 py-0.5 text-xs font-semibold">
                                <svg x-show="!isListening" class="h-3 w-3 text-rose-600 dark:text-rose-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" d="M3 3l18 18M9 9v3a3 3 0 005.1 2.1M15 9.3V6a3 3 0 00-5.9-.8M19 11a7 7 0 01-1.1 3.8M5 11a7 7 0 0011 5.7M12 18v3"/></svg>
                                <span x-show="isListening" x-cloak class="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
                                    <template x-for="i in 3" :key="i">
                                        <span class="w-[2px] rounded-full bg-sky-300 transition-all duration-75" :style="`height: ${Math.max(3, Math.min(10, micLevel * (0.25 + i * 0.12)))}px`"></span>
                                    </template>
                                </span>
                                {{ $isEn ? 'You' : 'Kamu' }}
                            </span>
                        </div>
                    </div>
                </section>

                {{-- Side panel: transcript (like the chat panel of a call) --}}
                <aside x-show="panel" x-cloak x-transition.opacity
                       class="fixed inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col bg-white dark:bg-[#15161b] ring-1 ring-slate-900/10 dark:ring-white/10 sm:inset-y-3 sm:right-3 sm:rounded-3xl xl:static xl:w-80 xl:shrink-0">
                    <div class="flex shrink-0 items-center justify-between px-4 pt-4">
                        <p class="text-sm font-bold">{{ $isEn ? 'Transcript' : 'Transkrip' }}</p>
                        <button type="button" @click="panel = false" class="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-slate-100" aria-label="{{ $isEn ? 'Close' : 'Tutup' }}">
                            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
                        </button>
                    </div>
                    <div x-ref="transcript" class="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-sm">
                        <template x-for="item in transcript" :key="item.id">
                            <div :class="item.sender === 'user' ? 'text-right' : ''">
                                <p class="mb-0.5 text-xs font-semibold text-slate-600 dark:text-slate-400" x-text="item.sender === 'user' ? t('Kamu', 'You') : '{{ $examinerName }}'"></p>
                                <p class="inline-block max-w-[92%] rounded-2xl px-3 py-2 text-left"
                                   :class="item.sender === 'user' ? 'bg-sky-100 dark:bg-sky-500/15 text-sky-900 dark:text-sky-300' : 'bg-slate-100 dark:bg-white/[0.06] text-slate-800 dark:text-slate-200'"
                                   x-text="item.message"></p>
                            </div>
                        </template>
                    </div>
                </aside>
            </div>

            {{-- Messages and typing box --}}
            <div class="mx-auto w-full max-w-3xl shrink-0 px-3 pt-3 sm:px-5">
                <div x-show="errorMessage" x-cloak class="mb-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-xl bg-rose-500/15 px-3 py-2 text-center text-sm text-rose-700 dark:text-rose-300" role="alert">
                    <span x-text="errorMessage"></span>
                    {{-- Voice answers: the kept recording is sent again (typed answers use the Send button below). --}}
                    <button type="button" x-show="failedForm && !typingMode" @click="retry()"
                            class="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-rose-500">{{ $isEn ? 'Send again' : 'Kirim ulang' }}</button>
                </div>
                <p x-show="!errorMessage && !typingMode && !liveAnswer" class="text-center text-xs text-slate-600 dark:text-slate-400"
                   x-text="hint || (status === 'long_turn' ? t('Ngomong sampai selesai, lalu ketuk mic', 'Talk until you are done, then tap the mic')
                        : status === 'listening' ? (holdToTalk
                            ? (holding ? t('Lepas kalau sudah selesai', 'Let go when you are done') : t('Tahan mic sambil ngomong', 'Hold the mic while you talk'))
                            : (holding ? t('Mic nyala. Klik mic lagi kalau sudah selesai', 'Mic is on. Click it again when you are done') : t('Klik mic (atau Spasi) buat mulai ngomong', 'Click the mic (or Space) to start talking')))
                        : status === 'speaking' ? (holdToTalk ? t('Mau motong? Tahan mic', 'Want to cut in? Hold the mic') : t('Mau motong? Klik mic', 'Want to cut in? Click the mic'))
                        : '\u00a0')"></p>
                <template x-if="typingMode">
                    <form @submit.prevent="status === 'error' ? retry() : submitAnswer()" class="flex items-end gap-2">
                        <textarea x-model="typed" rows="1" :disabled="!(status === 'listening' || status === 'long_turn' || status === 'error')"
                                  @keydown.enter="if (!$event.shiftKey) { $event.preventDefault(); status === 'error' ? retry() : submitAnswer() }"
                                  placeholder="{{ $isEn ? 'Type your answer, Enter to send' : 'Ketik jawabanmu, Enter untuk kirim' }}"
                                  class="flex-1 resize-none rounded-2xl border-0 bg-slate-900/[0.06] dark:bg-white/[0.08] px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 disabled:opacity-50"></textarea>
                        <button type="submit" :disabled="!typed.trim()" class="h-12 shrink-0 rounded-full bg-slate-900 dark:bg-white px-5 text-sm font-bold text-white dark:text-slate-900 disabled:opacity-40">
                            {{ $isEn ? 'Send' : 'Kirim' }}
                        </button>
                    </form>
                </template>
            </div>

            {{-- Control bar: camera, hold-to-talk mic, menu, end --}}
            <div class="flex shrink-0 items-center justify-center gap-4 px-3 py-3 sm:gap-6 sm:py-4">
                {{-- Camera --}}
                <button type="button" @click="toggleCamera()"
                        class="inline-flex h-12 w-12 items-center justify-center rounded-full transition"
                        :class="cameraOn ? 'bg-slate-900/[0.06] dark:bg-white/[0.08] hover:bg-slate-900/10 dark:hover:bg-white/10' : 'bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-600 dark:text-slate-400 hover:bg-slate-900/10 dark:hover:bg-white/10'"
                        :aria-label="cameraOn ? t('Matikan kamera', 'Turn camera off') : t('Nyalakan kamera', 'Turn camera on')"
                        :title="cameraOn ? t('Matikan kamera', 'Turn camera off') : t('Nyalakan kamera (kontak mata & ekspresi, diproses di perangkatmu)', 'Turn camera on (eye contact & expression, processed on your device)')">
                    <svg x-show="cameraOn" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z"/></svg>
                    <svg x-show="!cameraOn" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M12 18.75H4.5a2.25 2.25 0 01-2.25-2.25V9m12.841 9.091L16.5 19.5m-1.409-1.409c.407-.407.659-.97.659-1.591v-9a2.25 2.25 0 00-2.25-2.25h-9c-.621 0-1.184.252-1.591.659m12.182 12.182L2.909 5.909M1.5 4.5l1.409 1.409"/></svg>
                </button>

                {{-- The mic: phone = hold to talk, release to send; desktop = click on, click off to send.
                     Turning it on while the examiner talks cuts in. Part 2: tap to finish. --}}
                <button type="button" data-ptt x-show="!typingMode" :disabled="!canPress"
                        @pointerdown.prevent="micDown($event)"
                        @pointerup="micUp()" @pointercancel="micUp()" @contextmenu.prevent
                        @keydown.enter.prevent="if (!$event.repeat) toggleMic()"
                        class="relative inline-flex h-[4.5rem] w-[4.5rem] touch-none select-none items-center justify-center rounded-full transition disabled:cursor-not-allowed"
                        :class="holding || status === 'long_turn' ? 'scale-110 bg-sky-500 text-white shadow-lg shadow-sky-500/40'
                            : (canPress ? 'bg-slate-900 dark:bg-[#1b1c22] text-white hover:bg-slate-800' : 'bg-slate-900/[0.06] dark:bg-white/[0.08] text-slate-400 dark:text-slate-500')"
                        :aria-pressed="holding"
                        :aria-label="status === 'long_turn' ? t('Selesai bicara', 'Done talking')
                            : (holdToTalk ? t('Tahan untuk bicara', 'Hold to talk') : (holding ? t('Matikan mic dan kirim', 'Turn mic off and send') : t('Nyalakan mic', 'Turn mic on')))"
                        :title="status === 'long_turn' ? t('Ketuk kalau sudah selesai', 'Tap when you are done')
                            : (holdToTalk ? t('Tahan untuk bicara', 'Hold to talk') : (holding ? t('Klik untuk mematikan mic dan kirim (atau Spasi)', 'Click to turn the mic off and send (or Space)') : t('Klik untuk menyalakan mic (atau Spasi)', 'Click to turn the mic on (or Space)')))">
                    <span x-show="holding || status === 'long_turn'" class="absolute inset-0 rounded-full bg-sky-400/40" :style="`transform: scale(${1 + Math.min(micLevel, 100) / 220})`"></span>
                    <svg class="pointer-events-none relative h-8 w-8" fill="currentColor" viewBox="0 0 24 24"><path d="M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3z"/><path d="M19 11a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.92V20H8a1 1 0 100 2h8a1 1 0 100-2h-3v-2.08A7 7 0 0019 11z"/></svg>
                </button>

                {{-- Everything else, out of the way --}}
                <div x-data="{ more: false }" class="relative">
                    <button type="button" @click="more = !more" @click.outside="more = false"
                            class="inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] transition hover:bg-slate-900/10 dark:hover:bg-white/10" :aria-expanded="more" :aria-label="t('Menu lainnya', 'More')" :title="t('Lainnya', 'More')">
                        <svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
                    </button>
                    <div x-show="more" x-cloak x-transition.opacity class="absolute bottom-14 left-1/2 z-40 w-64 -translate-x-1/2 rounded-2xl bg-slate-100 dark:bg-white/[0.06] p-1.5 text-left text-sm shadow-xl ring-1 ring-slate-900/10 dark:ring-white/10">
                        <button type="button" @click="more = false; repeatQuestion()" :disabled="status !== 'listening'"
                                class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-40">
                            <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992V4.356M2.985 19.644v-4.992h4.992m0 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182"/></svg>
                            {{ $isEn ? 'Repeat the question' : 'Ulangi pertanyaan' }}
                        </button>
                        <button type="button" @click="captions = !captions" :aria-pressed="captions"
                                class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]">
                            <span class="inline-flex w-4 shrink-0 justify-center text-xs font-black">CC</span>
                            <span class="flex-1" x-text="captions ? t('Sembunyikan teks', 'Hide captions') : t('Tampilkan teks', 'Show captions')"></span>
                        </button>
                        <button type="button" x-show="speechSupported || aiStatus?.stt_local || aiStatus?.stt_cloud"
                                @click="more = false; stopListening(true); holding = false; voiceMode = typingMode ? (((aiStatus?.stt_local || aiStatus?.stt_cloud) && micReady && !aiStatus?.prefer_browser_stt) ? 'local' : (speechSupported ? 'browser' : ((aiStatus?.stt_local || aiStatus?.stt_cloud) && micReady ? 'local' : 'typing'))) : 'typing'"
                                class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]">
                            <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path stroke-linecap="round" d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>
                            <span x-text="typingMode ? t('Jawab pakai suara', 'Answer by voice') : t('Ketik saja', 'Type instead')"></span>
                        </button>
                        <button type="button" @click="more = false; panel = !panel" :aria-pressed="panel"
                                class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]">
                            <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"/></svg>
                            <span x-text="panel ? t('Tutup transkrip', 'Close transcript') : t('Lihat transkrip', 'Show transcript')"></span>
                        </button>
                        <p x-show="engine" class="mt-1 flex items-center gap-2 border-t border-slate-900/10 px-3 pb-1.5 pt-2.5 text-xs text-slate-600 dark:text-slate-400">
                            <span class="h-1.5 w-1.5 shrink-0 rounded-full" :class="engine === 'offline_composer' ? 'bg-amber-400' : 'bg-emerald-400'"></span>
                            <span x-text="engine === 'offline_composer' ? t('AI belum aktif, pakai jawaban cadangan', 'AI is off, using fallback replies') : t('AI aktif', 'AI is on')"></span>
                        </p>
                    </div>
                </div>

                {{-- Leave --}}
                <button type="button" @click="if (confirm(isCoach ? t('Tutup teleponnya dan lihat catatan ngobrol tadi?', 'Hang up and see your notes from the chat?') : t('Akhiri sesi dan lihat rapor dari jawaban sejauh ini?', 'End the session and see the report for answers so far?'))) finish()"
                        class="inline-flex h-12 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-bold transition hover:bg-rose-500">
                    <svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.956.956 0 010-1.36C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.72c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28a11.27 11.27 0 00-2.67-1.85.996.996 0 01-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z"/></svg>
                    <span class="hidden sm:inline">{{ $isEn ? 'End' : 'Akhiri' }}</span>
                </button>
            </div>
        </div>
    </div>
</x-exam-layout>
