@php
    $isEn = $language === 'en';
    $glow = ['amber' => '245 158 11', 'indigo' => '99 102 241', 'violet' => '139 92 246'][$mode['accent']] ?? '99 102 241';
    $examinerName = $blueprint->text($mode['examiner']['role'] ?? $mode['examiner']['name'], $language);
    $topics = array_map(fn ($topic) => $blueprint->text($topic, $language), $mode['topics'] ?? []);
    $user = auth()->user();
    $wizard = [
        'step' => $errors->any() ? 3 : 1,
        'name' => old('guest_name', $user ? \Illuminate\Support\Str::of($user->name)->explode(' ')->first() : ''),
        'campus' => old('campus', ''),
        'topic' => old('topic', ''),
        'submitting' => false,
    ];
@endphp

{{-- Setup as a short wizard before the call: your name once, a topic with one tap, then the phone rings.
     Every session is a call with the examiner in its role, a chat to practise in, not a test. --}}
<x-exam-layout :lang="$language" :title="$blueprint->text($mode['title'], $language)" :back="route('exam.index', $isEn ? ['lang' => 'en'] : [])">
    {{-- The camera's face model (about 6.6 MB through the tunnel) downloads while the visitor fills this in,
         so in the call the camera reads their face at once. The files are cached (see ApacheConfig). --}}
    @if (is_file(public_path('vendor/mediapipe/face_landmarker.task')))
        @foreach (['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm', 'face_landmarker.task'] as $file)
            <link rel="prefetch" href="{{ asset('vendor/mediapipe/'.$file) }}">
        @endforeach
    @endif
    <div class="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12" style="--glow: {{ $glow }}"
         x-data="{
            ...@js($wizard),
            last: 3,
            next() { if (this.step === 1 && !this.$refs.name.reportValidity()) return; if (this.step === 1 && !this.$refs.campus.reportValidity()) return; this.step = Math.min(this.step + 1, this.last); window.scrollTo({ top: 0, behavior: 'smooth' }) },
            back() { this.step = Math.max(1, this.step - 1) },
            pick(field, value) { this[field] = value; this.next() },
         }">

        <div class="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-12 xl:gap-16">

        {{-- Laptop: the examiner who is about to call, with the steps as a checklist --}}
        <aside class="hidden lg:block lg:sticky lg:top-24">
            <div class="relative isolate overflow-hidden rounded-[2rem] bg-white dark:bg-[#15161b] p-8 text-slate-900 dark:text-slate-100 shadow-2xl shadow-slate-900/20">
                <div class="pointer-events-none absolute inset-0 -z-10 [background:radial-gradient(70%_60%_at_50%_25%,rgb(var(--glow)/0.55),transparent_70%)]"></div>
                <div class="pointer-events-none absolute inset-0 -z-10 opacity-30 [background-image:linear-gradient(rgb(255_255_255/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.06)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(circle_at_50%_30%,black,transparent_75%)]"></div>
                <div class="flex items-center justify-between text-xs font-semibold">
                    <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] px-3 py-1"><span class="h-2 w-2 rounded-full bg-emerald-400"></span>{{ $isEn ? 'Online' : 'Online' }}</span>
                    <span class="rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] px-3 py-1 text-slate-600 dark:text-slate-400">{{ $isEn ? 'Video call' : 'Video call' }}</span>
                </div>
                <div class="relative mx-auto mt-6 flex h-40 w-40 items-center justify-center">
                    <span class="voic-ring absolute inset-0 rounded-full" style="box-shadow: 0 0 0 2px rgb(var(--glow) / 0.6)"></span>
                    <img src="{{ asset($mode['examiner']['avatar']) }}" alt="" class="h-40 w-40 rounded-full object-cover ring-4 ring-white dark:ring-[#0c0d10]">
                    <span class="absolute bottom-1 right-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-white ring-4 ring-white dark:ring-[#0c0d10]" style="background: rgb(var(--glow))" aria-hidden="true">
                        <span class="voic-wave text-base"><i></i><i></i><i></i><i></i></span>
                    </span>
                </div>
                <p class="voic-bubble mx-auto mt-5 w-fit max-w-full px-4 py-2 text-center text-sm font-semibold text-slate-800 dark:text-slate-200">“{{ $blueprint->text($mode['examiner']['catchphrase'] ?? '', $language) }}”</p>
                <p class="font-display mt-5 text-center text-3xl font-extrabold">{{ $examinerName }}</p>
                <p class="mt-1 text-center text-sm font-semibold" style="color: rgb(var(--glow))">{{ $blueprint->text($mode['examiner']['title'], $language) }}</p>
                <div class="mt-3 flex flex-wrap justify-center gap-1.5">
                    @foreach ($mode['examiner']['traits'][$language] ?? $mode['examiner']['traits']['id'] ?? [] as $trait)
                        <span class="rounded-full px-2.5 py-0.5 text-xs font-bold" style="background: rgb(var(--glow) / 0.12); color: rgb(var(--glow))">{{ $trait }}</span>
                    @endforeach
                </div>
                <p class="mt-3 text-center text-sm text-slate-600 dark:text-slate-400" x-show="name" x-cloak x-text="'{{ $isEn ? 'Ready to call' : 'Siap menelepon' }} ' + name + (campus ? ' {{ $isEn ? 'from' : 'dari' }} ' + campus : '')"></p>

                <ol class="mt-7 space-y-1.5 text-sm">
                    @foreach ([
                        [1, $isEn ? 'Get to know you' : 'Kenalan', 'true'],
                        [2, $isEn ? 'What to chat about' : 'Mau ngobrolin apa', 'true'],
                        [0, $isEn ? 'Get the call' : 'Ditelepon', 'true'],
                    ] as [$n, $label, $visible])
                        @php $at = $n === 0 ? 'last' : $n; @endphp
                        <li x-show="{{ $visible }}" class="flex items-center gap-3 rounded-xl px-3 py-2 transition"
                            :class="step === {{ $at }} ? 'bg-slate-900/[0.06] dark:bg-white/[0.08] font-bold' : (step > {{ $at }} ? 'text-slate-600 dark:text-slate-400' : 'text-slate-400 dark:text-slate-500')">
                            <span class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                                  :style="step >= {{ $at }} ? 'background: rgb(var(--glow)); color: white' : ''"
                                  :class="step >= {{ $at }} ? '' : 'ring-1 ring-slate-900/15'">
                                <svg x-show="step > {{ $at }}" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
                                <span x-show="step <= {{ $at }}" x-text="{{ $n === 0 ? 'last' : $n }}"></span>
                            </span>
                            {{ $label }}
                        </li>
                    @endforeach
                </ol>
            </div>
        </aside>

        <div class="mx-auto w-full max-w-2xl lg:mx-0 lg:pt-2">
        {{-- Who you are about to call (phones; the laptop shows the big card) --}}
        <div class="flex items-center gap-4 lg:hidden">
            <div class="relative isolate flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white dark:bg-[#15161b]">
                <div class="pointer-events-none absolute inset-0 -z-10 [background:radial-gradient(circle,rgb(var(--glow)/0.6),transparent_70%)]"></div>
                <img src="{{ asset($mode['examiner']['avatar']) }}" alt="" class="h-12 w-12 rounded-full object-cover">
                <span class="absolute bottom-1 right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-[#0c0d10]"></span>
            </div>
            <div class="min-w-0">
                <p class="font-display text-xl font-extrabold">{{ $examinerName }}</p>
                <p class="text-sm font-semibold" style="color: rgb(var(--glow))">{{ $blueprint->text($mode['examiner']['title'], $language) }}</p>
                <p class="mt-0.5 truncate text-xs italic text-slate-500 dark:text-slate-400">“{{ $blueprint->text($mode['examiner']['catchphrase'] ?? '', $language) }}”</p>
            </div>
        </div>

        {{-- Progress --}}
        <div class="mt-6 flex items-center gap-1.5 lg:mt-0" aria-hidden="true">
            <template x-for="i in last" :key="i">
                <span class="h-1.5 flex-1 rounded-full transition-colors duration-300" :style="i <= step ? 'background: rgb(var(--glow))' : ''" :class="i <= step ? '' : 'bg-black/10 dark:bg-white/10'"></span>
            </template>
        </div>
        <p class="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400" x-text="'{{ $isEn ? 'Step' : 'Langkah' }} ' + step + ' / ' + last"></p>

        <form method="POST" action="{{ route('exam.start', $modeKey) }}" class="mt-4" @submit="submitting = true">
            @csrf
            <input type="hidden" name="language" value="{{ $language }}">
            <input type="hidden" name="session_type" value="coach">
            <input type="hidden" name="topic" :value="topic">

            {{-- 1. Name and campus: the only typing --}}
            <section x-show="step === 1" x-transition.opacity>
                <h1 class="text-3xl font-extrabold sm:text-4xl">{{ $isEn ? "Let's get to know you" : 'Kenalan dulu, yuk' }}</h1>
                <p class="mt-2 text-slate-600 dark:text-slate-400">{{ $isEn ? "{$examinerName} will greet you by name." : "{$examinerName} bakal manggil kamu pakai nama ini." }}</p>
                <div class="mt-6 space-y-4 rounded-3xl border border-black/5 bg-white p-6 shadow-sm shadow-slate-900/5 dark:border-white/10 dark:bg-white/[0.03]">
                    <div>
                        <label for="guest_name" class="block text-sm font-semibold">{{ $isEn ? 'Your name' : 'Nama panggilan' }}</label>
                        <input id="guest_name" @guest name="guest_name" @endguest x-ref="name" x-model="name" type="text" maxlength="100" required autocomplete="given-name"
                               oninvalid="this.setCustomValidity(@js($isEn ? 'Tell us what to call you.' : 'Isi dulu nama panggilanmu ya.'))" oninput="this.setCustomValidity('')"
                               @keydown.enter.prevent="$refs.campus.focus()" @if ($user) readonly @endif
                               placeholder="{{ $isEn ? 'e.g. Rifai' : 'mis. Rifai' }}"
                               class="mt-2 w-full rounded-xl border-black/10 bg-[#f6f6f3] px-4 py-3 text-[15px] focus:border-slate-900 dark:focus:border-white focus:ring-slate-900 read-only:opacity-70 dark:border-white/10 dark:bg-white/5">
                        <x-input-error :messages="$errors->get('guest_name')" class="mt-2" />
                    </div>
                    <div>
                        <label for="campus" class="block text-sm font-semibold">{{ $isEn ? 'Campus / school / institution' : 'Kampus / sekolah / instansi' }}</label>
                        <input id="campus" name="campus" x-ref="campus" x-model="campus" type="text" maxlength="120" required autocomplete="organization"
                               oninvalid="this.setCustomValidity(@js($isEn ? 'Fill this in, or pick one of the options below.' : 'Isi dulu, atau pilih salah satu di bawah.'))" oninput="this.setCustomValidity('')"
                               @keydown.enter.prevent="next()"
                               placeholder="{{ $isEn ? 'e.g. Universitas Brawijaya' : 'mis. Universitas Brawijaya' }}"
                               class="mt-2 w-full rounded-xl border-black/10 bg-[#f6f6f3] px-4 py-3 text-[15px] focus:border-slate-900 dark:focus:border-white focus:ring-slate-900 dark:border-white/10 dark:bg-white/5">
                        <div class="mt-2.5 flex flex-wrap gap-1.5">
                            @foreach ($isEn ? ['Universitas Brawijaya', 'University Student', 'Fresh Graduate', 'Professional'] : ['Universitas Brawijaya', 'Mahasiswa', 'Fresh Graduate', 'Profesional / Umum'] as $presetCampus)
                                <button type="button" @click="campus = @js($presetCampus)"
                                        class="rounded-full border px-3 py-1 text-xs font-semibold transition"
                                        :class="campus === @js($presetCampus) ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-[#1b1c22] text-white' : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-100 dark:hover:bg-white/[0.06]'">
                                    {{ $presetCampus }}
                                </button>
                            @endforeach
                        </div>
                        <x-input-error :messages="$errors->get('campus')" class="mt-2" />
                    </div>
                </div>
                <button type="button" @click="next()" class="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-base font-bold text-white transition hover:brightness-110" style="background: rgb(var(--glow))">
                    {{ $isEn ? 'Next' : 'Lanjut' }}
                    <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5-5 5M6 12h12"/></svg>
                </button>
            </section>

            {{-- 2. Topic --}}
            <section x-show="step === 2" x-cloak x-transition.opacity>
                <h2 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{{ $blueprint->text($mode['topic_label'], $language) }}?</h2>
                <p class="mt-2 text-slate-600 dark:text-slate-400">{{ $isEn ? 'Pick a preset topic or type your own specific topic below.' : 'Pilih topik yang paling dekat, atau tulis topik spesifikmu sendiri di bawah.' }}</p>
                <div class="mt-6 flex flex-wrap gap-2">
                    @foreach ($topics as $topic)
                        <button type="button" @click="pick('topic', @js($topic))"
                                class="rounded-full border px-4 py-2.5 text-sm font-semibold transition hover:-translate-y-0.5"
                                :class="topic === @js($topic) ? 'border-transparent text-white' : 'border-black/10 bg-white hover:border-black/30 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/30'"
                                :style="topic === @js($topic) ? 'background: rgb(var(--glow))' : ''">{{ $topic }}</button>
                    @endforeach
                    <button type="button" @click="pick('topic', '')"
                            class="rounded-full border border-dashed px-4 py-2.5 text-sm font-semibold transition hover:-translate-y-0.5"
                            :class="topic === '' ? 'border-transparent text-white' : 'border-black/20 text-slate-600 hover:border-black/40 dark:border-white/20 dark:text-slate-300'"
                            :style="topic === '' ? 'background: rgb(var(--glow))' : ''">{{ $isEn ? 'Anything / general' : 'Bebas / umum' }}</button>
                </div>

                {{-- Custom topic input --}}
                <div class="mt-5 rounded-3xl border border-black/5 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-white/[0.03]">
                    <label for="custom_topic" class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {{ $isEn ? 'Or type your own specific topic / role' : 'Atau tulis topik / judul spesifikmu sendiri' }}
                    </label>
                    <div class="mt-2 flex flex-col gap-2.5 sm:flex-row">
                        <input id="custom_topic" type="text" maxlength="160" x-model="topic"
                               @keydown.enter.prevent="next()"
                               placeholder="{{ $blueprint->text($mode['topic_placeholder'], $language) }}"
                               class="flex-1 rounded-xl border-black/10 bg-[#f6f6f3] px-4 py-3 text-[15px] focus:border-slate-900 dark:focus:border-white focus:ring-slate-900 dark:border-white/10 dark:bg-white/5">
                        <button type="button" @click="next()"
                                class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-3 text-sm font-bold text-white transition hover:brightness-110"
                                style="background: rgb(var(--glow))">
                            <span>{{ $isEn ? 'Use topic' : 'Pakai topik ini' }}</span>
                            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5-5 5M6 12h12"/></svg>
                        </button>
                    </div>
                </div>
            </section>

            {{-- Last step: summary, consent, call --}}
            <section x-show="step === last" x-cloak x-transition.opacity>
                <h2 class="text-3xl font-extrabold sm:text-4xl">{{ $isEn ? 'Ready to call?' : 'Siap ditelepon?' }}</h2>
                <div class="mt-6 divide-y divide-black/5 rounded-3xl border border-black/5 bg-white text-sm dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.03]">
                    @foreach ([
                        [1, $isEn ? 'Name' : 'Nama', "name + ' · ' + campus"],
                        [2, $isEn ? 'Topic' : 'Topik', "topic || '".($isEn ? 'Anything / general' : 'Bebas / umum')."'"],
                    ] as [$goto, $label, $expression])
                        <button type="button" @click="step = {{ $goto }}" class="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                            <span class="text-slate-500 dark:text-slate-400">{{ $label }}</span>
                            <span class="flex items-center gap-2 font-semibold"><span x-text="{{ $expression }}"></span><span class="text-xs font-normal text-slate-500 dark:text-slate-400">{{ $isEn ? 'change' : 'ubah' }}</span></span>
                        </button>
                    @endforeach
                </div>

                <label class="mt-4 flex items-start gap-3 rounded-2xl border border-black/5 bg-white p-4 text-sm dark:border-white/10 dark:bg-white/[0.03]">
                    <input type="checkbox" name="consent" value="1" required @checked(old('consent'))
                           oninvalid="this.setCustomValidity(@js($isEn ? 'Please tick this box to start the call.' : 'Centang dulu ya supaya panggilan bisa dimulai.'))" onchange="this.setCustomValidity('')"
                           class="mt-0.5 h-4 w-4 rounded border-black/20 text-slate-900 dark:text-slate-100 focus:ring-slate-900">
                    <span class="text-slate-600 dark:text-slate-400">
                        @if (\App\Services\Exam\ExaminerService::isCloudModel(config('exam.ai_model')))
                            {{-- A cloud examiner (e.g. kimi-k3:cloud) receives the text of the answers: name it. --}}
                            @php
                                $onlineAi = \App\Services\Exam\OpenRouterClient::handles(config('exam.ai_model'))
                                    ? \Illuminate\Support\Str::after(config('exam.ai_model'), 'openrouter/').($isEn ? ' via OpenRouter' : ' lewat OpenRouter')
                                    : config('exam.ai_model').($isEn ? ' via Ollama' : ' lewat Ollama');
                            @endphp
                            {{ $isEn
                                ? 'I agree that my voice is turned into text, that the text of my answers is sent to an online AI ('.$onlineAi.') to reply, and that my answers are stored to build my practice summary.'
                                : 'Saya setuju suara saya diubah menjadi teks, teks jawaban saya dikirim ke AI online ('.$onlineAi.') untuk dibalas, dan jawaban saya disimpan untuk membuat ringkasan latihan.' }}
                        @elseif (config('exam.speed_mode') === 'online')
                            {{ $isEn
                                ? 'I agree that the text of my answers is sent to an online AI (Groq) to reply, that the examiner voice is made by an online voice service, and that my answers are stored to build my practice summary.'
                                : 'Saya setuju teks jawaban saya dikirim ke AI online (Groq) untuk dibalas, suara penguji dibuat layanan suara online, dan jawaban saya disimpan untuk membuat ringkasan latihan.' }}
                        @else
                            {{ $isEn
                                ? 'I agree that my voice is processed by the AI on this laptop (not sent to the internet), and that my answers are stored to build my practice summary.'
                                : 'Saya setuju suara saya diproses oleh AI di laptop ini (tidak dikirim ke internet) dan jawaban saya disimpan untuk membuat ringkasan latihan.' }}
                        @endif
                        @guest
                            {{ $isEn ? 'Guest data is deleted automatically after '.config('exam.retention_days').' days.' : 'Data tamu dihapus otomatis setelah '.config('exam.retention_days').' hari.' }}
                        @endguest
                    </span>
                </label>
                <x-input-error :messages="$errors->get('consent')" class="mt-2" />
                <x-input-error :messages="$errors->get('quota')" class="mt-2" />

                <button type="submit" :disabled="submitting"
                        class="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-base font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60" style="background: rgb(var(--glow))">
                    <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z"/></svg>
                    <span x-show="!submitting">{{ $isEn ? "Call {$examinerName}" : "Telepon {$examinerName}" }}</span>
                    <span x-show="submitting" x-cloak>{{ $isEn ? 'Connecting…' : 'Menyambungkan…' }}</span>
                </button>
                <p class="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">{{ $isEn ? 'Allow the microphone (and the camera, if you like) when the browser asks. It is just a chat, no test and no score.' : 'Izinkan mikrofon (dan kamera kalau mau) saat browser bertanya. Santai, ini cuma ngobrol, bukan tes dan nggak ada nilai.' }}</p>

                @php $studyCode = old('study_code', session('study_code')); @endphp
                <details class="mt-6 text-sm" @if ($studyCode) open @endif>
                    <summary class="cursor-pointer text-center font-semibold text-slate-500 dark:text-slate-400">{{ $isEn ? 'Have a trial participant code?' : 'Punya kode peserta uji coba?' }}</summary>
                    <input name="study_code" type="text" maxlength="20" value="{{ $studyCode }}" autocomplete="off"
                           placeholder="{{ $isEn ? 'e.g. P01' : 'mis. P01' }}"
                           class="mt-3 w-full rounded-xl border-black/10 bg-[#f6f6f3] px-4 py-3 text-[15px] uppercase placeholder:normal-case focus:border-slate-900 dark:focus:border-white focus:ring-slate-900 dark:border-white/10 dark:bg-white/5">
                </details>
            </section>

            {{-- Back --}}
            <button type="button" x-show="step > 1" x-cloak @click="back()" class="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
                {{ $isEn ? 'Back' : 'Kembali' }}
            </button>
        </form>
        </div>
        </div>
    </div>
</x-exam-layout>
