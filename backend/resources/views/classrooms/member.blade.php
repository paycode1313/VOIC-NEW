@php
    $points = $progress['points'];
    $latestCriteria = $points === [] ? [] : end($points)['criteria'];
    $barColor = fn (float $band) => $band >= 7 ? 'bg-emerald-500' : ($band >= 5.5 ? 'bg-amber-500' : 'bg-rose-500');
    $notes = $summary['notes'];
@endphp

<x-exam-layout :title="$student->name" :back="route('classrooms.show', $classroom)" :back-label="$classroom->name">
    <div class="mx-auto max-w-5xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
        <p class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{{ $classroom->name }}</p>
        <h1 class="mt-1 text-3xl font-extrabold sm:text-4xl">{{ $student->name }}</h1>
        <p class="mt-1 text-slate-600 dark:text-slate-400">
            {{ $summary['sessions'] }} telepon selesai · {{ $summary['minutes'] }} menit ngobrol · {{ number_format($summary['words'], 0, ',', '.') }} kata diucapkan{{ $summary['last_at'] ? ' · terakhir '.$summary['last_at']->locale('id')->diffForHumans() : '' }}
        </p>

        @if ($sessions->isEmpty())
            <div class="mt-8 rounded-3xl border border-black/5 dark:border-white/10 bg-white dark:bg-[#15161b] p-8 text-center">
                <p class="text-lg font-extrabold">Belum ada telepon</p>
                <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">Catatannya muncul di sini setelah {{ $student->name }} menutup telepon latihan pertamanya.</p>
            </div>
        @endif

        {{-- The notes written after the latest call --}}
        @if ($notes)
            <section class="mt-8 rounded-3xl border border-black/5 dark:border-white/10 bg-white dark:bg-[#15161b] p-6">
                <h2 class="text-lg font-extrabold">Catatan telepon terakhir</h2>
                <div class="mt-4 grid gap-5 md:grid-cols-2">
                    @foreach ([
                        ['Yang udah oke', $notes['strengths'] ?? [], 'text-emerald-600 dark:text-emerald-400', 'M5 13l4 4L19 7'],
                        ['Yang perlu dilatih', $notes['practice'] ?? [], 'text-amber-600 dark:text-amber-400', 'M12 8v4m0 4h.01'],
                    ] as [$heading, $items, $color, $icon])
                        <div>
                            <p class="text-sm font-bold text-slate-500 dark:text-slate-400">{{ $heading }}</p>
                            @if ($items === [])
                                <p class="mt-2 text-sm text-slate-400 dark:text-slate-500">–</p>
                            @else
                                <ul class="mt-2 space-y-2 text-sm">
                                    @foreach ($items as $item)
                                        <li class="flex gap-2"><svg class="mt-0.5 h-4 w-4 shrink-0 {{ $color }}" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="{{ $icon }}"/></svg><span>{{ $item }}</span></li>
                                    @endforeach
                                </ul>
                            @endif
                        </div>
                    @endforeach
                </div>
                @if (! empty($notes['phrases']))
                    <div class="mt-5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 p-4">
                        <p class="text-sm font-bold text-emerald-900 dark:text-emerald-300">Kalimat yang sempat dia pelajari</p>
                        <ul class="mt-2 space-y-1.5 text-sm text-emerald-950 dark:text-emerald-300">
                            @foreach ($notes['phrases'] as $phrase)
                                <li>“{{ $phrase }}”</li>
                            @endforeach
                        </ul>
                    </div>
                @endif
            </section>
        @endif

        {{-- Mock exams from before the web app became a call: band over time and the latest criteria --}}
        @if ($points !== [])
            <div class="mt-6 grid gap-6 md:grid-cols-[1.3fr_1fr]">
                <section class="rounded-3xl border border-black/5 dark:border-white/10 bg-white dark:bg-[#15161b] p-6">
                    <div class="flex items-baseline justify-between">
                        <h2 class="text-lg font-extrabold">Perkembangan band (ujian lama)</h2>
                        <p class="text-sm text-slate-500 dark:text-slate-400">terbaik {{ number_format($progress['best'], 1) }}</p>
                    </div>
                    <div class="mt-5 flex h-40 items-end gap-2" role="img" aria-label="Band score {{ count($points) }} ujian terakhir">
                        @foreach ($points as $point)
                            <a href="{{ $point['url'] }}" class="group flex h-full flex-1 flex-col items-center justify-end gap-1" title="{{ $point['label'] }} · {{ $point['date'] }} · {{ number_format($point['overall'], 1) }}">
                                <span class="text-[11px] font-bold text-slate-600 dark:text-slate-400">{{ number_format($point['overall'], 1) }}</span>
                                <span class="w-full max-w-10 shrink-0 rounded-t-lg {{ $barColor($point['overall']) }} opacity-80 transition group-hover:opacity-100" style="height: {{ round(max(4, $point['overall'] / 9 * 112)) }}px"></span>
                                <span class="text-[10px] text-slate-500 dark:text-slate-400">{{ $point['date'] }}</span>
                            </a>
                        @endforeach
                    </div>
                </section>

                <section class="rounded-3xl border border-black/5 dark:border-white/10 bg-white dark:bg-[#15161b] p-6">
                    <h2 class="text-lg font-extrabold">Kriteria di ujian terakhir</h2>
                    <div class="mt-4 space-y-3">
                        @foreach ($latestCriteria as $key => $band)
                            <div>
                                <div class="flex justify-between text-sm">
                                    <span @class(['font-semibold', 'text-rose-600 dark:text-rose-400' => $key === $progress['weakest']])>{{ $progress['labels'][$key] ?? $key }}{{ $key === $progress['weakest'] ? ' · perlu dilatih' : '' }}</span>
                                    <span class="font-mono">{{ number_format($band, 1) }}</span>
                                </div>
                                <div class="mt-1 h-2 rounded-full bg-slate-100 dark:bg-white/[0.06]"><div class="voic-grow h-2 rounded-full {{ $barColor($band) }}" style="width: {{ $band / 9 * 100 }}%"></div></div>
                            </div>
                        @endforeach
                    </div>
                </section>
            </div>
        @endif

        @if ($sessions->isNotEmpty())
            <section class="mt-6 overflow-hidden rounded-3xl border border-black/5 dark:border-white/10 bg-white dark:bg-[#15161b]">
                <h2 class="px-6 pb-2 pt-5 text-lg font-extrabold">Telepon</h2>
                <ul class="divide-y divide-slate-100 dark:divide-white/5">
                    @foreach ($sessions as $session)
                        @php
                            $report = $session->feedback_notes['exam_report'] ?? null;
                            $mode = $blueprint->hasMode($session->exam_mode) ? $blueprint->mode($session->exam_mode) : null;
                            $turns = $session->feedback_notes['coach_report']['stats']['turns'] ?? null;
                        @endphp
                        <li>
                            <a href="{{ route('exam.result', $session) }}" class="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
                                <div class="min-w-0">
                                    <p class="truncate font-semibold">{{ $session->scenario_type }}</p>
                                    <p class="text-xs text-slate-500 dark:text-slate-400">{{ $mode ? $blueprint->text($mode['examiner']['role'] ?? $mode['title'], 'id') : $session->exam_mode }}{{ $report ? ' · ujian lama' : ($turns ? ' · '.$turns.' giliran' : '') }} · {{ $session->created_at->locale('id')->translatedFormat('d M Y, H:i') }}</p>
                                </div>
                                @if ($report)
                                    <span class="font-display shrink-0 text-xl font-extrabold">{{ number_format((float) $report['overall_band'], 1) }}</span>
                                @else
                                    <span class="shrink-0 text-sm font-bold text-slate-600 dark:text-slate-400">{{ max(1, (int) round((int) $session->duration_seconds / 60)) }} mnt</span>
                                @endif
                            </a>
                        </li>
                    @endforeach
                </ul>
            </section>
        @endif

        <form method="POST" action="{{ route('classrooms.member.remove', [$classroom, $student]) }}" class="mt-10 text-center" onsubmit="return confirm('Keluarkan mahasiswa ini dari kelas? Kamu tidak bisa melihat catatan teleponnya lagi.')">
            @csrf
            @method('DELETE')
            <button type="submit" class="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline">Keluarkan dari kelas</button>
        </form>
    </div>
</x-exam-layout>
