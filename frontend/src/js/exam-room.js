/**
 * Alpine component for the three-part mock exam room.
 *
 * Turn loop, tuned to feel like a live conversation:
 *   examiner speaks (sentence by sentence, streamed) -> candidate answers
 *   -> end of speech detected locally (~1s of silence) -> recording is sent
 *   once -> local Whisper transcribes -> the model streams the next turn and
 *   the first sentence is already playing while the rest is generated.
 *
 * Voice input modes, chosen automatically:
 *   local   : MediaRecorder + on-device voice activity detection, transcribed
 *             by faster-whisper on the AI laptop (fully offline)
 *   browser : Web Speech API (needs internet in Chrome/Edge)
 *   typing  : keyboard fallback
 *
 * Mic: on a phone, hold the mic button while you speak and release to send.
 * On desktop, click the mic (or press Space) to turn it on and again to send.
 * Turning it on while the examiner talks cuts them off. Only Part 2 (the
 * two-minute talk) records hands-free, ended by the timer or a tap.
 */

import { speechText } from './pronunciation';

import TalkingAvatar from './avatar';
import { cameraMethods } from './exam-room/camera';

const MIN_SPEECH_MS = 250; // ignore clicks and coughs
const MAX_ANSWER_MS = 90000;

// The thesis examiner and the investor are men, the HR recruiter a woman. Browser voices carry no gender
// field, so it is read from the voice name (Windows/Edge: Ardi, Andika, Gadis; macOS/iOS: Damayanti; ...).
const MALE_ROLES = ['dosen_penguji', 'investor'];
const MALE_VOICE = /\b(male|pria|laki|ardi|andika|guy|andrew|brian|christopher|eric|roger|steffan|david|mark|daniel|george|james|alex|fred|tom|aaron|arthur)\b/i;
const FEMALE_VOICE = /\b(female|wanita|perempuan|gadis|damayanti|ava|aria|jenny|emma|michelle|zira|hazel|susan|samantha|karen|moira|tessa|victoria|allison|ana)\b/i;

