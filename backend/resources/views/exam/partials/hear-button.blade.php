{{-- Hear a sentence to reuse in the examiner's voice (Alpine data voicPhrase, frontend/src/js/phrase-player.js).
     $url voices it (exam.phrase), $language is the browser voice's language when no voice answers. --}}
<button type="button" x-data="voicPhrase(@js($url), @js($text), @js($language))" @click="toggle()"
        class="mt-0.5 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-3 text-xs font-bold text-white transition hover:bg-emerald-500 print:hidden"
        :aria-label="state === 'playing' ? @js($isEn ? 'Stop' : 'Berhenti') : @js($isEn ? 'Hear it' : 'Dengar')">
    <svg x-show="state === 'idle'" class="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 001.5.86l11.04-6.86a1 1 0 000-1.72L9.5 4.28A1 1 0 008 5.14z"/></svg>
    <span x-show="state === 'loading'" x-cloak class="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white dark:border-t-white/10" aria-hidden="true"></span>
    <svg x-show="state === 'playing'" x-cloak class="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
    <span x-text="state === 'playing' ? 'Stop' : @js($isEn ? 'Hear' : 'Dengar')">{{ $isEn ? 'Hear' : 'Dengar' }}</span>
</button>
