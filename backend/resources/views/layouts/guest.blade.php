{{-- Auth pages: mobile-first international app card + desktop split showcase. --}}
<x-exam-layout :title="$title ?? null">
    <div class="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-6xl flex-col justify-center px-4 py-6 sm:px-6 sm:py-10 lg:py-12">
        <div class="mx-auto grid w-full max-w-[440px] items-center gap-10 lg:max-w-none lg:grid-cols-[1fr_1.08fr] xl:gap-16">
            {{-- Left / Mobile Primary Column: Auth Form --}}
            <div class="w-full">
                {{ $slot }}
            </div>

            {{-- Right Column (Desktop lg+): International Product Showcase Card --}}
            <div class=" relative hidden overflow-hidden rounded-[2rem] border border-black/[0.07] dark:border-white/10 bg-white/95 dark:bg-[#15161b]/95 p-8 text-slate-900 dark:text-slate-100 shadow-card backdrop-blur-xl lg:flex lg:flex-col lg:justify-between xl:p-10" aria-hidden="true">
                {{-- Ambient radial glow --}}
                <div class="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-brand-200/50 dark:bg-brand-500/15 blur-3xl"></div>
                <div class="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-sky-200/50 dark:bg-sky-500/15 blur-3xl"></div>
                <div class="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(rgb(15_23_42/0.06)_1px,transparent_1px)] [background-size:20px_20px]"></div>

                {{-- Top Status Pill --}}
                <div class="relative z-10 flex items-center justify-between">
                    <span class="inline-flex items-center gap-2 rounded-full border border-brand-200 dark:border-brand-500/30 bg-brand-50 dark:bg-brand-500/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-brand-700 dark:text-brand-300">
                        <span class="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        VOIC INTELLIGENT ENGINE · REAL-TIME
                    </span>
                    <span class="rounded-full bg-slate-100 dark:bg-white/[0.06] px-3 py-1 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        v2.4 · ID / EN
                    </span>
                </div>

                {{-- Center Hero Copy & Live Telemetry Preview --}}
                <div class="relative z-10 my-8">
                    <h2 class="text-3xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-slate-100 xl:text-[34px]">
                        Latihan ngomong sambil video call santai sama AI.
                    </h2>
                    <p class="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        Ngobrol sama HR, dosen penguji, atau investor, boleh campur Indonesia-Inggris. Bukan tes, nggak ada nilai, sesekali dikasih cara ngomong yang lebih enak.
                    </p>

                    {{-- Simulated Live AI Examiner Card --}}
                    <div class="mt-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] p-4">
                        <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3.5">
                            <div class="flex items-center gap-3">
                                <div class="relative">
                                    <img src="{{ asset('images/avatars/hrd-portrait.webp') }}" alt="" class="h-11 w-11 rounded-full object-cover ring-2 ring-brand-300">
                                    <span class="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-[#0c0d10]"></span>
                                </div>
                                <div>
                                    <p class="text-sm font-bold text-slate-900 dark:text-slate-100">HR Recruiter · Ngobrol santai</p>
                                    <p class="text-xs text-brand-600 dark:text-brand-400">Video call · lagi ngobrol</p>
                                </div>
                            </div>
                            <div class="flex items-center gap-1 rounded-full bg-brand-50 dark:bg-brand-500/10 px-2.5 py-1 text-[11px] font-bold text-brand-700 dark:text-brand-300 ring-1 ring-brand-200 dark:ring-brand-500/25">
                                <span class="flex h-2.5 items-end gap-[2px]">
                                    <span class="voic-eq w-[2px] rounded-full bg-brand-500"></span>
                                    <span class="voic-eq w-[2px] rounded-full bg-brand-500 [animation-delay:150ms]"></span>
                                    <span class="voic-eq w-[2px] rounded-full bg-brand-500 [animation-delay:300ms]"></span>
                                </span>
                                AI Aktif
                            </div>
                        </div>

                        {{-- Metric Pills --}}
                        <div class="mt-3.5 grid grid-cols-3 gap-2.5">
                            <div class="rounded-xl bg-white dark:bg-[#15161b] px-3 py-2.5 ring-1 ring-slate-200 dark:ring-white/10">
                                <p class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Durasi</p>
                                <p class="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-slate-100">06:42 <span class="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Santai</span></p>
                            </div>
                            <div class="rounded-xl bg-white dark:bg-[#15161b] px-3 py-2.5 ring-1 ring-slate-200 dark:ring-white/10">
                                <p class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Kontak Mata</p>
                                <p class="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-slate-100">94% <span class="text-xs font-semibold text-brand-600 dark:text-brand-400">Stabil</span></p>
                            </div>
                            <div class="rounded-xl bg-white dark:bg-[#15161b] px-3 py-2.5 ring-1 ring-slate-200 dark:ring-white/10">
                                <p class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bahasa</p>
                                <p class="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-slate-100">ID+EN <span class="text-xs font-semibold text-amber-600 dark:text-amber-400">Campur</span></p>
                            </div>
                        </div>
                    </div>
                </div>

                {{-- Bottom Trust Footer --}}
                <div class="relative z-10 flex items-center justify-between border-t border-slate-200 dark:border-white/10 pt-5 text-xs text-slate-500 dark:text-slate-400">
                    <div class="flex items-center gap-2.5">
                        <div class="flex -space-x-2">
                            <img src="{{ asset('images/avatars/hrd-portrait.webp') }}" alt="" class="h-7 w-7 rounded-full object-cover ring-2 ring-white dark:ring-[#0c0d10]">
                            <img src="{{ asset('images/avatars/dosen-portrait.webp') }}" alt="" class="h-7 w-7 rounded-full object-cover ring-2 ring-white dark:ring-[#0c0d10]">
                            <img src="{{ asset('images/avatars/investor-portrait.webp') }}" alt="" class="h-7 w-7 rounded-full object-cover ring-2 ring-white dark:ring-[#0c0d10]">
                        </div>
                        <span class="font-medium text-slate-600 dark:text-slate-400">3 Penguji AI Spesialis Siap</span>
                    </div>
                    <span class="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                        <svg class="h-4 w-4 text-emerald-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"/></svg>
                        Privasi Terenkripsi
                    </span>
                </div>
            </div>
        </div>
    </div>
</x-exam-layout>
