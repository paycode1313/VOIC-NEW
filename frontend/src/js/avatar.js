/**
 * Live examiner avatar, drawn on a <canvas> from the examiner's portrait.
 *
 * Everything runs in the browser, no extra model or network:
 *   - the jaw opens from a hybrid of Web Audio loudness + text viseme timeline
 *     (so bilabials m/b/p & pauses close cleanly and vowels match a/i/u/e/o);
 *   - the eyes blink at natural, irregular intervals;
 *   - the head breathes, sways while talking, nods while the candidate speaks
 *     and tilts while "thinking".
 *
 * A rig gives the face landmarks as fractions of the portrait (0..1), so the same
 * code works for every examiner photo:
 *   { eyes: [[x, y], [x, y]], eyeW, eyeH, mouth: [x, y], mouthW, chin }
 */

const FRAME_MS = 1000 / 30;

function buildVisemeTimeline(text, rate = 1.0) {
    const clean = String(text || '').trim();
    if (!clean) return { frames: [], totalMs: 0 };

    const speed = Math.max(0.65, Math.min(1.5, rate || 1.0));
    const charScale = 1 / speed;
    const frames = [];
    let cursorMs = 0;

    for (let i = 0; i < clean.length; i += 1) {
        const ch = clean[i].toLowerCase();
        const prev = i > 0 ? clean[i - 1].toLowerCase() : ' ';
        let durationMs = 74 * charScale;
        let open = 0.28;
        let round = 0.24;
        let closed = false;

        if (ch === 'a') {
            durationMs = 102 * charScale;
            open = 0.88;
            round = 0.14;
        } else if (ch === 'o' || ch === 'u') {
            durationMs = 98 * charScale;
            open = 0.68;
            round = 0.86;
        } else if (ch === 'e' || ch === 'i') {
            durationMs = 90 * charScale;
            open = 0.56;
            round = 0.08;
        } else if (ch === 'b' || ch === 'p' || ch === 'm') {
            durationMs = 68 * charScale;
            open = 0.03;
            round = 0.2;
            closed = true;
        } else if (ch === ' ') {
            durationMs = 62 * charScale;
            open = 0.06;
            round = 0.2;
            closed = true;
        } else if (ch === ',' || ch === ';' || ch === ':') {
            durationMs = 210 * charScale;
            open = 0.0;
            round = 0.2;
            closed = true;
        } else if (ch === '.' || ch === '?' || ch === '!') {
            durationMs = 340 * charScale;
            open = 0.0;
            round = 0.2;
            closed = true;
        } else if (/[a-z0-9]/.test(ch)) {
            const isSecondConsonant = !'aeiou'.includes(prev) && /[a-z0-9]/.test(prev);
            durationMs = (isSecondConsonant ? 54 : 68) * charScale;
            open = isSecondConsonant ? 0.2 : 0.3;
            round = 0.26;
        } else {
            continue;
        }

        frames.push({ charIndex: i, startMs: cursorMs, endMs: cursorMs + durationMs, open, round, closed });
        cursorMs += durationMs;
    }

    return { frames, totalMs: cursorMs };
}

function sampleTimelineAt(timeline, posMs) {
    const { frames, totalMs } = timeline;
    if (!frames.length || totalMs <= 0) return null;
    if (posMs < 0 || posMs >= totalMs) return { open: 0, round: 0.2, closed: true };

    let lo = 0;
    let hi = frames.length - 1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const f = frames[mid];
        if (posMs < f.startMs) hi = mid - 1;
        else if (posMs > f.endMs) lo = mid + 1;
        else return f;
    }
    return { open: 0.12, round: 0.2, closed: false };
}

export default class TalkingAvatar {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {string} imageUrl
     * @param {{eyes: number[][], eyeW: number, eyeH: number, mouth: number[], mouthW: number, chin: number}} rig
     */
    constructor(canvas, imageUrl, rig) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.rig = rig;
        this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

        this.mood = 'idle'; // idle | speaking | listening | thinking
        this.userTalking = false;
        this.analyser = null;
        this.simulated = false;
        this.routedAt = null;
        this.heard = false;

