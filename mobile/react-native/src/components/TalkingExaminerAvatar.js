import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PixelRatio, Platform, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, Image as SvgImage, Path } from 'react-native-svg';
import { Asset } from 'expo-asset';

const FRAME_MS = 1000 / 30;
const NATIVE_FRAME_MS = 1000 / 24;

// Koordinat landmark wajah (0..1) identik dengan backend/config/exam.php (`rig`)
const EXAMINER_CONFIG = {
  hrd: {
    source: require('../../assets/avatars/hrd-portrait.webp'),
    rig: {
      eyes: [
        [0.4395, 0.3164],
        [0.5586, 0.3164],
      ],
      eyeW: 0.0508,
      eyeH: 0.0254,
      mouth: [0.5, 0.4291],
      mouthW: 0.1133,
      chin: 0.5078,
    },
    lidRgb: [222, 184, 160],
    smileLift: 0.075,
  },
  dosen_penguji: {
    source: require('../../assets/avatars/dosen-portrait.webp'),
    rig: {
      eyes: [
        [0.4268, 0.3457],
        [0.5713, 0.3457],
      ],
      eyeW: 0.0449,
      eyeH: 0.0215,
      mouth: [0.501, 0.5068],
      mouthW: 0.1367,
      chin: 0.6104,
    },
    lidRgb: [198, 152, 126],
    smileLift: 0.005,
  },
  investor: {
    source: require('../../assets/avatars/investor-portrait.webp'),
    rig: {
      eyes: [
        [0.4463, 0.2979],
        [0.5537, 0.2979],
      ],
      eyeW: 0.0449,
      eyeH: 0.0195,
      mouth: [0.5, 0.4156],
      mouthW: 0.1035,
      chin: 0.4951,
    },
    lidRgb: [204, 160, 134],
    smileLift: 0.025,
  },
};

function resolvePortraitUri(source) {
  try {
    if (typeof source === 'string') return source;
    if (source && typeof source === 'object' && typeof source.uri === 'string') return source.uri;
    const resolved = Image.resolveAssetSource?.(source);
    if (resolved?.uri) return resolved.uri;
    const asset = Asset.fromModule(source);
    return asset?.localUri || asset?.uri || '';
  } catch (e) {
    return '';
  }
}

/**
 * Mengubah teks dialog penguji menjadi timeline viseme (bukaan rahang & bentuk bibir)
 * per suku kata/huruf dan jeda tanda baca, sehingga gerak mulut mengikuti ritme kata.
 */
function buildVisemeTimeline(text, rate = 0.96) {
  const clean = String(text || '').trim();
  if (!clean) {
    return { frames: [], totalMs: 0 };
  }

  const speed = Math.max(0.65, Math.min(1.5, rate || 0.96));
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
      // Smooth consonant clusters instead of chattering on every letter.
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

function findVisemeOffsetMs(timeline, charIndex) {
  if (!timeline?.frames?.length || typeof charIndex !== 'number') return 0;
  const frame = timeline.frames.find((f) => f.charIndex >= charIndex);
  return frame ? frame.startMs : timeline.totalMs;
}

function sampleVisemeAt(timeline, posMs) {
  const { frames, totalMs } = timeline;
  if (!frames.length || totalMs <= 0) {
    return null;
  }
  if (posMs < 0 || posMs >= totalMs) {
    return { open: 0, round: 0.2, closed: true };
  }

  let lo = 0;
  let hi = frames.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const f = frames[mid];
    if (posMs < f.startMs) {
      hi = mid - 1;
    } else if (posMs > f.endMs) {
      lo = mid + 1;
    } else {
      return f;
    }
  }
  return { open: 0.12, round: 0.2, closed: false };
}

// Browser hanya melaporkan posisi audio tiap ~250 ms (timeupdate). Posisi di antaranya diperkirakan dari jam,
// paling jauh sekian detik, supaya mulut tidak membeku di sela laporan dan tetap berhenti jika audio tersendat.
const MAX_CLOCK_DRIFT_SEC = 0.3;

function computeTargetMouth({
  timeline,
  audioUrl,
  audioCurrentTime,
  audioDuration,
  lastAudioTimeAt,
  speechSync,
  speakingStartedAt,
  audioBuffer,
  now,
  currentRound,
}) {
  let targetOpen = 0;
  let targetRound = currentRound;

  // speechSync aktif = suara perangkat (expo-speech) yang bicara: status pemutar audio adalah sisa klip lama.
  const deviceSpeech = Boolean(speechSync);

  // Jika file audio belum mulai/masih buffering, tahan mulut tetap tertutup. Durasi boleh 0 (belum diketahui
  // browser): selama audio berjalan, mulut mengikuti ritme teks di bawah.
  if (audioUrl && !deviceSpeech && audioCurrentTime <= 0) {
    return { targetOpen: 0, targetRound };
  }

  if (!deviceSpeech && audioDuration > 0 && timeline.totalMs > 0) {
    const clockDrift = audioCurrentTime > 0 && lastAudioTimeAt > 0
      ? Math.min(MAX_CLOCK_DRIFT_SEC, Math.max(0, (now - lastAudioTimeAt) / 1000))
      : 0;
    const posSec = Math.min(audioDuration, Math.max(0, audioCurrentTime + clockDrift));
    const ratio = posSec / audioDuration;
    const viseme = sampleVisemeAt(timeline, ratio * timeline.totalMs);
    const env = audioBuffer ? sampleAudioEnvelope(audioBuffer, posSec) : null;

    if (env) {
      // Utamakan amplitudo audio asli agar bukaan mulut 1:1 dengan suara & langsung menutup saat jeda
      if (env.open < 0.06) {
        targetOpen = 0;
      } else if (viseme) {
        targetOpen = Math.min(0.72, env.open * 0.85 + viseme.open * 0.15);
      } else {
        targetOpen = Math.min(0.72, env.open);
      }
      targetRound = viseme ? env.round * 0.65 + viseme.round * 0.35 : env.round;
      return { targetOpen, targetRound };
    }

    if (viseme) {
      return { targetOpen: Math.min(0.72, viseme.open), targetRound: viseme.round };
    }
  }

  if (timeline.frames.length && timeline.totalMs > 0) {
    let posMs = Math.max(0, now - (speakingStartedAt || now));
    if (speechSync?.charAt) {
      const baseMs = findVisemeOffsetMs(timeline, speechSync.charIndex);
      posMs = baseMs + Math.max(0, now - speechSync.charAt);
    }
    const viseme = sampleVisemeAt(timeline, posMs);
    if (viseme) {
      return { targetOpen: viseme.open, targetRound: viseme.round };
    }
  }

  const t = Math.max(0, now - (speakingStartedAt || now)) / 1000;
  const syllable = Math.max(0, Math.sin(t * 9.3) * 0.6 + Math.sin(t * 13.7 + 1.3) * 0.4);
  return {
    targetOpen: Math.min(0.72, syllable * 0.7),
    targetRound: 0.5 + 0.5 * Math.sin(t * 2.3),
  };
}

