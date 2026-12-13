@php
    $isEn = $language === 'en';
    $accent = config('exam.accents')[$mode['accent']] ?? config('exam.accents.indigo');
    $stats = $report['stats'];
    $minutes = intdiv((int) $session->duration_seconds, 60);
    $seconds = (int) $session->duration_seconds % 60;
    $fillerWords = (array) config('exam.fillers', []);
    $coachName = $blueprint->text($mode['examiner']['role'] ?? $mode['examiner']['name'], $language);
    // "Ngobrol dengan Investor · Aplikasi kasir UMKM": the topic, since the title already names who they called.
    $topic = str_contains((string) $session->scenario_type, ' · ') ? \Illuminate\Support\Str::after($session->scenario_type, ' · ') : null;
@endphp

<x-exam-layout :title="$isEn ? 'Call notes' : 'Catatan telepon'" :back="route('exam.index', $isEn ? ['lang' => 'en'] : [])">
    <div class="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">

        <section class="rounded-3xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-white/[0.03] sm:p-8">
            <div class="flex items-start gap-4">
                <img src="{{ asset($mode['examiner']['avatar']) }}" alt="" class="h-14 w-14 rounded-full object-cover">
                <div>
                    <span class="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold {{ $accent['soft'] }}">
                        @include('exam.partials.icon', ['name' => $mode['icon'], 'class' => 'h-4 w-4'])
                        {{ $report['coach_title'] ?: $coachName }}{{ $topic ? ' · '.$topic : '' }}
                    </span>
                    <h1 class="mt-3 text-3xl font-extrabold tracking-tight">{{ $isEn ? 'Notes from your call' : 'Catatan dari obrolan tadi' }}</h1>
                    <p class="mt-1 text-slate-600 dark:text-slate-400">{{ $isEn ? 'No score, just what to keep and what to practise next.' : 'Tanpa nilai. Ini yang sudah bagus dan yang perlu kamu latih berikutnya.' }}</p>
                </div>
            </div>
            <div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                @foreach ([
                    [$isEn ? 'Duration' : 'Durasi', $minutes.':'.str_pad((string) $seconds, 2, '0', STR_PAD_LEFT)],
                    [$isEn ? 'Your turns' : 'Giliran bicara', $stats['turns']],
                    [$isEn ? 'Pace' : 'Tempo', $stats['average_wpm'] ? $stats['average_wpm'].($isEn ? ' wpm' : ' kata/mnt') : '–'],
                    [$isEn ? 'Filler words' : 'Kata pengisi', $stats['filler_count']],
                ] as [$label, $value])
                    <div class="rounded-2xl bg-[#f6f6f3] px-4 py-3 dark:bg-white/5">
                        <p class="text-xs font-semibold text-slate-500">{{ $label }}</p>
                        <p class="mt-0.5 text-xl font-extrabold">{{ $value }}</p>
                    </div>
                @endforeach
            </div>
        </section>

        @include('exam.partials.coach-notes', ['loadable' => ! $shared, 'hearable' => ! $shared])
        @unless ($shared)
            <script>
                // A "Dengar" button beside a sentence in the notes: the examiner's voice from the server, or the
                // browser's own voice in the sentence's language when no voice answers. One sentence at a time.
                window.voicPhrase = function (url, text, lang) {
                    return {
                        state: 'idle',
                        player: null,
                        stopOthers() { window.dispatchEvent(new CustomEvent('voic-phrase-stop')); },
                        init() { window.addEventListener('voic-phrase-stop', () => this.stop()); },
                        stop(all = true) {
                            if (this.player) { this.player.pause(); this.player = null; }
                            if (all && 'speechSynthesis' in window) speechSynthesis.cancel();
                            this.state = 'idle';
                        },
                        speak(language) {
                            if (!('speechSynthesis' in window)) { this.state = 'idle'; return; }
                            const utterance = new SpeechSynthesisUtterance(text);
                            utterance.lang = language === 'en' ? 'en-US' : 'id-ID';
                            utterance.rate = 0.95;
                            utterance.onend = utterance.onerror = () => { this.state = 'idle'; };
                            speechSynthesis.cancel();
                            speechSynthesis.speak(utterance);
                            this.state = 'playing';
                        },
                        async toggle() {
                            if (this.state !== 'idle') { this.stop(); return; }
                            this.stopOthers();
                            this.state = 'loading';
                            // Created and started inside the tap: iOS Safari only lets an element play later if it
                            // was started by the tap itself (the voice arrives after a request).
                            const player = new Audio();
                            player.muted = true;
                            player.play().catch(() => {});
                            let language = lang;
                            try {
                                // The online voice sometimes takes 10 s for one sentence: after 5 s the browser says it.
                                const controller = new AbortController();
                                setTimeout(() => controller.abort(), 5000);
                                const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
                                const data = response.ok ? await response.json() : {};
                                language = data.language || lang;
                                if (data.audio_url && this.state === 'loading') {
                                    player.src = data.audio_url;
                                    player.muted = false;
                                    player.onended = () => { this.player = null; this.state = 'idle'; };
                                    this.player = player;
                                    await player.play();
                                    this.state = 'playing';
                                    return;
                                }
                            } catch (e) {}
                            if (this.state === 'loading') this.speak(language);
                        },
                    };
                };
            </script>
        @endunless
        @if (! $shared && ($report['summary_source'] ?? null) === 'pending')
            {{-- The notes are on screen at once; the AI's version arrives here a few seconds later. --}}
            <div hidden x-data x-init="
                fetch(@js(route('exam.improvements', $session)), { method: 'POST', headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content, Accept: 'application/json' } })
                    .then((response) => response.ok ? response.json() : Promise.reject(response.status))
                    .then((data) => { const block = document.querySelector('[data-coach-notes]'); if (block && data.notes) block.outerHTML = data.notes; })
                    .catch(() => document.querySelectorAll('[data-improved-spinner]').forEach((spinner) => spinner.remove()))
            "></div>
        @endif

        @unless ($shared)
            <section class="mt-4 flex flex-col items-center gap-5 rounded-3xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03] sm:flex-row">
                @if ($shareUrl && $phoneQr)
                    <div id="report-qr" data-url="{{ $shareUrl }}" class="h-36 w-36 shrink-0 rounded-xl bg-white p-1.5 [&_svg]:h-full [&_svg]:w-full" aria-label="{{ $isEn ? 'QR code to these notes' : 'QR code catatan ini' }}"></div>
                @endif
                <div class="flex-1 text-center sm:text-left">
                    @if ($shareUrl && $phoneQr)
                        <p class="font-bold">{{ $isEn ? 'Take these notes home' : 'Bawa pulang catatan ini' }}</p>
                        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">{{ $isEn ? 'Scan with your phone. Valid for 7 days.' : 'Pindai dengan kamera HP. Berlaku 7 hari.' }}</p>
                    @else
                        <p class="font-bold">{{ $isEn ? 'Keep practising' : 'Lanjut latihan' }}</p>
                    @endif
                    <div class="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                        <a href="{{ route('exam.setup', ['mode' => $modeKey] + ($isEn ? ['lang' => 'en'] : [])) }}" class="rounded-full bg-slate-900 px-4 py-2 text-sm font-bold text-white dark:bg-white dark:text-slate-900">{{ $isEn ? 'Chat again' : 'Ngobrol lagi' }}</a>
                        @if (\App\Http\Controllers\Web\BoothController::isUnlocked(request()))
                            <form method="POST" action="{{ route('booth.next') }}">@csrf<button class="rounded-full bg-emerald-400 px-4 py-2 text-sm font-bold text-slate-900">{{ $isEn ? 'Next visitor' : 'Pengunjung berikutnya' }}</button></form>
                        @endif
                    </div>
                    @if ($canManage)
                        <form method="POST" action="{{ route('exam.destroy', $session) }}" class="mt-3" onsubmit="return confirm('{{ $isEn ? 'Delete this chat and recordings permanently?' : 'Hapus obrolan dan rekaman ini secara permanen?' }}')">
                            @csrf
                            @method('DELETE')
                            <button type="submit" class="text-xs font-semibold text-rose-600 hover:underline">{{ $isEn ? 'Delete my data' : 'Hapus data saya' }}</button>
                        </form>
                    @endif
                </div>
            </section>
            @if ($shareUrl && $phoneQr)
                @include('booth.partials.qr', ['target' => 'report-qr'])
            @endif
        @endunless

        {{-- Full conversation --}}
        <section class="mt-6 rounded-3xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03] sm:p-6">
            <h2 class="font-bold">{{ $isEn ? 'The conversation' : 'Isi obrolan' }}</h2>
            @if ($canRate)
                <p class="mt-1 text-xs text-slate-500">{{ $isEn ? 'Rate the coach: 👍 helpful and natural, 👎 off. Good replies train the local AI.' : 'Nilai balasan coach: 👍 membantu & natural, 👎 kurang pas. Balasan yang bagus dipakai melatih AI lokal.' }}</p>
            @endif
            <div class="mt-4 space-y-3 text-sm">
                @foreach ($transcript as $line)
                    @php $rateable = $canRate && $line->sender === 'ai' && in_array($line->meta['kind'] ?? null, ['coach', 'coach_close'], true); @endphp
                    <div class="flex gap-3 {{ $line->sender === 'user' ? 'flex-row-reverse text-right' : '' }}"
                         @if ($rateable) x-data="{ rating: @js($line->meta['rating'] ?? null), async rate(value) { this.rating = value; await fetch(@js(route('exam.rate', [$session, $line->id])), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content }, body: JSON.stringify({ rating: value }) }) } }" @endif>
                        <div class="max-w-[85%]">
                            <p class="mb-0.5 text-[11px] font-semibold text-slate-400">{{ $line->sender === 'user' ? ($isEn ? 'You' : 'Kamu') : $coachName }}</p>
                            <p class="inline-block rounded-2xl px-3 py-2 text-left leading-relaxed {{ $line->sender === 'user' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-[#f6f6f3] dark:bg-white/5' }}">{{ $line->message }}</p>
                            @if ($canManage && $line->sender === 'user' && ! empty($line->meta['recording']))
                                <audio controls preload="none" class="mt-1 h-8 w-full max-w-xs" src="{{ route('exam.recording', [$session, $line->id]) }}"></audio>
                            @endif
                            @if ($rateable)
                                <div class="mt-1 flex gap-1">
                                    <button type="button" @click="rate('good')" :class="rating === 'good' ? 'bg-emerald-100 dark:bg-emerald-500/20' : 'opacity-40 hover:opacity-100'" class="rounded-full px-1.5 py-0.5" aria-label="{{ $isEn ? 'Helpful' : 'Membantu' }}">👍</button>
                                    <button type="button" @click="rate('bad')" :class="rating === 'bad' ? 'bg-rose-100 dark:bg-rose-500/20' : 'opacity-40 hover:opacity-100'" class="rounded-full px-1.5 py-0.5" aria-label="{{ $isEn ? 'Not helpful' : 'Kurang pas' }}">👎</button>
                                </div>
                            @endif
                        </div>
                    </div>
                @endforeach
            </div>
        </section>
    </div>
</x-exam-layout>