        this.utteranceText = '';
        this.timeline = { frames: [], totalMs: 0 };
        this.audioEl = null;
        this.utteranceStartedAt = 0;
        this.boundaryOffsetMs = null;

        this.open = 0; // smoothed jaw opening 0..1
        this.round = 0; // 0 = wide (i/e), 1 = round (o/u)
        this.blink = 0;
        this.nextBlinkAt = performance.now() + 1500;
        this.blinkStartedAt = 0;
        this.doubleBlink = false;
        this.lastFrame = 0;
        this.startedAt = performance.now();

        this.image = new Image();
        this.image.decoding = 'async';
        this.image.onload = () => this.prepare();
        this.image.src = imageUrl;
    }

    /**
     * Cache the crop, skin tone and a softened copy of the lower face once the photo is loaded.
     */
    prepare() {
        const { image, rig } = this;
        const W = image.naturalWidth;
        const H = image.naturalHeight;
        const eyeY = (rig.eyes[0][1] + rig.eyes[1][1]) / 2;

        // Square crop around the face: same face size for every examiner.
        const size = Math.min(1, (rig.chin - eyeY) * 2.7);
        const cx = rig.mouth[0];
        const cy = (eyeY + rig.chin) / 2;
        this.crop = {
            x: Math.max(0, Math.min(1 - size, cx - size / 2)) * W,
            y: Math.max(0, Math.min(1 - size, cy - size / 2)) * H,
            size: size * W,
        };

        this.resize();
        // Eyelids take the colour of the skin just under the eye (above it there may be brows or a frame).
        this.lidShade = this.sampleColor(rig.eyes[0][0], rig.eyes[0][1] + rig.eyeH * 1.3, 0.005);
        this.buildWarpCache();
        this.ready = true;
        this.loop = this.loop.bind(this);
        this.frame = requestAnimationFrame(this.loop);
    }

    buildWarpCache() {
        try {
            const { image, rig } = this;
            const W = image.naturalWidth;
            const H = image.naturalHeight;
            const mouthSrcX = rig.mouth[0] * W;
            const mouthSrcY = rig.mouth[1] * H;
            const jawLenSrc = (rig.chin - rig.mouth[1]) * H;
            const halfMouthSrcW = (rig.mouthW * W) / 2;
            const srcLeft = mouthSrcX - halfMouthSrcW * 1.65;
            const srcTop = mouthSrcY - jawLenSrc * 0.14;
            const srcW = halfMouthSrcW * 3.3;
            const srcH = jawLenSrc * 1.28;
            // Higher resolution patch: sharper, so it matches the surrounding photo.
            const PW = 280;
            const PH = 200;

            const sc = document.createElement('canvas');
            sc.width = PW;
            sc.height = PH;
            const sctx = sc.getContext('2d', { willReadFrequently: true });
            sctx.drawImage(image, srcLeft, srcTop, srcW, srcH, 0, 0, PW, PH);
            const srcPixels = sctx.getImageData(0, 0, PW, PH).data;

            const oc = document.createElement('canvas');
            oc.width = PW;
            oc.height = PH;
            const octx = oc.getContext('2d');
            const outImg = octx.createImageData(PW, PH);

            this.warpCache = {
                PW,
                PH,
                srcLeft,
                srcTop,
                srcW,
                srcH,
                srcPixels,
                oc,
                octx,
                outImg,
                mouthPatchY: (0.14 / 1.28) * PH,
                chinPatchY: (1.14 / 1.28) * PH,
                lipsBaseRx: (1.0 / 3.3) * PW,
                smileLift: (rig.smileLift ?? 0.014) * PH,
            };
        } catch (e) {
            this.warpCache = null;
        }
    }

    resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const css = this.canvas.clientWidth || 240;
        this.canvas.width = Math.round(css * ratio);
        this.canvas.height = Math.round(css * ratio);
        this.scale = this.canvas.width / this.crop.size;
    }

    /**
     * Average colour of a small patch of the portrait (fractions of the image).
     */
    sampleColor(fx, fy, fr) {
        const W = this.image.naturalWidth;
        const r = Math.max(2, Math.round(fr * W));
        const probe = document.createElement('canvas');
        probe.width = r * 2;
        probe.height = r * 2;
        const pctx = probe.getContext('2d', { willReadFrequently: true });
        pctx.drawImage(this.image, fx * W - r, fy * this.image.naturalHeight - r, r * 2, r * 2, 0, 0, r * 2, r * 2);
        const data = pctx.getImageData(0, 0, r * 2, r * 2).data;
        let red = 0;
        let green = 0;
        let blue = 0;
        for (let i = 0; i < data.length; i += 4) {
            red += data[i];
            green += data[i + 1];
            blue += data[i + 2];
        }
        const n = data.length / 4;
        return [Math.round(red / n), Math.round(green / n), Math.round(blue / n)];
    }

    // ----- Inputs ------------------------------------------------------------

    /** Drive the mouth from a Web Audio analyser connected to the examiner's voice. */
    useAnalyser(analyser) {
        this.analyser = analyser;
        this.levels = new Uint8Array(analyser.fftSize);
        this.spectrum = new Uint8Array(analyser.frequencyBinCount);
    }

    /** Provide the current spoken sentence & optional <audio> element for viseme alignment. */
    setUtterance(text, rate = 1.0, audioEl = null) {
        this.utteranceText = String(text || '');
        this.timeline = buildVisemeTimeline(this.utteranceText, rate);
        this.audioEl = audioEl;
        this.utteranceStartedAt = performance.now();
        this.boundaryOffsetMs = null;
    }

    /** Sync browser SpeechSynthesis timeline to the exact character boundary currently spoken. */
    setBoundaryChar(charIndex) {
        if (!this.timeline.frames.length || typeof charIndex !== 'number') return;
        const frame = this.timeline.frames.find((f) => f.charIndex >= charIndex);
        if (frame) {
            this.boundaryOffsetMs = frame.startMs;
            this.utteranceStartedAt = performance.now();
        }
    }

    /** Fake lip movement for the browser voice, which exposes no audio signal. */
    simulate(on) {
        this.simulated = on;
        if (!on) this.boundaryOffsetMs = null;
        // A clip routed to the analyser: watch that it really carries sound (see updateMouth).
        this.routedAt = on ? null : performance.now();
        this.heard = false;
    }

    /** A clip ended: the mouth rests until the next one (also between streamed sentences). */
    voiceEnded() {
        this.simulated = false;
        this.routedAt = null;
<<<<<<< HEAD
        this.boundaryOffsetMs = null;
=======
>>>>>>> 0e99bb21fbb667498fdbd1634426d08161fec37e
    }

    setMood(mood) {
        this.mood = mood;
        if (mood !== 'speaking') {
            this.audioEl = null;
            this.boundaryOffsetMs = null;
        }
    }

    setUserTalking(on) {
        this.userTalking = on;
    }

    destroy() {
        cancelAnimationFrame(this.frame);
        this.ready = false;
    }

    // ----- Animation --------------------------------------------------------

    loop(now) {
        this.frame = requestAnimationFrame(this.loop);
        if (now - this.lastFrame < FRAME_MS || document.hidden) return;
        const dt = Math.min(100, now - (this.lastFrame || now));
        this.lastFrame = now;
        if (this.canvas.clientWidth && Math.abs(this.canvas.width - this.canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2)) > 2) this.resize();

        this.updateMouth(now, dt);
        this.updateBlink(now);
        this.draw(now);
    }

    currentViseme(now) {
        if (!this.timeline.frames.length || this.timeline.totalMs <= 0) return null;

        if (this.audioEl && Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0) {
            const ratio = Math.min(1, Math.max(0, this.audioEl.currentTime / this.audioEl.duration));
            return sampleTimelineAt(this.timeline, ratio * this.timeline.totalMs);
        }

        const baseMs = this.boundaryOffsetMs ?? 0;
        const elapsed = Math.max(0, now - (this.utteranceStartedAt || now));
        return sampleTimelineAt(this.timeline, baseMs + elapsed);
    }

    updateMouth(now, dt) {
        let target = 0;
        let roundTarget = this.round;
        const viseme = this.mood === 'speaking' ? this.currentViseme(now) : null;
        if (viseme?.closed && !this.blinkStartedAt && Math.random() < 0.02) {
            this.nextBlinkAt = now;
        }

        if (this.mood === 'speaking' && this.analyser && !this.simulated) {
            this.analyser.getByteTimeDomainData(this.levels);
            let sum = 0;
            for (let i = 0; i < this.levels.length; i++) {
                const v = (this.levels[i] - 128) / 128;
                sum += v * v;
            }
            const rms = Math.sqrt(sum / this.levels.length);
<<<<<<< HEAD
            const rmsTarget = Math.min(1, Math.max(0, (rms - 0.015) * 5.5));
            if (rms > 0.01) this.heard = true;
            // The clip plays but the analyser hears nothing (the audio context was suspended, as on many
            // phones, or the sound went another way): move the lips on a speech rhythm instead of freezing.
            if (!this.heard && this.routedAt !== null && now - this.routedAt > 800) this.simulated = true;
=======
            const rmsTarget = Math.min(1, Math.max(0, (rms - 0.015) * 5.2));
>>>>>>> 0e99bb21fbb667498fdbd1634426d08161fec37e

            // Hybrid RMS + text viseme: closes on bilabials (m/b/p) and pauses even when voiced.
            if (viseme) {
                target = viseme.closed
                    ? rmsTarget * 0.22
                    : Math.min(1, rmsTarget * 0.68 + viseme.open * 0.32);
            } else {
                target = rmsTarget;
            }
<<<<<<< HEAD
=======
            if (rms > 0.01) this.heard = true;
            // The clip plays but the analyser hears nothing (the audio context was suspended, as on many
            // phones, or the sound went another way): move the lips on a speech rhythm instead of freezing.
            if (!this.heard && this.routedAt !== null && now - this.routedAt > 800) this.simulated = true;
>>>>>>> 0e99bb21fbb667498fdbd1634426d08161fec37e

            // Spectral centroid: bright vowels (i, e) spread the lips, dark ones (o, u) round them.
            this.analyser.getByteFrequencyData(this.spectrum);
            let weighted = 0;
            let total = 0;
            const bins = Math.min(this.spectrum.length, 96);
            for (let i = 2; i < bins; i++) {
                weighted += i * this.spectrum[i];
                total += this.spectrum[i];
            }
            if (total > 400) {
                const spectralRound = Math.min(1, Math.max(0, 1 - (weighted / total - 10) / 22));
                roundTarget = viseme ? spectralRound * 0.55 + viseme.round * 0.45 : spectralRound;
            } else if (viseme) {
                roundTarget = viseme.round;
            }
        } else if (this.mood === 'speaking' && this.simulated) {
            if (viseme) {
                target = viseme.open;
                roundTarget = viseme.round;
            } else {
                const t = (now - this.startedAt) / 1000;
                const syllable = Math.max(0, Math.sin(t * 9.3) * 0.6 + Math.sin(t * 13.7 + 1.3) * 0.4);
                target = Math.min(1, syllable * (0.55 + 0.35 * Math.sin(t * 1.7) ** 2));
                roundTarget = 0.5 + 0.5 * Math.sin(t * 2.3);
            }
        }

        // Jaws open fast and close cleanly on consonants/pauses for crisp articulation.
        const capped = Math.min(target, 0.72);
        const speed = capped > this.open ? 0.5 : 0.3;
        this.open += (capped - this.open) * Math.min(1, speed * (dt / FRAME_MS));
        this.round += (roundTarget - this.round) * 0.2;
    }

    updateBlink(now) {
        if (!this.blinkStartedAt && now >= this.nextBlinkAt) {
            this.blinkStartedAt = now;
        }
        if (this.blinkStartedAt) {
            const t = (now - this.blinkStartedAt) / 160; // one blink ≈ 160 ms
            this.blink = t < 0.5 ? t * 2 : Math.max(0, 2 - t * 2);
            if (t >= 1) {
                this.blink = 0;
                this.blinkStartedAt = 0;
                if (!this.doubleBlink && Math.random() < 0.18) {
                    this.doubleBlink = true;
                    this.nextBlinkAt = now + 120;
                } else {
                    this.doubleBlink = false;
                    // People blink less while concentrating (thinking) and a little more while talking.
                    const base = this.mood === 'thinking' ? 4200 : this.mood === 'speaking' ? 2600 : 3400;
                    this.nextBlinkAt = now + base * (0.5 + Math.random());
                }
            }
        }
    }

    /**
     * Head pose in degrees / fraction of the crop, from the current mood.
     */
    headPose(now) {
        if (this.reducedMotion) return { tilt: 0, dx: 0, dy: 0, zoom: 1 };
        const t = (now - this.startedAt) / 1000;
        const breathe = Math.sin(t * 1.1) * 0.003;
        let tilt = 0;
        let dx = 0;
        let dy = breathe;
        let zoom = 1;

        if (this.mood === 'listening') {
            zoom = 1.015; // leaning in
            if (this.userTalking) dy += Math.max(0, Math.sin(t * 2.4)) ** 4 * 0.004; // calm nods
        } else if (this.mood === 'thinking') {
            tilt = 2;
            dx = 0.003;
        } else if (this.mood === 'speaking') {
            tilt = Math.sin(t * 0.9) * 0.9 + Math.sin(t * 2.3) * 0.4;
            dx = Math.sin(t * 0.7) * 0.003;
            dy += this.open * 0.004;
            zoom = 1 + this.open * 0.006;
        }

        return { tilt, dx, dy, zoom };
    }

    draw(now) {
        if (!this.ready) return;
        const { ctx, canvas, crop, scale, rig, image } = this;
        const W = image.naturalWidth;
        const H = image.naturalHeight;
        const pose = this.headPose(now);

        // Image fraction -> canvas pixel.
        const px = (fx) => (fx * W - crop.x) * scale;
        const py = (fy) => (fy * H - crop.y) * scale;

        ctx.save();
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Head pose: rotate around the neck.
        const pivotX = px(rig.mouth[0]);
        const pivotY = py(rig.chin + (rig.chin - rig.mouth[1]) * 0.8);
        ctx.translate(pivotX + pose.dx * canvas.width, pivotY + pose.dy * canvas.height);
        ctx.rotate((pose.tilt * Math.PI) / 180);
        ctx.scale(pose.zoom, pose.zoom);
        ctx.translate(-pivotX, -pivotY);

        // Slight overscan so the edges never show while the head moves.
        const over = crop.size * 0.04;
        ctx.drawImage(image, crop.x - over, crop.y - over, crop.size + over * 2, crop.size + over * 2,
            -over * scale, -over * scale, canvas.width + over * 2 * scale, canvas.height + over * 2 * scale);

        this.drawMouth(px, py);
        this.drawEyelids(px, py);

        ctx.restore();
    }

    /**
     * Open the jaw: paint the inside of the mouth with upper lip shadow, then redraw
     * the lower face with a curved elliptical feather so the lip corners stay anchored.
     */
    drawMouth(px, py) {
        if (this.open < 0.02) return;
        const { ctx, rig, image, crop, scale, warpCache } = this;

        if (warpCache) {
            const { PW, PH, srcLeft, srcTop, srcW, srcH, srcPixels, oc, octx, outImg, mouthPatchY, chinPatchY, lipsBaseRx, smileLift } = warpCache;
            const out = outImg.data;
            const cx = PW * 0.5;
            const maxDropPx = this.open * (chinPatchY - mouthPatchY) * 0.17;
            const lipsRx = lipsBaseRx * (0.86 - this.round * 0.16);
            const blendRx = PW * 0.44;
            const vSpan = PH - mouthPatchY - 2;

            for (let y = 0; y < PH; y += 1) {
                const rowBase = y * PW * 4;

                for (let x = 0; x < PW; x += 1) {
                    const di = rowBase + x * 4;
                    const dxAbs = Math.abs(x - cx);
                    const lipT = Math.min(1, dxAbs / Math.max(1, lipsRx));
                    const seamY = mouthPatchY - smileLift * (lipT * lipT);

                    // Unchanged area: transparent, so the sharp original photo shows through.
                    if (dxAbs >= blendRx || y <= seamY) {
                        out[di + 3] = 0;
                        continue;
                    }

                    const ny = Math.min(1, (y - seamY) / Math.max(1, vSpan));
                    const wy = Math.pow(1 - ny, 1.45);
                    const wx = 0.5 * (1 + Math.cos((Math.PI * dxAbs) / blendRx));
                    const d = maxDropPx * wx * wy;
                    const inLips = dxAbs < lipsRx;
                    const gapH = inLips ? maxDropPx * (1 - lipT * lipT) : 0;
                    const sy = y - d;

                    if (inLips && sy < seamY && gapH >= 0.7) {
                        // Inside of the mouth (dark + teeth)
                        const gapT = Math.min(1, Math.max(0, (y - seamY) / gapH));
                        let mr = 34 + gapT * 36;
                        let mg = 12 + gapT * 14;
                        let mb = 14 + gapT * 15;

                        if (this.open > 0.24 && dxAbs < lipsRx * 0.62 && gapT > 0.1 && gapT < 0.44) {
                            const shade = Math.min(1, (gapT - 0.1) / 0.12);
                            const tx = 1 - Math.pow(dxAbs / (lipsRx * 0.62), 2);
                            const teethAlpha = 0.7 * shade * tx;
                            mr = mr * (1 - teethAlpha) + 226 * teethAlpha;
                            mg = mg * (1 - teethAlpha) + 218 * teethAlpha;
                            mb = mb * (1 - teethAlpha) + 208 * teethAlpha;
                        }

                        const edgeDist = Math.min(y - seamY, seamY + gapH - y);
                        const edgeBlend = Math.min(1, Math.max(0, edgeDist / 1.2));
                        const sY = Math.min(PH - 1, Math.max(0, Math.round(seamY)));
                        const si = (sY * PW + x) * 4;
                        out[di] = srcPixels[si] * (1 - edgeBlend) + mr * edgeBlend;
                        out[di + 1] = srcPixels[si + 1] * (1 - edgeBlend) + mg * edgeBlend;
                        out[di + 2] = srcPixels[si + 2] * (1 - edgeBlend) + mb * edgeBlend;
                        out[di + 3] = 255;
                    } else {
                        // Skin/chin shifts smoothly. No clamp to seamY, so no flat band.
                        const clampedSy = Math.max(0, Math.min(PH - 1, sy));
                        const y0 = Math.floor(clampedSy);
                        const y1 = Math.min(PH - 1, y0 + 1);
                        const f = clampedSy - y0;
                        const i0 = (y0 * PW + x) * 4;
                        const i1 = (y1 * PW + x) * 4;
                        out[di] = srcPixels[i0] + (srcPixels[i1] - srcPixels[i0]) * f;
                        out[di + 1] = srcPixels[i0 + 1] + (srcPixels[i1 + 1] - srcPixels[i0 + 1]) * f;
                        out[di + 2] = srcPixels[i0 + 2] + (srcPixels[i1 + 2] - srcPixels[i0 + 2]) * f;
                        // Feather: the smaller the shift, the more transparent, blending into the original photo.
                        out[di + 3] = Math.min(1, d * 1.5) * 255;
                    }
                }
            }

            octx.putImageData(outImg, 0, 0);
            ctx.drawImage(oc, 0, 0, PW, PH, (srcLeft - crop.x) * scale, (srcTop - crop.y) * scale, srcW * scale, srcH * scale);
            return;
        }

        const W = image.naturalWidth;
        const H = image.naturalHeight;
        const mouthX = px(rig.mouth[0]);
        const mouthY = py(rig.mouth[1]);
        const jawLength = (rig.chin - rig.mouth[1]) * H * scale;
        const drop = this.open * jawLength * 0.14;
        const halfWidth = (rig.mouthW * W * scale) / 2;
        const lipsHalf = halfWidth * (0.86 - this.round * 0.18);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mouthX - lipsHalf, mouthY);
        ctx.quadraticCurveTo(mouthX, mouthY + drop * 0.05, mouthX + lipsHalf, mouthY);
        ctx.quadraticCurveTo(mouthX, mouthY + drop * 1.15, mouthX - lipsHalf, mouthY);
        ctx.closePath();
        ctx.clip();
        const inside = ctx.createLinearGradient(0, mouthY, 0, mouthY + drop);
        inside.addColorStop(0, '#180709');
        inside.addColorStop(0.45, '#2d1013');
        inside.addColorStop(1, '#4a1c20');
        ctx.fillStyle = inside;
        ctx.fillRect(mouthX - lipsHalf, mouthY, lipsHalf * 2, drop * 1.2 + 2);
        if (this.open > 0.28) {
            ctx.fillStyle = 'rgba(226, 218, 208, 0.72)';
            ctx.beginPath();
            ctx.ellipse(mouthX, mouthY + drop * 0.2, lipsHalf * 0.56, Math.max(1.2, drop * 0.16), 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        if (!this.jawLayer) this.jawLayer = document.createElement('canvas');
        const layer = this.jawLayer;
        const regionW = halfWidth * 2 * 1.85;
        const regionH = jawLength * 1.25;
        layer.width = Math.max(1, Math.round(regionW));
        layer.height = Math.max(1, Math.round(regionH));
        const lctx = layer.getContext('2d');
        lctx.clearRect(0, 0, layer.width, layer.height);
        const srcX = crop.x + (mouthX - regionW / 2) / scale;
        const srcY = rig.mouth[1] * H;
        lctx.drawImage(image, srcX, srcY, regionW / scale, regionH / scale, 0, 0, layer.width, layer.height);

        lctx.globalCompositeOperation = 'destination-in';
        const radial = lctx.createRadialGradient(
            layer.width / 2,
            layer.height * 0.28,
            layer.width * 0.16,
            layer.width / 2,
            layer.height * 0.4,
            Math.max(layer.width, layer.height) * 0.54,
        );
        radial.addColorStop(0, 'rgba(0,0,0,1)');
        radial.addColorStop(0.7, 'rgba(0,0,0,1)');
        radial.addColorStop(0.88, 'rgba(0,0,0,0.35)');
        radial.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = radial;
        lctx.fillRect(0, 0, layer.width, layer.height);
        lctx.globalCompositeOperation = 'source-over';

        ctx.drawImage(layer, mouthX - regionW / 2, mouthY + drop);
    }

    drawEyelids(px, py) {
        if (this.blink < 0.05) return;
        const { ctx, rig, image, scale } = this;
        const eyeW = rig.eyeW * image.naturalWidth * scale;
        const eyeH = rig.eyeH * image.naturalHeight * scale;
        const [r, g, b] = this.lidShade;

        for (const [fx, fy] of rig.eyes) {
            const x = px(fx);
            const y = py(fy);
            const rx = eyeW * 0.52;
            const ry = eyeH * 0.62;
            // The upper lid slides down over the eye opening and stops on the lower lash line.
            const edge = y - ry + ry * 2 * this.blink;
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            ctx.clip();
            ctx.filter = 'blur(0.6px)';
            const lid = ctx.createLinearGradient(0, y - ry, 0, edge);
            // A closed lid is a little darker than the cheek and shaded towards the brow.
            lid.addColorStop(0, `rgb(${Math.round(r * 0.78)}, ${Math.round(g * 0.72)}, ${Math.round(b * 0.7)})`);
            lid.addColorStop(1, `rgb(${Math.round(r * 0.92)}, ${Math.round(g * 0.88)}, ${Math.round(b * 0.86)})`);
            ctx.fillStyle = lid;
            ctx.beginPath();
            ctx.moveTo(x - rx * 1.2, y - ry * 1.2);
            ctx.lineTo(x + rx * 1.2, y - ry * 1.2);
            ctx.lineTo(x + rx * 1.2, edge - ry * 0.25);
            ctx.quadraticCurveTo(x, edge + ry * 0.35, x - rx * 1.2, edge - ry * 0.25);
            ctx.closePath();
            ctx.fill();
            ctx.filter = 'none';
            // Lash line along the edge of the lid.
            ctx.strokeStyle = `rgba(30, 18, 14, ${0.35 + 0.5 * this.blink})`;
            ctx.lineWidth = Math.max(1, eyeH * 0.1);
            ctx.beginPath();
            ctx.moveTo(x - rx, edge - ry * 0.25);
            ctx.quadraticCurveTo(x, edge + ry * 0.35, x + rx, edge - ry * 0.25);
            ctx.stroke();
            ctx.restore();
        }
    }
}