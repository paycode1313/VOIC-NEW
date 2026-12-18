{{-- Board for a second screen (who already took a call today, no scores) at the booth (auto-refreshes). Dark, big type, readable from a few metres. --}}
<x-exam-layout title="Papan Booth" :call="true" :full-height="true">
    <meta http-equiv="refresh" content="20">
    <div class="relative isolate flex h-full flex-col overflow-hidden">
        <div class="pointer-events-none absolute -z-10 h-[70vmax] w-[70vmax] rounded-full opacity-50 blur-3xl voic-drift [background:radial-gradient(circle,rgb(99_102_241/0.5),transparent_65%)]" style="left: 40%; top: -30%"></div>
        <div class="pointer-events-none absolute -z-10 h-[50vmax] w-[50vmax] rounded-full opacity-40 blur-3xl voic-drift-slow [background:radial-gradient(circle,rgb(245_158_11/0.35),transparent_65%)]" style="left: -15%; bottom: -30%"></div>

        <div class="flex shrink-0 items-center justify-between px-8 py-5 lg:px-12">
            <img src="/images/logo/voic-logo-horizontal.svg" alt="VOIC" class="h-10 w-auto dark:hidden" width="142" height="40"><img src="/images/logo/voic-logo-horizontal-dark.svg" alt="VOIC" class="hidden h-10 w-auto dark:block" width="142" height="40">
            <span class="rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] px-4 py-1.5 text-sm font-semibold">Innofest 2026 · {{ now()->locale('id')->translatedFormat('d F') }}</span>
        </div>

        <div class="mx-auto grid min-h-0 w-full max-w-7xl flex-1 gap-8 overflow-y-auto px-8 pb-8 lg:grid-cols-[1.6fr_1fr] lg:px-12">
            <div class="flex min-h-0 flex-col">
                <p class="text-sm font-bold uppercase tracking-[0.25em] text-slate-600 dark:text-slate-400">Hari ini</p>
                <h1 class="mt-1 text-5xl font-extrabold tracking-tight xl:text-6xl">
                    @if ($count > 0)
                        {{ $count }} orang udah berani nelpon
                    @else
                        Siapa berani nelpon duluan?
                    @endif
                </h1>

                @if (empty($callers))
                    <div class="mt-8 flex flex-1 flex-col items-center justify-center rounded-3xl bg-slate-900/[0.06] dark:bg-white/[0.08] p-10 text-center ring-1 ring-slate-900/10 dark:ring-white/10">
                        <p class="text-2xl font-extrabold">Belum ada yang nelpon hari ini</p>
                        <p class="mt-2 text-lg text-slate-600 dark:text-slate-400">Jadi yang pertama di papan ini.</p>
                    </div>
                @else
                    {{-- Newest first, no scores: it is a call, not an exam. --}}
                    <ol class="mt-6 space-y-2.5">
                        @foreach ($callers as $i => $caller)
                            <li @class([
                                'flex items-center gap-5 rounded-2xl px-5 ring-1 ring-slate-900/10 dark:ring-white/10',
                                'bg-white/70 dark:bg-[#15161b]/70 py-4' => $i < 3,
                                'bg-white/40 dark:bg-[#15161b]/40 py-2.5' => $i >= 3,
                            ])>
                                <span class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xl" aria-hidden="true">📞</span>
                                <div class="min-w-0 flex-1">
                                    <p @class(['truncate font-extrabold', 'text-2xl' => $i < 3, 'text-lg' => $i >= 3])>{{ $caller['name'] }}</p>
                                    <p class="text-sm text-slate-600 dark:text-slate-400">nelpon {{ $caller['callee'] }} · {{ $caller['time'] }}</p>
                                </div>
                                <span @class(['font-extrabold tabular-nums text-slate-700 dark:text-slate-300', 'text-2xl' => $i < 3, 'text-lg' => $i >= 3])>{{ $caller['minutes'] }} mnt</span>
                            </li>
                        @endforeach
                    </ol>
                @endif
            </div>

            <div class="flex flex-col items-center justify-center rounded-[2rem] bg-slate-900/[0.06] dark:bg-white/[0.08] p-8 text-center ring-1 ring-slate-900/10 dark:ring-white/10 backdrop-blur-xl">
                <p class="text-3xl font-extrabold leading-tight">Coba sekarang,<br>gratis</p>
                <p class="mt-3 text-lg text-slate-600 dark:text-slate-400">HR Recruiter · Dosen Penguji · Investor</p>
                @if ($phoneReachable)
                    <div id="board-qr" data-url="{{ $startUrl }}" class="mt-6 h-60 w-60 rounded-3xl bg-white dark:bg-[#15161b] p-3 [&_svg]:h-full [&_svg]:w-full"></div>
                    <p class="mt-5 text-base font-semibold">Pindai, terus nelpon dari HP kamu</p>
                @else
                    {{-- The QR would point at this laptop's own localhost (VOIC_PUBLIC_URL not set): phones get nowhere. --}}
                    <p class="mt-6 text-xl font-semibold">Angkat teleponnya di laptop booth</p>
                @endif
            </div>
        </div>
    </div>
    @include('booth.partials.qr', ['target' => 'board-qr'])
</x-exam-layout>
