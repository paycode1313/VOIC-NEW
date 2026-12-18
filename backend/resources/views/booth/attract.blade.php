@php
    $blueprint = app(\App\Services\Exam\ExamBlueprint::class);
    $glows = ['amber' => '245 158 11', 'indigo' => '99 102 241', 'violet' => '139 92 246'];
    // What each caller "says" when calling in: the start of the real call opening (config exam.modes.*.coach).
    $lines = [
        'wawancara' => 'Halo, aku HR yang bakal ngobrol sama kamu hari ini. Santai aja ya. So, kamu lagi ngincer posisi apa nih?',
        'sidang' => 'Halo, saya dosen penguji. Santai aja, ini bukan sidang. Penelitianmu basically tentang apa sih?',
        'pitching' => 'Halo, saya investor. Anggap aja kita lagi ngopi, no pressure. Jadi, startup kamu ngapain sih?',
    ];
    $callers = collect($modes)->map(fn ($mode, $key) => [
        'mode' => $key,
        'name' => $mode['examiner']['name'],
        'title' => $blueprint->text($mode['examiner']['title'], 'id'),
        'avatar' => asset($mode['examiner']['avatar']),
        'glow' => $glows[$mode['accent']] ?? '99 102 241',
        'line' => $lines[$key] ?? $blueprint->text($mode['title'], 'id'),
    ])->values();
@endphp