/**
 * Mengukur energi suara (RMS) & kecerahan spektrum (zero-crossing rate) dari AudioBuffer
 * pada detik ke-`tSec` untuk sinkronisasi bibir 1:1 dengan file suara penguji.
 */
function sampleAudioEnvelope(audioBuffer, tSec) {
  if (!audioBuffer || tSec < 0 || tSec >= audioBuffer.duration) {
    return null;
  }
  const sampleRate = audioBuffer.sampleRate;
  const data = audioBuffer.getChannelData(0);
  const windowSize = Math.max(128, Math.round(sampleRate * 0.04));
  const center = Math.floor(tSec * sampleRate);
  const start = Math.max(0, center - (windowSize >> 1));
  const end = Math.min(data.length, start + windowSize);
  const count = end - start;
  if (count <= 1) return null;

  let sumSq = 0;
  let crossings = 0;
  let prev = data[start];
  for (let i = start; i < end; i += 1) {
    const v = data[i];
    sumSq += v * v;
    if ((v >= 0 && prev < 0) || (v < 0 && prev >= 0)) {
      crossings += 1;
    }
    prev = v;
  }

  const rms = Math.sqrt(sumSq / count);
  const open = Math.min(1, Math.max(0, (rms - 0.012) * 5.8));
  const zcr = crossings / count;
  const round = Math.min(1, Math.max(0, 1 - (zcr - 0.03) / 0.14));
  return { open, round };
}

function computeCropRect(W, H, cw, ch, rig) {
  const eyeY = (rig.eyes[0][1] + rig.eyes[1][1]) / 2;
  const faceSpan = Math.min(1, (rig.chin - eyeY) * 2.75);
  const cx = rig.mouth[0];
  const cy = (eyeY + rig.chin) / 2;

  let cropH = Math.min(H, faceSpan * H);
  let scale = ch / cropH;
  let cropW = cw / scale;

  if (cropW > W) {
    cropW = W;
    scale = cw / cropW;
    cropH = ch / scale;
  }

  const cropX = Math.max(0, Math.min(W - cropW, cx * W - cropW / 2));
  const headAnchoredY = eyeY * H - cropH * 0.36;
  const centeredY = cy * H - cropH / 2;
  const cropY = Math.max(0, Math.min(H - cropH, Math.min(centeredY, headAnchoredY)));

  return { x: cropX, y: cropY, width: cropW, height: cropH, scale };
}

/**
 * Web renderer: HTML5 <canvas> penuh di dalam tile Zoom, memporting engine TalkingAvatar
 * dari frontend/src/js/avatar.js plus sinkronisasi AudioBuffer / Viseme Timeline.
 */
