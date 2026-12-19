@props([
    'showOnInit' => request()->routeIs('dashboard') && Auth::check() && ! (Auth::user()?->has_completed_onboarding ?? false),
])

{{-- Getting to know a new account: who they want to call, how used they are to it (the examiner adapts), how a call works. --}}
<div x-data="{
        isOpen: false,
        step: 1,
        saving: false,
        initialOpen: @js($showOnInit),
        goal: @js(Auth::user()?->onboarding_goal ?: 'sidang_skripsi'),
        experience: @js(Auth::user()?->onboarding_experience ?: 'pemula'),
        init() { this.isOpen = this.initialOpen },
        async finish() {
            this.saving = true;
            try {
                const response = await fetch(@js(route('onboarding.complete')), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content },
                    body: JSON.stringify({ onboarding_goal: this.goal, onboarding_experience: this.experience }),
                });
                const data = await response.json();
                window.location.href = data.redirect_url;
            } catch (e) {
                this.saving = false;
                this.isOpen = false;
            }
        }
     }"
     @open-onboarding.window="isOpen = true; step = 1"
     @keydown.escape.window="isOpen = false"
     x-show="isOpen" x-cloak
     class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 backdrop-blur-sm sm:items-center"
     role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
    <div @click.outside="isOpen = false" class="w-full max-w-lg overflow-hidden rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#15161b] p-6 shadow-2xl sm:p-8">
        {{-- Top Step Header + Progress Bar --}}
        <div class="flex items-center justify-between">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 dark:bg-brand-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                Langkah <span x-text="step"></span> dari 3
            </span>
            <button type="button" @click="isOpen = false" class="rounded-full p-1.5 text-slate-400 dark:text-slate-500 transition hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100" aria-label="Tutup">
                <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
        </div>

        <div class="mt-3 flex gap-1.5" aria-hidden="true">
            <template x-for="i in 3" :key="i">
                <span class="h-1.5 flex-1 rounded-full transition-colors duration-200" :class="i <= step ? 'bg-brand-600' : 'bg-slate-100 dark:bg-white/[0.06]'"></span>
            </template>
        </div>

        <h2 id="onboarding-title" class="mt-4 text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">Kenalan dulu, yuk</h2>

        <div x-show="step === 1" class="mt-5">
            <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">Lagi siap-siap buat apa?</p>
            <div class="mt-3.5 grid gap-2.5">
                @foreach ([
                    'sidang_skripsi' => ['Sidang skripsi', 'Ngobrolin penelitianmu sama dosen penguji'],
                    'wawancara_kerja' => ['Wawancara kerja', 'Ngobrolin karier dan pengalamanmu sama HR'],
                    'pitching_startup' => ['Pitching startup', 'Ngobrolin startup-mu sama investor'],
                    'public_speaking' => ['Sekadar latihan ngomong', 'Biar lebih lancar dan pede, campur Inggris juga boleh'],
                ] as $value => [$label, $sub])
                    <button type="button" @click="goal = '{{ $value }}'"
                            :class="goal === '{{ $value }}' ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-500/10 ring-2 ring-brand-500/20' : 'border-slate-200/90 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-50/60 dark:hover:bg-white/[0.03]'"
                            class="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition">
                        <div>
                            <p class="text-sm font-bold text-slate-900 dark:text-slate-100">{{ $label }}</p>
                            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{{ $sub }}</p>
                        </div>
                        <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                              :class="goal === '{{ $value }}' ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 dark:border-white/20'">
                            <svg x-show="goal === '{{ $value }}'" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
                        </span>
                    </button>
                @endforeach
            </div>
        </div>

        <div x-show="step === 2" x-cloak class="mt-5">
            <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">Seberapa sering kamu ngobrol sama dosen, HR, atau investor?</p>
            <div class="mt-3.5 grid gap-2.5">
                @foreach ([
                    'pemula' => ['Jarang, masih sering gugup', 'Lawan bicaramu lebih sabar, pertanyaannya pendek dan gampang'],
                    'menengah' => ['Kadang-kadang, cukup pede', 'Ngobrol santai seperti biasa'],
                    'mahir' => ['Sering, pengin ditantang', 'Pertanyaan lanjutannya lebih tajam, tetap ramah'],
                ] as $value => [$label, $sub])
                    <button type="button" @click="experience = '{{ $value }}'"
                            :class="experience === '{{ $value }}' ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-500/10 ring-2 ring-brand-500/20' : 'border-slate-200/90 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-50/60 dark:hover:bg-white/[0.03]'"
                            class="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition">
                        <div>
                            <p class="text-sm font-bold text-slate-900 dark:text-slate-100">{{ $label }}</p>
                            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{{ $sub }}</p>
                        </div>
                        <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                              :class="experience === '{{ $value }}' ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 dark:border-white/20'">
                            <svg x-show="experience === '{{ $value }}'" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
                        </span>
                    </button>
                @endforeach
            </div>
        </div>

        <div x-show="step === 3" x-cloak class="mt-5 space-y-3 text-sm text-slate-600 dark:text-slate-400">
            <p class="font-bold text-slate-900 dark:text-slate-100">Begini rasanya nelpon</p>
            <div class="space-y-2.5">
                @foreach ([
                    ['1', 'Dia yang nyapa duluan. Mau jawab? Klik mic (atau Spasi), ngomong, lalu klik lagi buat kirim.'],
                    ['2', 'Ngobrol aja kayak video call, boleh campur Indonesia-Inggris. Bukan tes, nggak ada nilai.'],
                    ['3', 'Bingung mau ngomong apa? Bilang aja, nanti dikasih kalimat yang bisa kamu pakai. Setelah ditutup, ada catatan singkatnya.'],
                ] as [$num, $text])
                    <div class="flex items-start gap-3 rounded-2xl border border-slate-100 dark:border-white/5 bg-slate-50/70 dark:bg-white/[0.03] p-3">
                        <span class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white">{{ $num }}</span>
                        <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{{ $text }}</p>
                    </div>
                @endforeach
            </div>
            <p class="rounded-2xl bg-brand-50/70 dark:bg-brand-500/10 p-3 text-xs font-medium text-brand-900 dark:text-brand-300 ring-1 ring-brand-500/15">
                Tips: pakai headset di tempat yang tenang. Kamera nyala sendiri dan bisa kamu matikan; wajahmu dibaca langsung di perangkatmu, videonya tidak dikirim ke mana pun.
            </p>
        </div>

        <div class="mt-6 flex items-center justify-between border-t border-slate-100 dark:border-white/5 pt-4">
            <button type="button" x-show="step > 1" @click="step--" class="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100">Kembali</button>
            <span x-show="step === 1"></span>
            <button type="button" x-show="step < 3" @click="step++" class="rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-glow-blue transition hover:brightness-105">Lanjut</button>
            <button type="button" x-show="step === 3" @click="finish()" :disabled="saving" class="rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-glow-blue transition hover:brightness-105 disabled:opacity-60">Mulai latihan pertama</button>
        </div>
    </div>
</div>
