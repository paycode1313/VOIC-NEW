@props(['progress' => []])

{{--
    Pace and filler words from call to call (DashboardController::progress). Two small single-series bar charts,
    one measure each (no shared axis), the latest call darker and labelled, every bar hoverable/focusable,
    and a table for screen readers. Descriptive, never a score.
--}}
@php
    $fmt = fn (?float $value) => $value === null ? '–' : rtrim(rtrim(number_format($value, 1, ',', '.'), '0'), ',');
    $charts = [
        [
            'key' => 'wpm',
            'title' => 'Tempo bicara',
            'unit' => 'kata/menit',
            // A fixed floor for the scale, so two similar calls do not look like a big change.
            'max' => max(180, ...array_map(fn ($call) => (int) ($call['wpm'] ?? 0), $progress)),
        ],
        [
            'key' => 'fillers',
            'title' => 'Kata pengisi',
            'unit' => 'per 100 kata',
            'max' => max(8, ...array_map(fn ($call) => (float) ($call['fillers'] ?? 0), $progress)),
        ],
    ];
    $first = fn (string $key) => collect($progress)->pluck($key)->filter(fn ($value) => $value !== null)->first();
    $last = fn (string $key) => collect($progress)->pluck($key)->filter(fn ($value) => $value !== null)->last();
    $count = count($progress);
@endphp

<section {{ $attributes->merge(['class' => 'overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#15161b] p-6 shadow-2xs sm:rounded-3xl sm:p-7']) }} aria-labelledby="call-progress-title">
    <span class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 dark:bg-brand-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">Dari telepon ke telepon</span>
    <h2 id="call-progress-title" class="mt-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">Cara ngomongmu di {{ $count }} telepon terakhir</h2>

    <div class="mt-5 grid gap-6 sm:grid-cols-2">
        @foreach ($charts as $chart)
            @php
                $latest = $last($chart['key']);
            @endphp
            <div>
                <div class="flex items-baseline justify-between gap-2">
                    <h3 class="text-sm font-bold text-slate-800 dark:text-slate-200">{{ $chart['title'] }}</h3>
                    <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{{ $chart['unit'] }}</span>
                </div>

                <div class="mt-3 flex h-28 items-end gap-1.5 border-b border-slate-200 dark:border-white/10" aria-hidden="true">
                    @foreach ($progress as $i => $call)
                        @php
                            $value = $call[$chart['key']];
                            $isLast = $i === $count - 1;
                            $height = $value === null ? 0 : max(4, (int) round(100 * $value / $chart['max']));
                        @endphp
                        <div class="group relative flex h-full flex-1 items-end justify-center outline-none" tabindex="0">
                            @if ($value !== null)
                                @if ($isLast)
                                    <span class="absolute left-1/2 -translate-x-1/2 text-[11px] font-extrabold tabular-nums text-slate-900 dark:text-slate-100" style="bottom: calc({{ $height }}% + 4px)">{{ $fmt($value) }}</span>
                                @endif
                                <div class="w-full max-w-7 rounded-t {{ $isLast ? 'bg-brand-600' : 'bg-brand-200 group-hover:bg-brand-300 group-focus:bg-brand-300' }}" style="height: {{ $height }}%"></div>
                            @else
                                <div class="h-1 w-full max-w-7 rounded-t bg-slate-100 dark:bg-white/[0.06]"></div>
                            @endif
                            <div class="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max max-w-[11rem] -translate-x-1/2 rounded-lg bg-slate-900 dark:bg-[#1b1c22] px-2.5 py-1.5 text-[11px] leading-snug text-white shadow-lg group-hover:block group-focus:block">
                                <span class="block font-bold">{{ $call['date'] }} · {{ $value === null ? 'belum terhitung' : $fmt($value).' '.$chart['unit'] }}</span>
                                <span class="block truncate text-slate-300">{{ $call['title'] }}</span>
                            </div>
                        </div>
                    @endforeach
                </div>
                <div class="mt-1.5 flex justify-between text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                    <span>{{ $progress[0]['date'] ?? '' }}</span>
                    <span>{{ $progress[$count - 1]['date'] ?? '' }}</span>
                </div>

                <p class="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    @if ($chart['key'] === 'wpm')
                        @if ($latest !== null)
                            @php
                                [$paceMin, $paceMax] = [\App\Services\Exam\SpeakingAnalyzer::PACE_MIN, \App\Services\Exam\SpeakingAnalyzer::PACE_MAX];
                            @endphp
                            Telepon terakhir <strong class="font-bold text-slate-800 dark:text-slate-200">{{ $latest }} kata per menit</strong>. Yang enak didengar biasanya {{ $paceMin }}–{{ $paceMax }}{{ match (true) {
                                $latest > $paceMax => ': coba tarik napas di antara kalimat.',
                                $latest < $paceMin => ': jeda panjang wajar kok, coba sambung ceritanya tanpa berhenti lama.',
                                default => ', dan kamu udah di situ.',
                            } }}
                        @else
                            Tempo dihitung kalau kamu ngomong minimal 10 detik.
                        @endif
                    @else
                        @if ($latest !== null)
                            “Eh”, “hmm”, “kayak” dan sejenisnya: <strong class="font-bold text-slate-800 dark:text-slate-200">{{ $fmt($latest) }} per 100 kata</strong> di telepon terakhir{{ $first('fillers') !== null && $count > 1 ? ', '.$fmt($first('fillers')).' di telepon pertama grafik ini' : '' }}. Jeda diam lebih enak didengar daripada “eh”.
                        @else
                            Dihitung kalau kamu ngomong minimal 20 kata dalam satu telepon.
                        @endif
                    @endif
                </p>
            </div>
        @endforeach
    </div>

    <table class="sr-only">
        <caption>Tempo bicara dan kata pengisi per telepon, dari yang paling lama</caption>
        <thead><tr><th scope="col">Telepon</th><th scope="col">Tempo (kata/menit)</th><th scope="col">Kata pengisi per 100 kata</th></tr></thead>
        <tbody>
            @foreach ($progress as $call)
                <tr><th scope="row">{{ $call['date'] }}, {{ $call['title'] }}</th><td>{{ $call['wpm'] ?? '–' }}</td><td>{{ $fmt($call['fillers']) }}</td></tr>
            @endforeach
        </tbody>
    </table>
</section>