export function pickBrowserVoice(voices, lang, roleType) {
    const male = MALE_ROLES.includes(roleType);
    const wanted = male ? MALE_VOICE : FEMALE_VOICE;
    const unwanted = male ? FEMALE_VOICE : MALE_VOICE;
    const exact = voices.filter((v) => v.lang.replace('_', '-') === lang);
    const family = voices.filter((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    const natural = (v) => /natural|online|google|neural/i.test(v.name);
    for (const pool of [exact, family]) {
        const right = pool.filter((v) => wanted.test(v.name));
        if (right.length) return right.find(natural) || right[0];
    }
    // No voice known to have the right gender: at least avoid one known to have the wrong one.
    const neutral = family.filter((v) => !unwanted.test(v.name));
    return neutral.find(natural) || neutral[0] || exact.find(natural) || exact[0] || family[0] || null;
}

/** Chrome or Edge (desktop or Android): the browsers whose speech recognition really returns text. */
export function trustedBrowserStt(nav = navigator) {
    const brands = (nav.userAgentData?.brands || []).map((b) => b.brand);
    return brands.some((brand) => brand === 'Google Chrome' || brand === 'Microsoft Edge');
}

export default function examRoom(config) {
    // Kept outside Alpine's reactive state: canvas and Web Audio objects must not be proxied.
    let avatar = null;
    let playbackContext = null;
    let voiceAnalyser = null;
    // The opening greeting's voice, one promise per sentence, fetched while the start screen is shown.
    let openingVoice = null;

    const moodFor = (status) => ({
        speaking: 'speaking',
        listening: 'listening',
        long_turn: 'listening',
        thinking: 'thinking',
        finishing: 'thinking',
    }[status] ?? 'idle');

    return {
        config,
        avatarReady: false,
        state: config.initialState,
        transcript: config.transcript || [],
        status: 'ready', // ready | speaking | listening | thinking | prep | long_turn | finishing | error
        started: false,
        subtitle: config.initialState?.examiner_message?.text || '',
        lastTurn: [],
        interim: '',
        finalText: '',
        typed: '',
        voiceMode: 'typing', // local | browser | typing
        speechSupported: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
        recognition: null,
        silenceTimer: null,
        answerStartedAt: null,
        sessionStartedAt: Date.now(),
        countdown: 0,
        countdownTimer: null,
        notes: '',
        errorMessage: '',
        // The answer whose turn failed, kept so "Send again" resends it (recording included).
        failedForm: null,
        hint: '',
        micLevel: 0,
        micReady: false,
        micStream: null,
        audioContext: null,
        analyser: null,
        noiseFloor: 0.01,
        recorder: null,
        chunks: [],
        vad: { speaking: false, speechMs: 0, silenceMs: 0, aboveMs: 0, lastTick: 0 },
        recordSeconds: 0,
        bargeIn: false,
        // Mic on (recording). On a phone that means the finger is on the button.
        holding: false,
        // Phones: hold the mic while talking, it turns off on release. Desktop (mouse/keyboard): click the
        // mic on, click it off to send. Set from the device, then from the pointer that actually presses.
        releasing: false,
        holdToTalk: window.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false,
        cameraOn: false,
        cameraStarting: false,
        cameraStream: null,
        faceSamples: { total: 0, visible: 0, looking: 0, smiling: 0, tense: 0 },
        faceLoop: null,
        // Live label under the camera: 'relaxed' | 'smiling' | 'surprised' | 'tense' | 'away' | null
        expression: null,
        lastMoodRead: null,
        currentAudio: null,
        playToken: 0,
        // Instant "Hmm…" reactions played while the reply is being prepared (see playBackchannel).
        backchannels: [],
        lastBackchannel: -1,
        backchannelPlaying: null,
        engine: null,
        emptyBrowserTurns: 0,
        aiStatus: null,
        firstSentenceMs: null,
        coachRemaining: config.initialState?.remaining_seconds ?? null,
        coachTimer: null,
        timeUpPending: false,
        // Video-call layout: transcript side panel, live captions, call clock (seconds since joining).
        panel: false,
        captions: true,
        elapsed: 0,

        get isEn() {
            return this.config.language === 'en';
        },

        get typingMode() {
            return this.voiceMode === 'typing';
        },

        get cueCard() {
            return this.state.cue_card;
        },

        get isCoach() {
            return this.state.session_type === 'coach';
        },

        // A call counts up like any phone call; the limit is only a safety cap (config exam.coach_minutes).
        get coachClock() {
            const limit = this.state?.limit_seconds ?? 0;
            const talked = Math.max(0, limit - (this.coachRemaining ?? limit));
            const m = Math.floor(talked / 60);
            const s = talked % 60;
            return `${m}:${s < 10 ? '0' : ''}${s}`;
        },

        get isListening() {
            return this.status === 'listening' || this.status === 'long_turn';
        },

        get liveAnswer() {
            return (this.finalText + ' ' + this.interim).trim();
        },

        get countdownLabel() {
            const m = Math.floor(this.countdown / 60);
            const s = this.countdown % 60;
            return `${m}:${s < 10 ? '0' : ''}${s}`;
        },

        init() {
            this.voiceMode = this.speechSupported ? 'browser' : 'typing';
            this.checkEngine();
            try { this.bargeIn = localStorage.getItem('voic_barge_in') === '1'; } catch (e) { /* ignore */ }
            this.$watch('bargeIn', (value) => { try { localStorage.setItem('voic_barge_in', value ? '1' : '0'); } catch (e) { /* ignore */ } });
            this.$watch('transcript', () => this.$nextTick(() => this.scrollTranscript()));
            this.$watch('status', (status) => avatar?.setMood(moodFor(status)));
            this.$watch('vad.speaking', (speaking) => avatar?.setUserTalking(Boolean(speaking)));
            this.$nextTick(() => this.startAvatar());
            this.prefetchOpening();
            this.preloadFaceModel();
            window.addEventListener('beforeunload', () => this.teardown());
            const typingTarget = (e) => !('ptt' in (e.target?.dataset || {})) && (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName || '') || e.target?.isContentEditable);
            // Space works like a click on the mic: once to turn it on, once more to send.
            window.addEventListener('keydown', (e) => {
                if (e.code !== 'Space' || e.repeat || !this.started || typingTarget(e)) return;
                e.preventDefault();
                this.toggleMic();
            });
        },

        // ----- Live avatar ---------------------------------------------------

        startAvatar() {
            const rig = this.config.avatar?.rig;
            const canvas = this.$refs.avatarCanvas;
            if (!rig || !canvas || !canvas.getContext) return;
            try {
                avatar = new TalkingAvatar(canvas, this.config.avatar.image, rig);
                avatar.image.addEventListener('load', () => { this.avatarReady = true; }, { once: true });
            } catch (e) {
                avatar = null;
            }
        },

        /**
         * Route the examiner's voice through an analyser so the avatar's mouth follows it.
         * Must be created on a user gesture (the start button).
         */
        startVoiceAnalyser() {
            if (playbackContext || !avatar) return;
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                playbackContext = new AudioCtx();
                voiceAnalyser = playbackContext.createAnalyser();
                voiceAnalyser.fftSize = 1024;
                voiceAnalyser.smoothingTimeConstant = 0.5;
                voiceAnalyser.connect(playbackContext.destination);
                playbackContext.resume?.();
                avatar.useAnalyser(voiceAnalyser);
            } catch (e) {
                playbackContext = null;
                voiceAnalyser = null;
            }
        },

        /**
         * Connect one audio element to the analyser. Only same-origin or data: audio: a
         * cross-origin source would be silenced by the browser once routed through Web Audio.
         */
        connectVoice(audio, url) {
            let routable = false;
            try {
                routable = url.startsWith('data:') || new URL(url, window.location.href).origin === window.location.origin;
            } catch (e) { /* not routable */ }

            if (routable && playbackContext?.state === 'running' && voiceAnalyser) {
                try {
                    playbackContext.createMediaElementSource(audio).connect(voiceAnalyser);
                    avatar?.simulate(false);
                    return;
                } catch (e) { /* fall through to simulated lips */ }
            }
            avatar?.simulate(true);
        },

        t(id, en) {
            return this.isEn ? en : id;
        },

        /** Recordings can be transcribed on the server (local Whisper or Groq/OpenAI Whisper). */
        serverSttAvailable() {
            return Boolean((this.aiStatus?.stt_local || this.aiStatus?.stt_cloud) && window.MediaRecorder);
        },

        /** The browser's recogniser does not work here: record and let the server transcribe from now on. */
        switchToServerStt() {
            this.voiceMode = 'local';
            this.emptyBrowserTurns = 0;
            this.hint = this.t('Pengenal suara di browser ini tidak jalan, jadi suaramu sekarang direkam. Ulangi jawabanmu ya.', "This browser's speech recognition does not work, so your voice is recorded now. Please say it again.");
        },

        async checkEngine() {
            try {
                const response = await fetch(this.config.statusUrl, { headers: { Accept: 'application/json' } });
                if (!response.ok) return;
                this.aiStatus = await response.json();
                this.engine = this.aiStatus.engine;
                // Prefer fully local speech recognition when the AI laptop has Whisper ready.
                // Speed mode "online": the browser's own recognition is instant, local Whisper takes seconds on a CPU.
                // Only Chrome and Edge themselves: other Android browsers (Vivo, Samsung Internet, Mi, in-app
                // browsers of WhatsApp or Instagram) offer the API but never return any text.
                const browserFirst = this.aiStatus.prefer_browser_stt && this.speechSupported && trustedBrowserStt();
                if (this.serverSttAvailable() && !browserFirst) this.voiceMode = 'local';
            } catch (e) { /* badges stay hidden */ }
        },

        // ----- Microphone & voice activity detection ----------------------

        async ensureMic() {
            if (this.micStream) return true;
            try {
                this.micStream = await navigator.mediaDevices.getUserMedia({
                    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
                });
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
                const source = this.audioContext.createMediaStreamSource(this.micStream);
                this.analyser = this.audioContext.createAnalyser();
                this.analyser.fftSize = 1024;
                source.connect(this.analyser);
                this.micReady = true;
                this.calibrate();
                this.vadLoop();
                return true;
            } catch (e) {
                this.micReady = false;
                this.voiceMode = 'typing';
                this.errorMessage = this.t('Mikrofon tidak bisa diakses. Kamu tetap bisa menjawab dengan mengetik.', 'Microphone unavailable. You can still type your answers.');
                return false;
            }
        },

        async checkMic() {
            await this.ensureMic();
        },

        rms() {
            if (!this.analyser) return 0;
            const data = new Float32Array(this.analyser.fftSize);
            this.analyser.getFloatTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
            return Math.sqrt(sum / data.length);
        },

        calibrate() {
            // Measure room noise for half a second so the threshold fits the booth.
            const samples = [];
            const started = performance.now();
            const sample = () => {
                samples.push(this.rms());
                if (performance.now() - started < 500) return requestAnimationFrame(sample);
                samples.sort((a, b) => a - b);
                this.noiseFloor = Math.max(0.004, samples[Math.floor(samples.length * 0.6)] || 0.01);
            };
            sample();
        },

        get speechThreshold() {
            return Math.max(this.noiseFloor * 2.8, 0.018);
        },

        vadLoop() {
            const tick = (now) => {
                if (!this.micStream) return;
                const level = this.rms();
                this.micLevel = Math.min(100, Math.round((level / 0.12) * 100));
                const delta = this.vad.lastTick ? now - this.vad.lastTick : 16;
                this.vad.lastTick = now;
                const loud = level > this.speechThreshold;

                if (this.voiceMode === 'local' && this.isListening && this.recorder && (this.holding || this.status === 'long_turn')) {
                    this.trackSpeech(loud, delta);
                }

                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        },

        trackSpeech(loud, delta) {
            const vad = this.vad;
            if (loud) {
                vad.speechMs += delta;
                vad.silenceMs = 0;
                if (vad.speechMs > MIN_SPEECH_MS) vad.speaking = true;
            } else {
                vad.silenceMs += delta;
            }

            this.recordSeconds = Math.round((Date.now() - this.answerStartedAt) / 1000);

            if (this.status === 'long_turn') return; // Part 2: only the timer or the button ends it

            if (Date.now() - this.answerStartedAt > MAX_ANSWER_MS) {
                this.holding = false;
                this.submitAnswer();
            }
        },

        async begin() {
            this.started = true;
            this.sessionStartedAt = Date.now();
            // Unlock audio + speech synthesis on the user gesture (required by Safari/Chrome).
            if (window.speechSynthesis) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''));
            this.startVoiceAnalyser();
            this.loadBackchannels();
            if (this.voiceMode !== 'typing') await this.ensureMic();
            // It is a video call: the camera comes on by itself (after the microphone, so phones ask one at a
            // time) and the face is read on this device. Not awaited, so the greeting is not held up.
            this.startCamera(true);
            if (this.isCoach) {
                this.pickUp();
                this.startCoachTimer();
            }
            const opening = this.state.examiner_message;
            const sentences = opening?.sentences?.length && openingVoice
                ? opening.sentences.map((text, i) => ({ text, audio: openingVoice[i] }))
                : [{ text: opening?.text || '', audio_url: opening?.audio_url || null }];
            // Cut off (mic held): pressMic already handed the turn over.
            if (await this.playSentences(sentences)) this.afterExaminerTurn();
        },

        // The call clock starts now, not when the session was made (time spent on the waiting screen is the
        // visitor's own). The server answers with the full call length; offline, the room keeps its count.
        async pickUp() {
            if (!this.config.pickupUrl) return;
            try {
                const response = await fetch(this.config.pickupUrl, {
                    method: 'POST',
                    headers: { Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content },
                });
                const data = response.ok ? await response.json() : null;
                if (typeof data?.remaining_seconds === 'number') this.coachRemaining = data.remaining_seconds;
            } catch (e) { /* keep counting from the page's own value */ }
        },

        // Voice the greeting's sentences before the candidate presses start, so the call opens at once.
        prefetchOpening() {
            const sentences = this.state?.examiner_message?.sentences;
            if (!sentences?.length || !this.config.openingUrl) return;
            const fetchOne = (i) => fetch(this.config.openingUrl.replace(/\/0$/, `/${i}`), { headers: { Accept: 'application/json' } })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => data?.audio_url || null)
                .catch(() => null); // no voice: the browser reads the sentence
            // All at once: the online voice takes 1-5 s per sentence, so one after the other left gaps
            // between the greeting's sentences (they are still played in order).
            openingVoice = sentences.map((_, i) => fetchOne(i));
        },

        // ----- Examiner voice: a queue of sentences -----------------------

        async playSentences(sentences) {
            this.lastTurn = sentences;
            this.status = 'speaking';
            this.subtitle = sentences.map((s) => s.text).join(' ');
            const token = ++this.playToken;
            for (const sentence of sentences) {
                if (token !== this.playToken) return false;
                await this.playOne(sentence);
            }
            return token === this.playToken;
        },

        async playOne(sentence) {
            if (!sentence.text) return;
            try {
                const url = sentence.audio_url || (sentence.audio ? await sentence.audio : null);
                if (url) {
                    await this.playAudio(url, sentence.text);
                    return;
                }
            } catch (e) { /* fall back to the browser voice */ }
            await this.speakBrowser(sentence.text);
        },

        playAudio(url, text = '') {
            return new Promise((resolve, reject) => {
                const audio = new Audio(url);
                this.currentAudio = audio;
                this.connectVoice(audio, url);
                const personaRate = { dosen_penguji: 0.92, hrd: 1.04, investor: 1.15 }[this.config.roleType] || 1.0;
                if (text) avatar?.setUtterance(text, personaRate, audio);
                const ended = () => avatar?.voiceEnded();
                audio.onended = () => { ended(); resolve(); };
                audio.onpause = () => { ended(); resolve(); };
                audio.onerror = () => { ended(); reject(new Error('audio failed')); };
                audio.play().catch((e) => { ended(); reject(e); });
            });
        },

        speakBrowser(text) {
            return new Promise((resolve) => {
                if (!window.speechSynthesis) return resolve();
                const spoken = speechText(text, this.isEn ? 'en' : 'id');
                const utterance = new SpeechSynthesisUtterance(spoken);
                const lang = this.isEn ? 'en-US' : 'id-ID';
                utterance.lang = lang;
                // Same character as the server voices: the thesis examiner slow and low, the interviewer
                // bright, the investor fast.
                const persona = { dosen_penguji: [0.92, 0.85], hrd: [1.04, 1.15], investor: [1.15, 1.0] }[this.config.roleType] || [1.0, 1.0];
                utterance.rate = persona[0] * (this.isEn ? 1.0 : 1.04);
                utterance.pitch = persona[1];
                const voice = pickBrowserVoice(window.speechSynthesis.getVoices(), lang, this.config.roleType);
                if (voice) utterance.voice = voice;
                // Chrome sometimes never fires onend; guard with a length-based timeout.
                // Sync text visemes to actual browser speech boundaries when available.
                avatar?.setUtterance(spoken, utterance.rate, null);
                avatar?.simulate(false);
                utterance.onstart = () => {
                    avatar?.setUtterance(spoken, utterance.rate, null);
                    avatar?.simulate(true);
                };
                utterance.onboundary = (ev) => {
                    if (typeof ev?.charIndex === 'number') {
                        avatar?.setBoundaryChar(ev.charIndex);
                    }
                };
                const done = () => { clearTimeout(guard); avatar?.voiceEnded(); resolve(); };
                const guard = setTimeout(done, Math.max(3000, text.length * 85));
                utterance.onend = done;
                utterance.onerror = done;
                window.speechSynthesis.speak(utterance);
            });
        },

        async loadBackchannels() {
            if (!this.config.backchannelUrl) return;
            try {
                const response = await fetch(this.config.backchannelUrl, { headers: { Accept: 'application/json' } });
                if (response.ok) this.backchannels = (await response.json()).clips || [];
            } catch (e) { /* no reactions: the room just waits quietly */ }
        },

        // React out loud the moment the candidate stops talking ("Hmm…", "Oke, oke."), like a person
        // on a call, so the wait for transcription and the model never feels like dead air.
        playBackchannel() {
            this.backchannelPlaying = null;
            if (!this.backchannels.length) return;
            let index = Math.floor(Math.random() * this.backchannels.length);
            if (this.backchannels.length > 1 && index === this.lastBackchannel) index = (index + 1) % this.backchannels.length;
            this.lastBackchannel = index;
            this.backchannelPlaying = this.playAudio(this.backchannels[index]).catch(() => {});
        },

        stopVoice() {
            this.playToken++;
            if (this.currentAudio) { this.currentAudio.pause(); this.currentAudio = null; }
            if (window.speechSynthesis) window.speechSynthesis.cancel();
        },

        interrupt() {
            this.vad.aboveMs = 0;
            this.stopVoice();
            this.hint = this.t('Silakan, saya dengarkan.', 'Go ahead, I am listening.');
            this.afterExaminerTurn();
        },

        async repeatQuestion() {
            if (this.isListening) this.stopListening(true);
            if (await this.playSentences(this.lastTurn.length ? this.lastTurn : [{ text: this.subtitle, audio_url: null }])) this.afterExaminerTurn();
        },

        // ----- Mic: hold to talk (phone) or click on / off (desktop) -----------

        micDown(event) {
            this.holdToTalk = event.pointerType === 'touch';
            if (this.holdToTalk) {
                event.currentTarget.setPointerCapture?.(event.pointerId);
                return this.pressMic();
            }
            this.toggleMic();
        },

        micUp() {
            if (this.holdToTalk) this.releaseMic();
        },

        noVoiceHint() {
            return this.holdToTalk
                ? this.t('Suaramu belum kedengaran. Tahan mic sambil ngomong ya.', 'I could not hear you. Hold the mic while you talk.')
                : this.t('Suaramu belum kedengaran. Klik mic, ngomong, lalu klik lagi ya.', 'I could not hear you. Click the mic, talk, then click it again.');
        },

        toggleMic() {
            if (this.holding) return this.releaseMic();
            this.pressMic();
        },

        get canPress() {
            return !this.typingMode && ['speaking', 'listening', 'long_turn'].includes(this.status);
        },

        async pressMic() {
            // releasing: the last answer is still being wrapped up (a quick double click must not reopen the mic).
            if (this.typingMode || this.holding || this.releasing) return;
            // Part 2 records hands-free: a tap ends the talk.
            if (this.status === 'long_turn') return this.submitAnswer();
            if (this.status === 'speaking') {
                // Cut the examiner off, like in a real call.
                this.stopVoice();
                this.startListening();
            }
            if (this.status !== 'listening') return;
            if (!this.micStream && !(await this.ensureMic())) return;
            this.holding = true;
            this.hint = '';
            this.errorMessage = '';
            this.finalText = '';
            this.interim = '';
            this.answerStartedAt = Date.now();
            this.recordSeconds = 0;
            this.vad = { speaking: false, speechMs: 0, silenceMs: 0, aboveMs: 0, lastTick: 0 };
            if (this.voiceMode === 'local') this.startRecording();
            else if (this.voiceMode === 'browser') this.startRecognition();
        },

        async releaseMic() {
            if (!this.holding) return;
            this.holding = false;
            if (this.status !== 'listening') return;
            const heldMs = Date.now() - (this.answerStartedAt || Date.now());
            if (this.voiceMode === 'browser') {
                // Stop listening, then give the recogniser a moment to deliver its last words: continue as
                // soon as it reports it is done ("end"), at most 0.7 s.
                const recognition = this.recognition;
                this.recognition = null;
                this.releasing = true;
                await new Promise((resolve) => {
                    const timer = setTimeout(resolve, 700);
                    if (!recognition) return;
                    recognition.addEventListener('end', () => { clearTimeout(timer); resolve(); }, { once: true });
                    try { recognition.stop(); } catch (e) { clearTimeout(timer); resolve(); }
                });
                this.releasing = false;
            }
            if (heldMs < 500) {
                this.stopListening(true);
                this.hint = this.holdToTalk
                    ? this.t('Tahan tombol mic selama kamu bicara, lepas kalau sudah.', 'Keep holding the mic while you talk, let go when done.')
                    : this.t('Mic nyala setelah diklik. Ngomong dulu, baru klik lagi buat kirim.', 'The mic stays on after a click. Talk first, then click again to send.');
                return;
            }
            this.submitAnswer();
        },

        // ----- Coaching timer -----------------------------------------------

        startCoachTimer() {
            clearInterval(this.coachTimer);
            this.coachTimer = setInterval(() => {
                if (this.coachRemaining === null) return;
                this.coachRemaining = Math.max(0, this.coachRemaining - 1);
                if (this.coachRemaining === 0) {
                    clearInterval(this.coachTimer);
                    this.onCoachTimeUp();
                }
            }, 1000);
        },

        // The call is capped (config exam.coach_minutes, 10 minutes): at zero it closes on its own.
        async onCoachTimeUp() {
            if (this.state.completed) return;
            this.timeUpPending = true;
            this.hint = this.t('Waktu panggilan habis, panggilan ditutup.', 'Time is up, the call is ending.');
            // The goodbye is spoken first; if it never arrives (network), hang up anyway.
            setTimeout(() => { if (!this.state.completed && this.status !== 'finishing') this.finish(); }, 30000);
            // The examiner is talking or thinking: afterExaminerTurn closes once that turn is over.
            if (!this.isListening) return;
            // Mid-answer: send what they said so far right away (the server closes on that turn).
            const talking = this.holding || this.liveAnswer.trim() || this.typed.trim() || (this.voiceMode === 'local' && this.vad.speaking);
            if (talking) await this.submitAnswer();
            if (this.isListening && !this.state.completed) this.sendTimeUp();
        },

        get coachRemainingLabel() {
            const left = Math.max(0, this.coachRemaining ?? 0);
            return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        },

        async sendTimeUp() {
            this.timeUpPending = false;
            this.stopListening(true);
            this.status = 'thinking';
            const form = new FormData();
            form.append('time_up', '1');
            form.append('duration_seconds', '0');
            form.append('timestamp_seconds', Math.round((Date.now() - this.sessionStartedAt) / 1000));
            await this.streamTurn(form, '');
        },

        afterExaminerTurn() {
            if (this.state.completed) return this.finish();
            if (this.isCoach && (this.timeUpPending || this.coachRemaining === 0)) return this.sendTimeUp();
            if (this.state.phase === 'cue_card') return this.startPrep();
            this.startListening();
        },

        // ----- Listening -----------------------------------------------------

        startListening(longTurn = false) {
            this.finalText = '';
            this.interim = '';
            this.typed = '';
            this.recordSeconds = 0;
            this.answerStartedAt = Date.now();
            this.faceSamples = { total: 0, visible: 0, looking: 0, smiling: 0, tense: 0 };
            this.vad = { speaking: false, speechMs: 0, silenceMs: 0, aboveMs: 0, lastTick: 0 };
            this.status = longTurn ? 'long_turn' : 'listening';

            this.holding = false;
            if (!longTurn) return;
            if (this.voiceMode === 'local') return this.startRecording();
            if (this.voiceMode === 'browser') return this.startRecognition();
        },

        startRecording() {
            if (!this.micStream) return;
            const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((type) => window.MediaRecorder?.isTypeSupported?.(type));
            this.chunks = [];
            this.recorder = new MediaRecorder(this.micStream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
            this.recorder.ondataavailable = (event) => { if (event.data.size) this.chunks.push(event.data); };
            this.recorder.start(250);
        },

        stopRecording() {
            return new Promise((resolve) => {
                const recorder = this.recorder;
                this.recorder = null;
                if (!recorder || recorder.state === 'inactive') return resolve(null);
                recorder.onstop = () => resolve(new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }));
                recorder.stop();
            });
        },

        startRecognition() {
            const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const recognition = new Recognition();
            recognition.lang = this.isEn ? 'en-US' : 'id-ID';
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.onresult = (event) => {
                let interim = '';
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const piece = event.results[i][0].transcript;
                    if (event.results[i].isFinal) this.finalText = (this.finalText + ' ' + piece).trim();
                    else interim += piece;
                }
                this.interim = interim;
                this.armSilenceTimer();
            };
            recognition.onerror = (event) => {
                if (['service-not-allowed', 'network', 'language-not-supported', 'audio-capture'].includes(event.error) && this.serverSttAvailable()) {
                    if (this.recognition === recognition) this.recognition = null;
                    this.switchToServerStt();
                    return;
                }
                if (event.error === 'not-allowed' || event.error === 'service-not-allowed' || event.error === 'network') {
                    this.voiceMode = 'typing';
                    this.errorMessage = event.error === 'network'
                        ? this.t('Pengenal suara browser butuh internet. Silakan ketik, atau aktifkan Whisper lokal.', 'Browser speech recognition needs internet. Type instead, or enable local Whisper.')
                        : this.t('Izin mikrofon ditolak. Silakan ketik jawabanmu.', 'Microphone permission denied. Please type your answer.');
                }
            };
            recognition.onend = () => {
                if (this.isListening && this.recognition === recognition) {
                    try { recognition.start(); } catch (e) { /* already started */ }
                }
            };
            this.recognition = recognition;
            try { recognition.start(); } catch (e) { /* ignore */ }
        },

        armSilenceTimer() {
            clearTimeout(this.silenceTimer);
            if (this.status !== 'listening' || this.holding || !this.recognition) return;
            this.silenceTimer = setTimeout(() => {
                if (this.liveAnswer.split(/\s+/).length >= 2) this.submitAnswer();
            }, 1400);
        },

        stopListening(discard = false) {
            clearTimeout(this.silenceTimer);
            const recognition = this.recognition;
            this.recognition = null;
            if (recognition) { try { recognition.stop(); } catch (e) { /* ignore */ } }
            if (discard && this.recorder) { this.stopRecording(); }
            this.interim = '';
        },

        // ----- Part 2 cue card ---------------------------------------------

        startPrep() {
            this.status = 'prep';
            this.notes = '';
            this.runCountdown(this.cueCard?.prep_seconds || 60, () => this.startLongTurn());
        },

        startLongTurn() {
            this.clearCountdown();
            this.startListening(true);
            this.runCountdown(this.cueCard?.talk_seconds || 120, () => this.submitAnswer());
        },

        runCountdown(seconds, done) {
            this.clearCountdown();
            this.countdown = seconds;
            this.countdownTimer = setInterval(() => {
                this.countdown -= 1;
                if (this.countdown <= 0) { this.clearCountdown(); done(); }
            }, 1000);
        },

        clearCountdown() {
            clearInterval(this.countdownTimer);
            this.countdownTimer = null;
        },

        // ----- Submitting & streaming the examiner reply ------------------

        async submitAnswer() {
            if (!this.isListening) return;
            this.clearCountdown();
            const durationSeconds = Math.min(900, Math.round((Date.now() - (this.answerStartedAt || Date.now())) / 1000));
            const form = new FormData();
            // A typed answer has no speaking time: the talking pace in the notes counts spoken words only.
            form.append('duration_seconds', this.typingMode ? 0 : durationSeconds);
            form.append('timestamp_seconds', Math.round((Date.now() - this.sessionStartedAt) / 1000));
            const facial = this.facialSummary();
            if (facial) Object.entries(facial).forEach(([key, value]) => form.append(`facial[${key}]`, value));
            if (this.isCoach && this.timeUpPending) form.append('time_up', '1');

            let pendingText = '';
            const wasLongTurn = this.status === 'long_turn';
            if (this.voiceMode === 'local') {
                this.status = 'thinking';
                const blob = await this.stopRecording();
                if (!blob || blob.size < 2000 || !this.vad.speaking) {
                    // Nothing was said: keep listening instead of sending silence.
                    this.hint = this.noVoiceHint();
                    return wasLongTurn ? this.startLongTurn() : this.startListening();
                }
                form.append('audio', blob, 'answer.webm');
            } else {
                pendingText = (this.typingMode ? this.typed : this.liveAnswer).trim();
                this.stopListening();
                if (!pendingText) {
                    if (this.typingMode) return;
                    // They held the mic and talked, yet the recogniser gave no text (twice, or while the mic
                    // level showed speech): it does not work in this browser.
                    this.emptyBrowserTurns = (this.emptyBrowserTurns || 0) + 1;
                    const talked = this.vad.speechMs > 600 || durationSeconds >= 2;
                    if (talked && (this.vad.speechMs > 600 || this.emptyBrowserTurns >= 2) && this.serverSttAvailable()) return this.switchToServerStt();
                    this.hint = this.noVoiceHint();
                    return;
                }
                this.emptyBrowserTurns = 0;
                form.append('answer', pendingText);
                this.status = 'thinking';
                this.pushUser(pendingText);
            }

            this.hint = '';
            this.playBackchannel();
            await this.streamTurn(form, pendingText);
        },

        pushUser(text) {
            const last = this.transcript[this.transcript.length - 1];
            if (text && !(last && last.sender === 'user' && last.message === text)) {
                this.transcript.push({ id: 'u' + Date.now(), sender: 'user', message: text, exam_part: this.state.part });
            }
        },

        async streamTurn(form, typedText) {
            const sentRequestAt = performance.now();
            const queue = [];
            let done = null;
            let finished = false;
            let wake = null;
            const notify = () => { if (wake) { wake(); wake = null; } };

            // Play sentences as they arrive, while the rest of the reply is still streaming.
            const player = (async () => {
                const token = ++this.playToken;
                // Let the instant reaction finish first, so it never talks over the real reply.
                if (this.backchannelPlaying) await this.backchannelPlaying;
                const spoken = [];
                let index = 0;
                while (token === this.playToken) {
                    if (index < queue.length) {
                        const sentence = queue[index++];
                        spoken.push(sentence);
                        this.status = 'speaking';
                        this.subtitle = spoken.map((s) => s.text).join(' ');
                        if (this.firstSentenceMs === null) this.firstSentenceMs = Math.round(performance.now() - sentRequestAt);
                        await this.playOne(sentence);
                    } else if (finished) {
                        break;
                    } else {
                        await new Promise((resolve) => { wake = resolve; });
                    }
                }
                this.lastTurn = spoken;
                return token === this.playToken;
            })();

            let sawRetry = false;
            try {
                const response = await fetch(this.config.streamUrl, {
                    method: 'POST',
                    headers: { Accept: 'application/x-ndjson', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content },
                    body: form,
                });
                if (!response.ok || !response.body) throw Object.assign(new Error('HTTP ' + response.status), { httpStatus: response.status });

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                let aiLine = null;
                for (;;) {
                    const { value, done: streamDone } = await reader.read();
                    if (streamDone) break;
                    buffer += decoder.decode(value, { stream: true });
                    let newline;
                    while ((newline = buffer.indexOf('\n')) >= 0) {
                        const line = buffer.slice(0, newline).trim();
                        buffer = buffer.slice(newline + 1);
                        if (!line) continue;
                        const event = JSON.parse(line);
                        if (event.type === 'transcript') {
                            this.pushUser(event.text);
                        } else if (event.type === 'sentence') {
                            queue.push({ text: event.text, audio_url: event.audio_url });
                            if (aiLine === null) {
                                this.transcript.push({ id: 'a' + Date.now(), sender: 'ai', message: '', exam_part: this.state.part });
                                // Keep the reactive proxy, so appending text updates the transcript live.
                                aiLine = this.transcript[this.transcript.length - 1];
                            }
                            aiLine.message = (aiLine.message + ' ' + event.text).trim();
                            notify();
                        } else if (event.type === 'done') {
                            done = event.state;
                        } else if (event.type === 'retry') {
                            sawRetry = true;
                            this.hint = event.message;
                        } else if (event.type === 'error') {
                            throw new Error(event.code || event.message);
                        }
                    }
                }
            } catch (e) {
                finished = true;
                notify();
                this.status = 'error';
                if (String(e.message).includes('stt_unavailable')) {
                    this.voiceMode = this.speechSupported ? 'browser' : 'typing';
                    this.errorMessage = this.t('Whisper lokal tidak aktif, beralih ke pengenal suara lain. Silakan ulangi jawabanmu.', 'Local Whisper is off, switching recogniser. Please repeat your answer.');
                    this.status = 'listening';
                    return this.startListening();
                }
                return this.recover(form, typedText, e.httpStatus);
            }

            finished = true;
            notify();

            if (!done) {
                // "retry": nothing usable was heard; listen again without changing the exam.
                if (sawRetry) return this.startListening(this.state.phase === 'cue_card');
                // The stream ended without its last event (server or connection died half-way).
                return this.recover(form, typedText, null);
            }

            this.state = done;
            if (typeof done.remaining_seconds === 'number') this.coachRemaining = done.remaining_seconds;
            if (done.examiner_message?.engine) this.engine = done.examiner_message.engine;
            const completedNaturally = await player;
            if (completedNaturally) this.afterExaminerTurn();
        },

        /**
         * A turn failed half-way. Ask the server where the exam stands before doing anything: if the
         * examiner already moved on, the answer arrived and is never sent twice; otherwise the same answer
         * (the recording too) is kept for "Send again", and the candidate keeps answering by voice.
         */
        async recover(form, typedText, httpStatus) {
            this.stopVoice();
            this.status = 'error';
            if (httpStatus === 409) return this.finish(); // the exam had already ended: go to the report
            if (httpStatus === 419) {
                this.failedForm = null;
                this.errorMessage = this.t('Halaman ini terlalu lama terbuka. Muat ulang halaman untuk melanjutkan.', 'This page has been open too long. Reload it to continue.');
                return;
            }
            if (await this.adoptServerTurn()) return;

            this.failedForm = form;
            this.typed = typedText;
            this.errorMessage = this.t('Koneksi terputus. Jawabanmu masih tersimpan, ketuk "Kirim ulang".', 'Connection lost. Your answer is kept, tap "Send again".');
        },

        /**
         * True (and the room carries on with the examiner's new turn) when the server already answered.
         */
        async adoptServerTurn() {
            let fresh = null;
            try {
                const response = await fetch(this.config.stateUrl, { headers: { Accept: 'application/json' } });
                if (response.ok) fresh = await response.json();
            } catch (e) { /* still offline */ }

            const message = fresh?.examiner_message;
            if (!message || message.id === this.state?.examiner_message?.id) return false;

            this.failedForm = null;
            this.errorMessage = '';
            this.state = fresh;
            if (typeof fresh.remaining_seconds === 'number') this.coachRemaining = fresh.remaining_seconds;
            const last = this.transcript[this.transcript.length - 1];
            if (last && last.sender === 'ai' && String(last.id).startsWith('a')) last.message = message.text;
            else this.transcript.push({ id: message.id, sender: 'ai', message: message.text, exam_part: fresh.part });
            if (await this.playSentences([{ text: message.text, audio_url: message.audio_url }])) this.afterExaminerTurn();

            return true;
        },

        async retry() {
            this.errorMessage = '';
            const form = this.failedForm;
            if (!form) {
                this.status = 'listening';
                this.answerStartedAt = Date.now();
                return this.submitAnswer();
            }

            this.status = 'thinking';
            if (await this.adoptServerTurn()) return;
            this.failedForm = null;
            // Typed answers can be corrected before sending again.
            if (this.typingMode && this.typed.trim()) form.set('answer', this.typed.trim());
            await this.streamTurn(form, form.get('answer') || '');
        },

        async finish() {
            if (this.status === 'finishing') return;
            this.stopListening(true);
            this.clearCountdown();
            this.stopVoice();
            this.status = 'finishing';
            try {
                const response = await fetch(this.config.finishUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content,
                    },
                    body: JSON.stringify({ duration_seconds: Math.round((Date.now() - this.sessionStartedAt) / 1000) }),
                });
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const data = await response.json();
                this.teardown();
                window.location.href = data.redirect_url;
            } catch (e) {
                this.status = 'error';
                this.errorMessage = this.t('Gagal membuat laporan. Coba lagi.', 'Could not build the report. Try again.');
            }
        },

        // ----- Optional camera: see exam-room/camera.js -------------------

        ...cameraMethods,

        // ----- Misc ---------------------------------------------------------

        scrollTranscript() {
            const el = this.$refs.transcript;
            if (el) el.scrollTop = el.scrollHeight;
        },

        teardown() {
            clearInterval(this.coachTimer);
            this.stopListening(true);
            this.clearCountdown();
            this.stopVoice();
            this.stopCamera();
            this.micStream?.getTracks().forEach((track) => track.stop());
            this.micStream = null;
            this.audioContext?.close().catch(() => {});
            avatar?.destroy();
            avatar = null;
            playbackContext?.close().catch(() => {});
            playbackContext = null;
        },
    };
}