<x-exam-layout title="Selamat datang" :call="true" :full-height="true">
    <div x-data="voicAttract(@js($callers))" x-init="start()"
         class="relative isolate flex h-full flex-col overflow-hidden" :style="'--glow: ' + caller.glow">

        {{-- Moving light in the colour of whoever is calling --}}
        <div class="pointer-events-none absolute -z-10 h-[70vmax] w-[70vmax] rounded-full opacity-60 blur-3xl transition-colors duration-1000 voic-drift [background:radial-gradient(circle,rgb(var(--glow)/0.55),transparent_65%)]" style="left: 35%; top: -20%"></div>
        <div class="pointer-events-none absolute -z-10 h-[50vmax] w-[50vmax] rounded-full opacity-40 blur-3xl voic-drift-slow [background:radial-gradient(circle,rgb(56_189_248/0.35),transparent_65%)]" style="left: -15%; bottom: -25%"></div>
        <div class="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"></div>

        {{-- Top bar --}}
        <div class="flex shrink-0 items-center justify-between px-6 py-4 lg:px-12">
            <img src="/images/logo/voic-logo-horizontal.svg" alt="VOIC" class="h-9 w-auto lg:h-11 dark:hidden" width="156" height="44"><img src="/images/logo/voic-logo-horizontal-dark.svg" alt="VOIC" class="hidden h-9 w-auto lg:h-11 dark:block" width="156" height="44">
            <div class="flex items-center gap-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
                @if ($today > 0)
                    <span class="hidden rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] px-3 py-1.5 sm:inline">{{ $today }} orang sudah ditelepon hari ini</span>
                @endif
                @include('booth.partials.net-status')
                <span class="rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] px-3 py-1.5">Innofest 2026</span>
                <span class="font-mono text-base text-slate-900 dark:text-slate-100" x-text="clock"></span>
            </div>
        </div>

        <div class="mx-auto grid min-h-0 w-full max-w-7xl flex-1 items-center gap-10 overflow-y-auto px-6 pb-6 lg:grid-cols-[1.1fr_1fr] lg:overflow-visible lg:px-12">
            {{-- Pitch --}}
            <div>
                <p class="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    <span class="h-2 w-2 animate-pulse rounded-full bg-emerald-400"></span>3 teman ngobrol AI lagi online
                </p>
                <h1 class="mt-5 text-5xl font-extrabold leading-[1.02] tracking-tight xl:text-6xl [@media(min-height:900px)]:xl:text-7xl">
                    Latihan ngomong<br><span class="bg-clip-text text-transparent transition-all duration-1000" :style="'background-image: linear-gradient(90deg, rgb(' + caller.glow + '), #7dd3fc)'">sambil nelpon AI.</span>
                </h1>
                <p class="mt-5 max-w-xl text-lg text-slate-600 dark:text-slate-400 xl:text-xl">
                    Video call santai sama HR, dosen penguji, atau investor. Ngobrol aja, boleh campur Indonesia-Inggris, mereka bales kayak orang beneran. Bukan tes, nggak ada nilai.
                </p>

                <ol class="mt-6 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
                    @foreach (['Tulis nama', 'Pilih mau nelpon siapa', 'Ngobrol maks. '.config('exam.coach_minutes').' menit', 'Dapat catatan singkat'] as $n => $step)
                        <li class="rounded-2xl bg-slate-900/[0.06] dark:bg-white/[0.08] px-3 py-3 ring-1 ring-slate-900/10 dark:ring-white/10">
                            <span class="text-xs font-bold text-slate-600 dark:text-slate-400">0{{ $n + 1 }}</span>
                            <p class="mt-0.5 text-sm font-semibold leading-snug">{{ $step }}</p>
                        </li>
                    @endforeach
                </ol>

                {{-- Or call a specific examiner --}}
                <div class="mt-6 flex flex-wrap gap-3">
                    @foreach ($callers as $c)
                        <form method="POST" action="{{ route('attract.pickup') }}">
                            @csrf
                            <input type="hidden" name="mode" value="{{ $c['mode'] }}">
                            <button type="submit" style="--glow: {{ $c['glow'] }}"
                                    class="group inline-flex items-center gap-3 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] py-1.5 pl-1.5 pr-5 text-left ring-1 ring-slate-900/10 dark:ring-white/10 transition hover:bg-slate-900/10 dark:hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                                <img src="{{ $c['avatar'] }}" alt="" class="h-11 w-11 rounded-full object-cover ring-2" style="--tw-ring-color: rgb(var(--glow))">
                                <span>
                                    <span class="block text-sm font-extrabold">{{ $c['name'] }}</span>
                                    <span class="block text-xs font-semibold" style="color: rgb(var(--glow))">{{ $c['title'] }}</span>
                                </span>
                            </button>
                        </form>
                    @endforeach
                </div>
            </div>

            {{-- Incoming call --}}
            <div class="flex flex-col items-center">
                <div class="relative w-full max-w-md rounded-[2rem] bg-slate-900/[0.06] dark:bg-white/[0.08] p-6 text-center shadow-2xl shadow-black/40 ring-1 ring-slate-900/10 dark:ring-white/10 backdrop-blur-xl [@media(min-height:900px)]:p-7">
                    <p class="text-sm font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400">Panggilan masuk…</p>

                    <div class="relative mx-auto mt-4 h-32 w-32 [@media(min-height:900px)]:mt-6 [@media(min-height:900px)]:h-48 [@media(min-height:900px)]:w-48">
                        <span class="voic-ring absolute inset-0 rounded-full border-2" style="border-color: rgb(var(--glow) / 0.7)"></span>
                        <span class="voic-ring absolute inset-0 rounded-full border-2 [animation-delay:600ms]" style="border-color: rgb(var(--glow) / 0.5)"></span>
                        <span class="voic-ring absolute inset-0 rounded-full border-2 [animation-delay:1200ms]" style="border-color: rgb(var(--glow) / 0.3)"></span>
                        <template x-for="(c, n) in callers" :key="c.mode">
                            <img :src="c.avatar" alt="" x-show="n === i" x-transition.opacity.duration.500ms
                                 class="absolute inset-0 h-full w-full rounded-full object-cover ring-4 ring-white/90 voic-shake">
                        </template>
                    </div>

                    <h2 class="mt-4 text-3xl font-extrabold tracking-tight" x-text="caller.name"></h2>
                    <p class="mt-1 text-base font-semibold transition-colors duration-700" :style="'color: rgb(' + caller.glow + ')'" x-text="caller.title"></p>

                    {{-- Live caption, typed out like the real call --}}
                    <div class="mt-4 flex min-h-[4.75rem] items-start rounded-2xl bg-white/90 dark:bg-[#15161b]/90 px-4 py-3 text-left">
                        <span class="mr-2 mt-1.5 flex h-3 shrink-0 items-end gap-[2px]" aria-hidden="true">
                            <span class="voic-eq w-[3px] rounded-full bg-slate-900 dark:bg-[#1b1c22]"></span><span class="voic-eq w-[3px] rounded-full bg-slate-900 dark:bg-[#1b1c22] [animation-delay:150ms]"></span><span class="voic-eq w-[3px] rounded-full bg-slate-900 dark:bg-[#1b1c22] [animation-delay:300ms]"></span>
                        </span>
                        <p class="text-base leading-relaxed text-slate-900 dark:text-slate-100" aria-live="off"><span x-text="typed"></span><span class="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-slate-900/70 align-middle"></span></p>
                    </div>

                    <div class="mt-5 flex items-start justify-center gap-14">
                        <div class="flex flex-col items-center gap-2">
                            <button type="button" @click="next(true)" aria-label="Telepon berikutnya"
                                    class="inline-flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-900/40 transition hover:scale-105 hover:bg-rose-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                                <svg class="h-7 w-7 rotate-[135deg]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg>
                            </button>
                            <span class="text-sm font-semibold text-slate-600 dark:text-slate-400">Lainnya</span>
                        </div>
                        <form method="POST" action="{{ route('attract.pickup') }}" class="flex flex-col items-center gap-2">
                            @csrf
                            <input type="hidden" name="mode" :value="caller.mode">
                            <button type="submit" aria-label="Angkat telepon"
                                    class="voic-bounce inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-900/50 transition hover:scale-105 hover:bg-emerald-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                                <svg class="h-9 w-9" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg>
                            </button>
                            <span class="text-base font-bold">Angkat</span>
                        </form>
                    </div>
                </div>

                {{-- Phones (hidden while the QR would point at this laptop's own localhost: the phone gets nowhere) --}}
                @if ($phoneReachable)
                <div class="mt-4 flex items-center gap-4 rounded-2xl bg-slate-900/[0.06] dark:bg-white/[0.08] p-3 pr-5 ring-1 ring-slate-900/10 dark:ring-white/10">
                    <div id="attract-qr" data-url="{{ $startUrl }}" class="h-20 w-20 shrink-0 rounded-xl bg-white dark:bg-[#15161b] p-1.5 [&_svg]:h-full [&_svg]:w-full"></div>
                    <div>
                        <p class="font-bold">Atau coba dari HP kamu</p>
                        <p class="mt-0.5 text-sm text-slate-600 dark:text-slate-400">Pindai, pilih mau nelpon siapa, ngobrol. Gratis, tanpa daftar.</p>
                    </div>
                </div>
                @endif
            </div>
        </div>
    </div>

    <script>
        // This tab is now the booth kiosk: other pages send it back here when a visitor walks away.
        try {
            if (new URLSearchParams(location.search).get('kiosk') === 'off') sessionStorage.removeItem('voic_kiosk');
            else sessionStorage.setItem('voic_kiosk', '1');
        } catch (e) {}

        function voicAttract(callers) {
            return {
                callers, i: 0, typed: '', clock: '', timer: null,
                get caller() { return this.callers[this.i] },
                start() {
                    const tick = () => this.clock = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                    tick(); setInterval(tick, 10000);
                    this.play();
                },
                play() {
                    clearTimeout(this.timer);
                    const line = this.caller.line;
                    let n = 0;
                    this.typed = '';
                    const type = () => {
                        this.typed = line.slice(0, ++n);
                        this.timer = n < line.length ? setTimeout(type, 38) : setTimeout(() => this.next(), 4500);
                    };
                    this.timer = setTimeout(type, 900);
                },
                next() {
                    this.i = (this.i + 1) % this.callers.length;
                    this.play();
                },
            };
        }
    </script>
    @include('booth.partials.qr', ['target' => 'attract-qr'])
</x-exam-layout>
