// A "Dengar" button beside a sentence to reuse (notes after a call, dashboard): the examiner's voice from the
// server, or the browser's own voice in the sentence's language when no voice answers. One sentence at a time.
export default (url, text, lang = 'id') => ({
    state: 'idle',
    player: null,

    init() {
        window.addEventListener('voic-phrase-stop', () => this.stop());
    },

    stop() {
        if (this.player) {
            this.player.pause();
            this.player = null;
        }
        window.speechSynthesis?.cancel();
        this.state = 'idle';
    },

    speak(language) {
        const spoken = window.voicSpeak?.(text, language, () => { this.state = 'idle'; });
        this.state = spoken ? 'playing' : 'idle';
    },

    async toggle() {
        if (this.state !== 'idle') {
            this.stop();
            return;
        }
        window.dispatchEvent(new CustomEvent('voic-phrase-stop'));
        this.state = 'loading';
        // Created and started inside the tap: iOS Safari only lets an element play later if the tap started it
        // (the voice arrives after a request).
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
                player.onended = () => {
                    this.player = null;
                    this.state = 'idle';
                };
                this.player = player;
                await player.play();
                this.state = 'playing';
                return;
            }
        } catch (e) {
            // No voice in time or playback refused: the browser says it below.
        }
        if (this.state === 'loading') this.speak(language);
    },
});
