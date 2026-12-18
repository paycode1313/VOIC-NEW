@php
    $engineLabel = ['local_llm' => 'AI lokal aktif', 'ollama_cloud' => ($status['model'] ?? 'Model').' (cloud) aktif', 'openrouter' => ($status['model'] ?? 'Model').' (OpenRouter) aktif', 'cloud_llm' => 'AI cloud aktif', 'offline_composer' => 'AI offline · mode cadangan'][$status['engine']] ?? $status['engine'];
    $healthy = in_array($status['engine'], ['local_llm', 'ollama_cloud', 'openrouter', 'cloud_llm'], true);
@endphp

<x-exam-layout title="Operator Booth">
    <div class="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <h1 class="flex flex-wrap items-center gap-3 text-2xl font-extrabold tracking-tight">Operator booth @include('booth.partials.net-status')</h1>
            <div class="flex gap-2">
                <a href="{{ route('attract') }}" class="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-200 dark:bg-white dark:text-slate-900">Buka layar sambut</a>
                <a href="{{ route('booth.board') }}" target="_blank" class="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10">Buka papan booth ↗</a>
                <form method="POST" action="{{ route('booth.lock') }}">@csrf<button class="rounded-full px-4 py-2 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/10">Kunci</button></form>
            </div>
        </div>

        @unless ($phoneReachable)
            <div class="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20">
                <p class="font-bold">QR belum bisa dibuka dari HP</p>
                <p class="mt-1">Semua QR (catatan pengunjung dan "Mulai dari HP") mengarah ke <span class="font-mono">{{ $startUrl }}</span>, yang hanya jalan di laptop ini. Isi <span class="font-mono">VOIC_PUBLIC_URL</span> di <span class="font-mono">backend/.env</span> dengan IP LAN laptop (mis. <span class="font-mono">http://192.168.1.50:8000</span>) atau alamat tunnel, lalu jalankan ulang VOIC. Sampai saat itu catatan pengunjung tampil tanpa QR.</p>
            </div>
        @endunless

        <div class="mt-6 grid gap-4 md:grid-cols-[1.4fr_1fr]">
            {{-- Next visitor: the one button operators press most --}}
            <form method="POST" action="{{ route('booth.next') }}" class="rounded-3xl bg-indigo-50 dark:bg-indigo-500/10 p-6 text-slate-900 dark:text-slate-100 ring-1 ring-indigo-100 dark:ring-indigo-500/25">
                @csrf
                <p class="text-sm font-semibold opacity-70">Setelah pengunjung selesai</p>
                <button type="submit" class="mt-3 w-full rounded-2xl bg-indigo-600 px-6 py-5 text-xl font-extrabold text-white hover:bg-indigo-500 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800">
                    Pengunjung berikutnya →
                </button>
                <p class="mt-3 text-xs opacity-70">Menghapus sesi tamu di browser ini lalu membuka halaman pilih mode.</p>
            </form>

            <div class="rounded-3xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-white/[0.03]">
                <p class="text-sm font-bold">Status AI</p>
                <p class="mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold {{ $healthy ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300' }}">
                    <span class="h-2 w-2 rounded-full {{ $healthy ? 'bg-emerald-500' : 'bg-amber-500' }}"></span>{{ $engineLabel }}{{ $status['model'] ? ' · '.$status['model'] : '' }}
                </p>
                <ul class="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                    <li>{{ $status['stt_local'] ? '✓' : '–' }} Telinga lokal (Whisper)</li>
                    <li>{{ $status['tts_local'] ? '✓' : '–' }} Suara lokal (Piper)</li>
                </ul>
                @if ($status['reason'])
                    <p class="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">{{ $status['reason'] }}<br><span class="font-mono">{{ $status['fix'] }}</span></p>
                @endif

                {{-- What really happened in the last 15 minutes (refreshes every 15 s) --}}
                <div x-data="{ h: null, async load() { try { const r = await fetch(@js(route('booth.health')), { headers: { Accept: 'application/json' } }); if (r.ok) this.h = await r.json() } catch (e) {} },
                              pct(n) { return this.h && this.h.turns.total ? Math.round(100 * n / this.h.turns.total) : 0 } }"
                     x-init="load(); setInterval(() => load(), 15000)" class="mt-4 border-t border-black/5 pt-4 dark:border-white/10" data-ai-health>
                    <div class="flex items-center justify-between gap-2">
                        <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">15 menit terakhir</p>
                        <span x-show="h" x-cloak class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
                              :class="{ green: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300', amber: 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300', red: 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300' }[h?.level]">
                            <span class="h-2 w-2 rounded-full" :class="{ green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-rose-500 animate-pulse' }[h?.level]"></span>
                            <span x-text="{ green: 'Lancar', amber: 'Perlu dipantau', red: 'Banyak cadangan' }[h?.level]"></span>
                        </span>
                    </div>
                    <template x-if="h && h.turns.total === 0">
                        <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Belum ada balasan AI.</p>
                    </template>
                    <template x-if="h && h.turns.total > 0">
                        <div>
                            <div class="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="img" :aria-label="`Cloud ${pct(h.turns.cloud)} persen, AI lokal ${pct(h.turns.local)} persen, cadangan ${pct(h.turns.composer)} persen`">
                                <span class="bg-emerald-500" :style="`width:${pct(h.turns.cloud)}%`"></span>
                                <span class="bg-sky-500" :style="`width:${pct(h.turns.local)}%`"></span>
                                <span class="bg-amber-400" :style="`width:${pct(h.turns.composer)}%`"></span>
                            </div>
                            <ul class="mt-2 grid grid-cols-3 gap-2 text-xs">
                                <li><span class="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500"></span>Cloud <b x-text="h.turns.cloud"></b></li>
                                <li><span class="mr-1 inline-block h-2 w-2 rounded-full bg-sky-500"></span>AI lokal <b x-text="h.turns.local"></b></li>
                                <li><span class="mr-1 inline-block h-2 w-2 rounded-full bg-amber-400"></span>Cadangan <b x-text="h.turns.composer"></b></li>
                            </ul>
                        </div>
                    </template>
                    <p x-show="h" x-cloak class="mt-2 text-xs text-slate-500 dark:text-slate-400">Kuota cloud penuh: <b x-text="h?.quota_full ?? 0"></b>x dalam 10 menit</p>
                    <p x-show="h?.advice" x-cloak x-text="h?.advice" class="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-400/10 dark:text-amber-200"></p>
                </div>
            </div>
        </div>

        <div class="mt-4 grid gap-4 sm:grid-cols-3">
            @foreach ([['Telepon dimulai hari ini', $stats['started']], ['Telepon selesai', $stats['finished']], ['Menit ngobrol', $stats['minutes']]] as [$label, $value])
                <div class="rounded-3xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $label }}</p>
                    <p class="mt-1 text-3xl font-extrabold">{{ $value }}</p>
                </div>
            @endforeach
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
            <div class="rounded-3xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-white/[0.03]">
                <p class="text-sm font-bold">Yang udah nelpon hari ini</p>
                @include('booth.partials.callers', ['callers' => $callers])
            </div>
            <div class="rounded-3xl border border-black/5 bg-white p-6 text-center dark:border-white/10 dark:bg-white/[0.03]">
                <p class="text-sm font-bold">Mulai dari HP pengunjung</p>
                <div id="start-qr" data-url="{{ $startUrl }}" class="mx-auto mt-3 h-40 w-40"></div>
                <p class="mt-2 break-all text-xs text-slate-500 dark:text-slate-400">{{ $startUrl }}</p>
            </div>
        </div>
    </div>
    @include('booth.partials.qr', ['target' => 'start-qr'])
</x-exam-layout>