function WebTalkingAvatar({
  config,
  isSpeaking,
  isThinking,
  isListening,
  dialogue,
  audioUrl,
  audioCurrentTime,
  audioDuration,
  speechSync,
  speakingRate,
  altText,
  reducedMotion,
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    isSpeaking,
    isThinking,
    isListening,
    reducedMotion,
    audioCurrentTime,
    audioDuration,
    speechSync,
    lastAudioTimeSeen: 0,
    lastAudioTimeAt: 0,
    speakingStartedAt: 0,
    timeline: { frames: [], totalMs: 0 },
    audioBuffer: null,
  });
  const audioCacheRef = useRef(new Map());
  const audioCtxRef = useRef(null);

  const imageUri = useMemo(() => resolvePortraitUri(config.source), [config.source]);

  stateRef.current.isSpeaking = isSpeaking;
  stateRef.current.isThinking = isThinking;
  stateRef.current.isListening = isListening;
  stateRef.current.reducedMotion = reducedMotion;
  stateRef.current.audioUrl = audioUrl;
  stateRef.current.audioDuration = audioDuration;
  stateRef.current.speechSync = speechSync;
  if (audioCurrentTime !== stateRef.current.lastAudioTimeSeen) {
    stateRef.current.lastAudioTimeSeen = audioCurrentTime;
    stateRef.current.lastAudioTimeAt = Date.now();
  }
  stateRef.current.audioCurrentTime = audioCurrentTime;

  useEffect(() => {
    const activeText = speechSync?.text || dialogue;
    const activeRate = speechSync?.rate || speakingRate;
    stateRef.current.timeline = buildVisemeTimeline(activeText, activeRate);
  }, [dialogue, speakingRate, speechSync?.text, speechSync?.rate]);

  useEffect(() => {
    if (isSpeaking) {
      stateRef.current.speakingStartedAt = Date.now();
    }
  }, [isSpeaking, dialogue, audioUrl, speechSync?.startedAt]);

  useEffect(() => {
    let cancelled = false;
    stateRef.current.audioBuffer = null;

    if (!audioUrl || typeof window === 'undefined') {
      return undefined;
    }

    const cached = audioCacheRef.current.get(audioUrl);
    if (cached) {
      stateRef.current.audioBuffer = cached;
      return undefined;
    }

    (async () => {
      try {
        const res = await fetch(audioUrl);
        if (!res.ok || cancelled) return;
        const arrayBuf = await res.arrayBuffer();
        if (cancelled) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const decoded = await audioCtxRef.current.decodeAudioData(arrayBuf);
        if (!cancelled && decoded) {
          audioCacheRef.current.set(audioUrl, decoded);
          stateRef.current.audioBuffer = decoded;
        }
      } catch (e) {
        // Fallback otomatis ke timeline viseme teks
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [audioUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined' || !imageUri) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let destroyed = false;
    let ready = false;
    let lastFrame = 0;
    const startedAt = performance.now();

    let open = 0;
    let round = 0.25;
    let blink = 0;
    let nextBlinkAt = performance.now() + 1400;
    let blinkStartedAt = 0;
    let doubleBlink = false;
    let lidShade = config.lidRgb;
    let crop = null;
    let jawLayer = null;
    let warpCache = null;

    const img = new window.Image();
    if (/^https?:\/\//i.test(imageUri) && !imageUri.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';

    const buildWarpCache = () => {
      try {
        const W = img.naturalWidth;
        const H = img.naturalHeight;
        const rig = config.rig;
        const mouthSrcX = rig.mouth[0] * W;
        const mouthSrcY = rig.mouth[1] * H;
        const jawLenSrc = (rig.chin - rig.mouth[1]) * H;
        const halfMouthSrcW = (rig.mouthW * W) / 2;
        const srcLeft = mouthSrcX - halfMouthSrcW * 1.65;
        const srcTop = mouthSrcY - jawLenSrc * 0.14;
        const srcW = halfMouthSrcW * 3.3;
        const srcH = jawLenSrc * 1.28;
        const PW = 280;
        const PH = 200;

        const sc = document.createElement('canvas');
        sc.width = PW;
        sc.height = PH;
        const sctx = sc.getContext('2d', { willReadFrequently: true });
        sctx.drawImage(img, srcLeft, srcTop, srcW, srcH, 0, 0, PW, PH);
        const srcPixels = sctx.getImageData(0, 0, PW, PH).data;

        const oc = document.createElement('canvas');
        oc.width = PW;
        oc.height = PH;
        const octx = oc.getContext('2d');
        const outImg = octx.createImageData(PW, PH);

        warpCache = {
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
          smileLift: (config.smileLift ?? 0.012) * PH,
        };
      } catch (e) {
        warpCache = null;
      }
    };

    const resizeAndCrop = () => {
      if (!img.naturalWidth) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 360;
      const cssH = canvas.clientHeight || 240;
      const targetW = Math.max(1, Math.round(cssW * ratio));
      const targetH = Math.max(1, Math.round(cssH * ratio));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      crop = computeCropRect(img.naturalWidth, img.naturalHeight, canvas.width, canvas.height, config.rig);
    };

    const sampleLidColor = () => {
      try {
        const W = img.naturalWidth;
        const H = img.naturalHeight;
        const rig = config.rig;
        const r = Math.max(2, Math.round(0.005 * W));
        const probe = document.createElement('canvas');
        probe.width = r * 2;
        probe.height = r * 2;
        const pctx = probe.getContext('2d', { willReadFrequently: true });
        pctx.drawImage(
          img,
          rig.eyes[0][0] * W - r,
          (rig.eyes[0][1] + rig.eyeH * 1.3) * H - r,
          r * 2,
          r * 2,
          0,
          0,
          r * 2,
          r * 2
        );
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
        if (n > 0) {
          lidShade = [Math.round(red / n), Math.round(green / n), Math.round(blue / n)];
        }
      } catch (e) {
        lidShade = config.lidRgb;
      }
    };

    const drawLoop = (now) => {
      if (destroyed) return;
      rafId = window.requestAnimationFrame(drawLoop);
      if (now - lastFrame < FRAME_MS || document.hidden) return;
      const dt = Math.min(100, now - (lastFrame || now));
      lastFrame = now;

      if (!ready) return;
      resizeAndCrop();
      if (!crop) return;

      const s = stateRef.current;
      let targetOpen = 0;
      let targetRound = round;

      if (s.isSpeaking) {
        const res = computeTargetMouth({
          timeline: s.timeline,
          audioUrl: s.audioUrl,
          audioCurrentTime: s.audioCurrentTime,
          audioDuration: s.audioDuration,
          lastAudioTimeAt: s.lastAudioTimeAt,
          speechSync: s.speechSync,
          speakingStartedAt: s.speakingStartedAt,
          audioBuffer: s.audioBuffer,
          // Jam yang sama dengan speechSync.charAt (Date.now), bukan waktu requestAnimationFrame.
          now: Date.now(),
          currentRound: round,
        });
        targetOpen = res.targetOpen;
        targetRound = res.targetRound;
      }

      const cappedOpen = Math.min(targetOpen, 0.72);
      const speed = cappedOpen > open ? 0.55 : 0.38;
      open += (cappedOpen - open) * Math.min(1, speed * (dt / FRAME_MS));
      round += (targetRound - round) * 0.28;

      if (!blinkStartedAt && now >= nextBlinkAt) {
        blinkStartedAt = now;
      }
      if (blinkStartedAt) {
        const bt = (now - blinkStartedAt) / 160;
        blink = bt < 0.5 ? bt * 2 : Math.max(0, 2 - bt * 2);
        if (bt >= 1) {
          blink = 0;
          blinkStartedAt = 0;
          if (!doubleBlink && Math.random() < 0.18) {
            doubleBlink = true;
            nextBlinkAt = now + 120;
          } else {
            doubleBlink = false;
            const base = s.isThinking ? 4200 : s.isSpeaking ? 2600 : 3400;
            nextBlinkAt = now + base * (0.5 + Math.random());
          }
        }
      }

      const t = (now - startedAt) / 1000;
      const breathe = s.reducedMotion ? 0 : Math.sin(t * 1.1) * 0.0015;
      const tilt = s.reducedMotion ? 0 : s.isThinking ? 1.8 : 0;
      const dx = s.reducedMotion ? 0 : s.isThinking ? 0.003 : 0;
      const dy = s.reducedMotion
        ? 0
        : s.isListening
          ? breathe + Math.max(0, Math.sin(t * 2.4)) ** 4 * 0.0035
          : breathe;
      const zoom = s.reducedMotion ? 1 : s.isListening ? 1.015 : 1;

      const W = img.naturalWidth;
      const H = img.naturalHeight;
      const { scale } = crop;
      const rig = config.rig;
      const px = (fx) => (fx * W - crop.x) * scale;
      const py = (fy) => (fy * H - crop.y) * scale;

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const pivotX = px(rig.mouth[0]);
      const pivotY = py(rig.chin + (rig.chin - rig.mouth[1]) * 0.8);
      ctx.translate(pivotX + dx * canvas.width, pivotY + dy * canvas.height);
      ctx.rotate((tilt * Math.PI) / 180);
      ctx.scale(zoom, zoom);
      ctx.translate(-pivotX, -pivotY);

      const overX = crop.width * 0.04;
      const overY = crop.height * 0.04;
      ctx.drawImage(
        img,
        crop.x - overX,
        crop.y - overY,
        crop.width + overX * 2,
        crop.height + overY * 2,
        -overX * scale,
        -overY * scale,
        canvas.width + overX * 2 * scale,
        canvas.height + overY * 2 * scale
      );

      if (open >= 0.02) {
        if (warpCache) {
          const {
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
            mouthPatchY,
            chinPatchY,
            lipsBaseRx,
            smileLift,
          } = warpCache;
          const out = outImg.data;
          const cx = PW * 0.5;
          const maxDropPx = open * (chinPatchY - mouthPatchY) * 0.17;
          const lipsRx = lipsBaseRx * (0.86 - round * 0.16);
          const blendRx = PW * 0.44;
          const vSpan = PH - mouthPatchY - 2;

          for (let y = 0; y < PH; y += 1) {
            const rowBase = y * PW * 4;

            for (let x = 0; x < PW; x += 1) {
              const di = rowBase + x * 4;
              const dxAbs = Math.abs(x - cx);
              const lipT = Math.min(1, dxAbs / Math.max(1, lipsRx));
              const seamY = mouthPatchY - smileLift * (lipT * lipT);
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
              const sy = inLips ? y - d : Math.max(seamY, y - d);

              if (inLips && sy < seamY && gapH >= 0.7) {
                const gapT = Math.min(1, Math.max(0, (y - seamY) / gapH));
                let mr = 34 + gapT * 36;
                let mg = 12 + gapT * 14;
                let mb = 14 + gapT * 15;

                if (open > 0.24 && dxAbs < lipsRx * 0.62 && gapT > 0.1 && gapT < 0.44) {
                  const shade = Math.min(1, (gapT - 0.1) / 0.12);
                  const tx = 1 - Math.pow(dxAbs / (lipsRx * 0.62), 2);
                  const teethAlpha = 0.7 * shade * tx;
                  mr = mr * (1 - teethAlpha) + 226 * teethAlpha;
                  mg = mg * (1 - teethAlpha) + 218 * teethAlpha;
                  mb = mb * (1 - teethAlpha) + 208 * teethAlpha;
                }

                // Soften top & bottom lip edges (anti-aliased 1.2px transition into photo pixels).
                const edgeDist = Math.min(y - seamY, seamY + gapH - y);
                const edgeBlend = Math.min(1, Math.max(0, edgeDist / 1.2));
                const sY = Math.min(PH - 1, Math.max(0, Math.round(seamY)));
                const si = (sY * PW + x) * 4;
                out[di] = srcPixels[si] * (1 - edgeBlend) + mr * edgeBlend;
                out[di + 1] = srcPixels[si + 1] * (1 - edgeBlend) + mg * edgeBlend;
                out[di + 2] = srcPixels[si + 2] * (1 - edgeBlend) + mb * edgeBlend;
                out[di + 3] = 255;
              } else {
                const clampedSy = Math.max(0, Math.min(PH - 1, sy));
                const y0 = Math.floor(clampedSy);
                const y1 = Math.min(PH - 1, y0 + 1);
                const f = clampedSy - y0;
                const i0 = (y0 * PW + x) * 4;
                const i1 = (y1 * PW + x) * 4;
                out[di] = srcPixels[i0] + (srcPixels[i1] - srcPixels[i0]) * f;
                out[di + 1] = srcPixels[i0 + 1] + (srcPixels[i1 + 1] - srcPixels[i0 + 1]) * f;
                out[di + 2] = srcPixels[i0 + 2] + (srcPixels[i1 + 2] - srcPixels[i0 + 2]) * f;
                out[di + 3] = Math.min(1, d * 1.5) * 255;
              }
            }
          }

          octx.putImageData(outImg, 0, 0);
          ctx.drawImage(
            oc,
            0,
            0,
            PW,
            PH,
            (srcLeft - crop.x) * scale,
            (srcTop - crop.y) * scale,
            srcW * scale,
            srcH * scale
          );
        } else {
          const mouthX = px(rig.mouth[0]);
          const mouthY = py(rig.mouth[1]);
          const jawLength = (rig.chin - rig.mouth[1]) * H * scale;
          const drop = open * jawLength * 0.14;
          const halfWidth = (rig.mouthW * W * scale) / 2;
          const lipsHalf = halfWidth * (0.86 - round * 0.18);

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

          if (open > 0.28) {
            ctx.fillStyle = 'rgba(226, 218, 208, 0.72)';
            ctx.beginPath();
            ctx.ellipse(
              mouthX,
              mouthY + drop * 0.2,
              lipsHalf * 0.56,
              Math.max(1.2, drop * 0.16),
              0,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
          ctx.restore();

          if (!jawLayer) jawLayer = document.createElement('canvas');
          const regionW = halfWidth * 2 * 1.85;
          const regionH = jawLength * 1.25;
          jawLayer.width = Math.max(1, Math.round(regionW));
          jawLayer.height = Math.max(1, Math.round(regionH));
          const lctx = jawLayer.getContext('2d');
          lctx.clearRect(0, 0, jawLayer.width, jawLayer.height);
          const srcX = crop.x + (mouthX - regionW / 2) / scale;
          const srcY = rig.mouth[1] * H;
          lctx.drawImage(img, srcX, srcY, regionW / scale, regionH / scale, 0, 0, jawLayer.width, jawLayer.height);

          lctx.globalCompositeOperation = 'destination-in';
          const radial = lctx.createRadialGradient(
            jawLayer.width / 2,
            jawLayer.height * 0.28,
            jawLayer.width * 0.16,
            jawLayer.width / 2,
            jawLayer.height * 0.4,
            Math.max(jawLayer.width, jawLayer.height) * 0.54
          );
          radial.addColorStop(0, 'rgba(0,0,0,1)');
          radial.addColorStop(0.7, 'rgba(0,0,0,1)');
          radial.addColorStop(0.88, 'rgba(0,0,0,0.35)');
          radial.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = radial;
          lctx.fillRect(0, 0, jawLayer.width, jawLayer.height);
          lctx.globalCompositeOperation = 'source-over';

          ctx.drawImage(jawLayer, mouthX - regionW / 2, mouthY + drop);
        }
      }

      if (blink >= 0.05) {
        const eyeW = rig.eyeW * W * scale;
        const eyeH = rig.eyeH * H * scale;
        const [r, g, b] = lidShade;

        for (const [fx, fy] of rig.eyes) {
          const x = px(fx);
          const y = py(fy);
          const rx = eyeW * 0.52;
          const ry = eyeH * 0.62;
          const edge = y - ry + ry * 2 * blink;

          ctx.save();
          ctx.beginPath();
          ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
          ctx.clip();
          const lid = ctx.createLinearGradient(0, y - ry, 0, edge);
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

          ctx.strokeStyle = `rgba(30, 18, 14, ${0.35 + 0.5 * blink})`;
          ctx.lineWidth = Math.max(1, eyeH * 0.1);
          ctx.beginPath();
          ctx.moveTo(x - rx, edge - ry * 0.25);
          ctx.quadraticCurveTo(x, edge + ry * 0.35, x + rx, edge - ry * 0.25);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    };

    img.onload = () => {
      if (destroyed) return;
      sampleLidColor();
      buildWarpCache();
      resizeAndCrop();
      ready = true;
      rafId = window.requestAnimationFrame(drawLoop);
    };
    img.src = imageUri;

    return () => {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [imageUri, config]);

  return (
    <View style={styles.fill}>
      <Image
        source={config.source}
        accessibilityLabel={altText}
        style={[
          styles.fill,
          Platform.OS === 'web' && { objectFit: 'cover', objectPosition: 'center 15%' },
        ]}
        resizeMode="cover"
      />
      {React.createElement('canvas', {
        ref: canvasRef,
        role: 'img',
        'aria-label': altText,
        style: {
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
        },
      })}
    </View>
  );
}

/**
 * Native renderer (Android/iOS, Expo Go): same jaw warp as the website (frontend/src/js/avatar.js), built from
 * plain Views instead of an SVG mask. The lower face below the lip line is cut into a grid of small cells that
 * each show the portrait shifted down by drop * wx * wy (cosine falloff to the sides, power falloff to the chin),
 * so the edges blend into the still photo without a visible seam, and the gap that opens under the upper lip is
 * the dark inside of the mouth with a hint of teeth. The jaw is one Animated.Value animated on the native driver
 * from the frame loop, so a frame no longer re-renders the component (only a blink does).
 */
const JAW_COLS = 32;
const JAW_ROWS = 7;
// The website opens the jaw by 0.17 of its length and its loudness meter often drives it near 1; the phone has
// no meter (only the text rhythm) and a smaller tile, so it opens wider per unit and boosts the target a bit.
const NATIVE_JAW_DROP = 0.26;
const NATIVE_OPEN_BOOST = 1.15;

function buildJawGrid(layout) {
  const { mouthX, mouthY, jawLength, halfWidth, smileLift, imgLeft, imgTop } = layout;
  const snap = PixelRatio.roundToNearestPixel;
  const blendRx = halfWidth * 1.45;
  const lipsRx = halfWidth * 0.82;
  const vSpan = jawLength * 1.14;
  const maxDrop = jawLength * NATIVE_JAW_DROP;

  const xs = [];
  for (let c = 0; c <= JAW_COLS; c += 1) xs.push(snap(mouthX - blendRx + (2 * blendRx * c) / JAW_COLS));
  // Rows get finer near the lips, where the shift changes fastest.
  const ys = [];
  for (let r = 0; r <= JAW_ROWS; r += 1) ys.push(snap(mouthY + vSpan * Math.pow(r / JAW_ROWS, 1.5)));
  // The lip line rises towards the corners of a smiling mouth, so every column starts a little higher (the web
  // patch is 1.28 jaw lengths tall and smileLift is a fraction of it). It starts at the height of its outer edge:
  // the steps between the columns then lie above the lip line, under the upper lip drawn on top (see upperLip).
  const cornerLift = smileLift * jawLength * 1.28;
  const columnLift = (dxAbs, width) => cornerLift * Math.min(1, (dxAbs + width / 2) / lipsRx) ** 2;

  const cells = [];
  for (let r = 0; r < JAW_ROWS; r += 1) {
    for (let c = 0; c < JAW_COLS; c += 1) {
      const left = xs[c];
      const width = xs[c + 1] - left;
      const height = ys[r + 1] - ys[r];
      if (width <= 0 || height <= 0) continue;
      const dxAbs = Math.abs(left + width / 2 - mouthX);
      const lift = columnLift(dxAbs, width);
      const top = ys[r] - lift;
      const seamY = ys[0] - lift;
      const ny = Math.min(1, (top + height / 2 - seamY) / vSpan);
      const wx = 0.5 * (1 + Math.cos(Math.PI * Math.min(1, dxAbs / blendRx)));
      const wy = Math.pow(1 - ny, 1.45);
      const dFull = maxDrop * wx * wy;
      // Between the lips the shifted layer starts at the lip line, so the gap above it shows the dark inside of
      // the mouth (the gap can be taller than the thin first row, so this holds in every row). Beside the lips the
      // layer starts higher, so the photo just slides down there and never shows through twice.
      const inLips = dxAbs < lipsRx;
      const layerTop = inLips ? seamY - top : seamY - top - dFull - 1;
      const teethT = inLips && layerTop + dFull * 0.4 > 0 ? 1 - Math.pow(dxAbs / (lipsRx * 0.62), 2) : 0;
      cells.push({
        key: `${r}-${c}`,
        left,
        top,
        width,
        height,
        dFull,
        // Only the cells the gap can reach get the dark inside (elsewhere it would bleed through the edges).
        cavity: inLips && layerTop + dFull > 0,
        teethT: Math.max(0, teethT),
        layerTop,
        imgX: imgLeft - left,
        imgY: imgTop - (top + layerTop),
      });
    }
  }
  // Dark strips under the cells, each a little wider than its column, so the cell edges inside the open mouth
  // never show the still photo. They stay inside the gap (0.9 of the drop).
  const cavity = [];
  for (let c = 0; c < JAW_COLS; c += 1) {
    const width = xs[c + 1] - xs[c];
    const dxAbs = Math.abs(xs[c] + width / 2 - mouthX);
    if (width <= 0 || dxAbs >= lipsRx) continue;
    cavity.push({
      key: `cavity-${c}`,
      left: xs[c] - 0.5,
      top: ys[0] - columnLift(dxAbs, width),
      width: width + 1,
      height: maxDrop * 0.45 * (1 + Math.cos((Math.PI * dxAbs) / blendRx)),
    });
  }
  // The still upper lip just above the lip line, with a smooth edge (the parabola of columnLift as one curve).
  const lipTop = cornerLift * 2 + 2;
  const upperLip = {
    left: mouthX - lipsRx,
    top: ys[0] - lipTop,
    width: lipsRx * 2,
    height: lipTop,
    path: `M0 0 V${lipTop - cornerLift} Q${lipsRx} ${lipTop + cornerLift} ${lipsRx * 2} ${lipTop - cornerLift} V0 Z`,
  };
  return { cells, cavity, upperLip };
}

function NativeTalkingAvatar({
  config,
  isSpeaking,
  isThinking,
  isListening,
  dialogue,
  audioCurrentTime,
  audioDuration,
  speechSync,
  speakingRate,
  altText,
  reducedMotion,
}) {
  const [tileSize, setTileSize] = useState({ width: 0, height: 0 });
  const [blink, setBlink] = useState(0);
  const openAV = useRef(new Animated.Value(0)).current;
  const headTilt = useRef(new Animated.Value(0)).current;
  const headZoom = useRef(new Animated.Value(1.03)).current;

  const assetMeta = useMemo(() => Asset.fromModule(config.source), [config.source]);
  const activeText = speechSync?.text || dialogue;
  const activeRate = speechSync?.rate || speakingRate;
  const timeline = useMemo(() => buildVisemeTimeline(activeText, activeRate), [activeText, activeRate]);

  const stateRef = useRef({
    isSpeaking,
    audioCurrentTime,
    audioDuration,
    speechSync,
    timeline,
    lastAudioTimeSeen: 0,
    lastAudioTimeAt: 0,
    speakingStartedAt: 0,
  });

  stateRef.current.isSpeaking = isSpeaking;
  stateRef.current.audioDuration = audioDuration;
  stateRef.current.speechSync = speechSync;
  stateRef.current.timeline = timeline;
  if (audioCurrentTime !== stateRef.current.lastAudioTimeSeen) {
    stateRef.current.lastAudioTimeSeen = audioCurrentTime;
    stateRef.current.lastAudioTimeAt = Date.now();
  }
  stateRef.current.audioCurrentTime = audioCurrentTime;

  useEffect(() => {
    if (isSpeaking) {
      stateRef.current.speakingStartedAt = Date.now();
    }
  }, [isSpeaking, dialogue, speechSync?.startedAt]);

  useEffect(() => {
    if (reducedMotion) {
      headZoom.setValue(1);
      headTilt.setValue(0);
      return;
    }

    Animated.timing(headZoom, {
      toValue: isListening ? 1.045 : 1.03,
      duration: 320,
      useNativeDriver: true,
    }).start();

    Animated.timing(headTilt, {
      toValue: isThinking ? 1.5 : 0,
      duration: 380,
      useNativeDriver: true,
    }).start();
  }, [isSpeaking, isThinking, isListening, reducedMotion]);

  useEffect(() => {
    let rafId = 0;
    let lastFrame = 0;
    let currentOpen = 0;
    let shownOpen = 0;
    let currentRound = 0.25;
    let blinkValue = 0;
    let shownBlink = 0;
    let blinkStartedAt = 0;
    let nextBlinkAt = Date.now() + 1400;

    const tick = () => {
      const now = Date.now();
      rafId = requestAnimationFrame(tick);
      if (now - lastFrame < NATIVE_FRAME_MS) return;
      const dt = Math.min(100, now - (lastFrame || now));
      lastFrame = now;

      const s = stateRef.current;
      let targetOpen = 0;
      let targetRound = currentRound;
      if (s.isSpeaking) {
        const res = computeTargetMouth({
          timeline: s.timeline,
          audioCurrentTime: s.audioCurrentTime,
          audioDuration: s.audioDuration,
          lastAudioTimeAt: s.lastAudioTimeAt,
          speechSync: s.speechSync,
          speakingStartedAt: s.speakingStartedAt,
          audioBuffer: null,
          now,
          currentRound,
        });
        targetOpen = Math.min(1, res.targetOpen * NATIVE_OPEN_BOOST);
        targetRound = res.targetRound;
      }

      const speed = targetOpen > currentOpen ? 0.68 : 0.42;
      currentOpen += (targetOpen - currentOpen) * Math.min(1, speed * (dt / NATIVE_FRAME_MS));
      currentRound += (targetRound - currentRound) * 0.28;
      const nextOpen = currentOpen > 0.015 ? currentOpen : 0;
      if (Math.abs(nextOpen - shownOpen) > 0.004) {
        shownOpen = nextOpen;
        Animated.timing(openAV, {
          toValue: nextOpen,
          duration: NATIVE_FRAME_MS,
          easing: Easing.linear,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }

      if (!blinkStartedAt && now >= nextBlinkAt) {
        blinkStartedAt = now;
      }
      if (blinkStartedAt) {
        const bt = (now - blinkStartedAt) / 160;
        blinkValue = bt < 0.5 ? bt * 2 : Math.max(0, 2 - bt * 2);
        if (bt >= 1) {
          blinkValue = 0;
          blinkStartedAt = 0;
          nextBlinkAt = now + (s.isSpeaking ? 2600 : 3400) * (0.6 + Math.random() * 0.7);
        }
      }
      const nextBlink = blinkValue > 0.04 ? blinkValue : 0;
      if (nextBlink !== shownBlink) {
        shownBlink = nextBlink;
        setBlink(nextBlink);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const W = assetMeta?.width || 768;
  const H = assetMeta?.height || 768;
  const rig = config.rig;

  const layout = useMemo(() => {
    if (!tileSize.width || !tileSize.height) return null;
    const crop = computeCropRect(W, H, tileSize.width, tileSize.height, rig);
    const px = (fx) => (fx * W - crop.x) * crop.scale;
    const py = (fy) => (fy * H - crop.y) * crop.scale;
    return {
      crop,
      px,
      py,
      imgLeft: -crop.x * crop.scale,
      imgTop: -crop.y * crop.scale,
      imgW: W * crop.scale,
      imgH: H * crop.scale,
      mouthX: px(rig.mouth[0]),
      mouthY: py(rig.mouth[1]),
      jawLength: (rig.chin - rig.mouth[1]) * H * crop.scale,
      halfWidth: (rig.mouthW * W * crop.scale) / 2,
      smileLift: config.smileLift ?? 0.012,
    };
  }, [tileSize, W, H, rig, config.smileLift]);

  const jawGrid = useMemo(() => {
    if (!layout) return { cells: [], cavity: [], upperLip: null };
    const grid = buildJawGrid(layout);
    return {
      cavity: grid.cavity,
      upperLip: grid.upperLip,
      cells: grid.cells.map((cell) => ({
      ...cell,
      shift: Animated.multiply(openAV, cell.dFull),
      teethShift: Animated.multiply(openAV, cell.dFull * 0.1),
      })),
    };
  }, [layout, openAV]);

  // At rest the grid is hidden, so the still photo shows exactly as it is.
  const jawOpacity = openAV.interpolate({ inputRange: [0, 0.015, 0.03], outputRange: [0, 0, 1], extrapolate: 'clamp' });
  const teethOpacity = openAV.interpolate({ inputRange: [0, 0.22, 0.42], outputRange: [0, 0, 0.75], extrapolate: 'clamp' });

  const rotateDeg = headTilt.interpolate({
    inputRange: [-1, 0, 2.2],
    outputRange: ['-1.6deg', '0deg', '3deg'],
  });

  const [r, g, b] = config.lidRgb;

  return (
    <View
      style={styles.fill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width && height) setTileSize({ width, height });
      }}
    >
      {layout ? (
        <Animated.View
          style={[
            styles.fill,
            {
              transform: [{ scale: headZoom }, { rotate: rotateDeg }],
            },
          ]}
        >
          {/* Base portrait */}
          <Image
            source={config.source}
            accessibilityLabel={altText}
            style={{
              position: 'absolute',
              left: layout.imgLeft,
              top: layout.imgTop,
              width: layout.imgW,
              height: layout.imgH,
            }}
            resizeMode="stretch"
          />

          {/* Jaw warp: cells of the lower face shifted down, the inside of the mouth shows in the gap */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: jawOpacity }]}>
            {jawGrid.cavity.map((strip) => (
              <Animated.View
                key={strip.key}
                style={{
                  position: 'absolute',
                  left: strip.left,
                  top: strip.top,
                  width: strip.width,
                  height: strip.height,
                  backgroundColor: '#2A0E11',
                  transformOrigin: 'top',
                  transform: [{ scaleY: openAV }],
                }}
              />
            ))}
            {jawGrid.cells.map((cell) => (
              <View
                key={cell.key}
                style={{
                  position: 'absolute',
                  left: cell.left,
                  top: cell.top,
                  width: cell.width,
                  height: cell.height,
                  overflow: 'hidden',
                }}
              >
                {cell.cavity && (
                  // Grows with the gap, so it never sits behind the lower lip and shows at the cell edges.
                  <Animated.View
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: cell.layerTop,
                      height: cell.dFull + 1,
                      backgroundColor: '#2A0E11',
                      transformOrigin: 'top',
                      transform: [{ scaleY: openAV }],
                    }}
                  />
                )}
                {cell.teethT > 0 && (
                  <Animated.View
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: cell.layerTop,
                      height: Math.max(1, cell.dFull * 0.3),
                      backgroundColor: `rgba(226, 218, 208, ${(0.9 * cell.teethT).toFixed(3)})`,
                      opacity: teethOpacity,
                      transformOrigin: 'top',
                      transform: [{ translateY: cell.teethShift }, { scaleY: openAV }],
                    }}
                  />
                )}
                <Animated.View
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: cell.layerTop,
                    width: cell.width,
                    height: cell.height - cell.layerTop,
                    overflow: 'hidden',
                    transform: [{ translateY: cell.shift }],
                  }}
                >
                  <Image
                    source={config.source}
                    style={{
                      position: 'absolute',
                      left: cell.imgX,
                      top: cell.imgY,
                      width: layout.imgW,
                      height: layout.imgH,
                    }}
                    resizeMode="stretch"
                  />
                </Animated.View>
              </View>
            ))}
            {jawGrid.upperLip && (
              <Svg
                width={jawGrid.upperLip.width}
                height={jawGrid.upperLip.height}
                style={{ position: 'absolute', left: jawGrid.upperLip.left, top: jawGrid.upperLip.top }}
              >
                <Defs>
                  <ClipPath id="voicUpperLip">
                    <Path d={jawGrid.upperLip.path} />
                  </ClipPath>
                </Defs>
                <SvgImage
                  href={config.source}
                  x={layout.imgLeft - jawGrid.upperLip.left}
                  y={layout.imgTop - jawGrid.upperLip.top}
                  width={layout.imgW}
                  height={layout.imgH}
                  preserveAspectRatio="none"
                  clipPath="url(#voicUpperLip)"
                />
              </Svg>
            )}
          </Animated.View>

          {/* Eyelids */}
          {blink >= 0.05 && (
            <Svg width={tileSize.width} height={tileSize.height} style={StyleSheet.absoluteFill}>
              {rig.eyes.map(([fx, fy], idx) => {
                const x = layout.px(fx);
                const y = layout.py(fy);
                const rx = rig.eyeW * W * layout.crop.scale * 0.52;
                const ry = rig.eyeH * H * layout.crop.scale * 0.62;
                const h = ry * 2 * blink;
                return (
                  <Ellipse
                    key={idx}
                    cx={x}
                    cy={y - ry + h / 2}
                    rx={rx}
                    ry={Math.max(1, h / 2)}
                    fill={`rgb(${Math.round(r * 0.86)}, ${Math.round(g * 0.8)}, ${Math.round(b * 0.78)})`}
                  />
                );
              })}
            </Svg>
          )}
        </Animated.View>
      ) : (
        <Image source={config.source} style={styles.fill} resizeMode="cover" />
      )}
    </View>
  );
}

export default function TalkingExaminerAvatar({
  roleType = 'dosen_penguji',
  isSpeaking = false,
  isThinking = false,
  isListening = false,
  dialogue = '',
  audioUrl = null,
  audioCurrentTime = 0,
  audioDuration = 0,
  speechSync = null,
  speakingRate = 0.96,
  altText = 'Avatar penguji',
  reducedMotion = false,
}) {
  const config = EXAMINER_CONFIG[roleType] || EXAMINER_CONFIG.dosen_penguji;

  // On the web build, `window.__VOIC_NATIVE_AVATAR = true` shows the phone renderer (to check it in a browser).
  if (Platform.OS === 'web' && !(typeof window !== 'undefined' && window.__VOIC_NATIVE_AVATAR)) {
    return (
      <WebTalkingAvatar
        config={config}
        isSpeaking={isSpeaking}
        isThinking={isThinking}
        isListening={isListening}
        dialogue={dialogue}
        audioUrl={audioUrl}
        audioCurrentTime={audioCurrentTime}
        audioDuration={audioDuration}
        speechSync={speechSync}
        speakingRate={speakingRate}
        altText={altText}
        reducedMotion={reducedMotion}
      />
    );
  }

  return (
    <NativeTalkingAvatar
      config={config}
      isSpeaking={isSpeaking}
      isThinking={isThinking}
      isListening={isListening}
      dialogue={dialogue}
      audioCurrentTime={audioCurrentTime}
      audioDuration={audioDuration}
      speechSync={speechSync}
      speakingRate={speakingRate}
      altText={altText}
      reducedMotion={reducedMotion}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
});
