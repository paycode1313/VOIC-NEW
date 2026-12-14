import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient as SvgLinearGradient, Rect, Stop } from 'react-native-svg';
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
      mouth: [0.5, 0.4229],
      mouthW: 0.1133,
      chin: 0.5078,
    },
    lidRgb: [222, 184, 160],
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
      mouth: [0.5, 0.4111],
      mouthW: 0.1035,
      chin: 0.4951,
    },
    lidRgb: [204, 160, 134],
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

  const speed = Math.max(0.75, Math.min(1.25, rate || 0.96));
  const charScale = 1 / speed;
  const frames = [];
  let cursorMs = 0;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i].toLowerCase();
    let durationMs = 62 * charScale;
    let open = 0.34;
    let round = 0.25;

    if (ch === 'a') {
      durationMs = 95 * charScale;
      open = 0.96;
      round = 0.14;
    } else if (ch === 'o' || ch === 'u') {
      durationMs = 92 * charScale;
      open = 0.78;
      round = 0.88;
    } else if (ch === 'e' || ch === 'i') {
      durationMs = 82 * charScale;
      open = 0.64;
      round = 0.08;
    } else if (ch === 'b' || ch === 'p' || ch === 'm') {
      durationMs = 54 * charScale;
      open = 0.05;
      round = 0.2;
    } else if (ch === ' ') {
      durationMs = 50 * charScale;
      open = 0.12;
      round = 0.2;
    } else if (ch === ',' || ch === ';' || ch === ':') {
      durationMs = 175 * charScale;
      open = 0.0;
      round = 0.2;
    } else if (ch === '.' || ch === '?' || ch === '!') {
      durationMs = 310 * charScale;
      open = 0.0;
      round = 0.2;
    } else if (/[a-z0-9]/.test(ch)) {
      durationMs = 58 * charScale;
      open = 0.42;
      round = 0.3;
    } else {
      continue;
    }

    frames.push({ startMs: cursorMs, endMs: cursorMs + durationMs, open, round });
    cursorMs += durationMs;
  }

  return { frames, totalMs: cursorMs };
}

function sampleVisemeAt(timeline, elapsedMs) {
  const { frames, totalMs } = timeline;
  if (!frames.length || totalMs <= 0) {
    const t = elapsedMs / 1000;
    const syllable = Math.max(0, Math.sin(t * 9.3) * 0.6 + Math.sin(t * 13.7 + 1.3) * 0.4);
    return {
      open: Math.min(1, syllable * 0.8),
      round: 0.5 + 0.5 * Math.sin(t * 2.3),
    };
  }

  const pos = elapsedMs % Math.max(1, totalMs + 220);
  if (pos >= totalMs) {
    return { open: 0, round: 0.2 };
  }

  let lo = 0;
  let hi = frames.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const f = frames[mid];
    if (pos < f.startMs) {
      hi = mid - 1;
    } else if (pos > f.endMs) {
      lo = mid + 1;
    } else {
      return { open: f.open, round: f.round };
    }
  }
  return { open: 0.14, round: 0.2 };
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
  const cropY = Math.max(0, Math.min(H - cropH, cy * H - cropH / 2));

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
  speakingRate,
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    isSpeaking,
    isThinking,
    isListening,
    audioCurrentTime,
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
  if (audioCurrentTime !== stateRef.current.lastAudioTimeSeen) {
    stateRef.current.lastAudioTimeSeen = audioCurrentTime;
    stateRef.current.lastAudioTimeAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }
  stateRef.current.audioCurrentTime = audioCurrentTime;

  useEffect(() => {
    stateRef.current.timeline = buildVisemeTimeline(dialogue, speakingRate);
  }, [dialogue, speakingRate]);

  useEffect(() => {
    if (isSpeaking) {
      stateRef.current.speakingStartedAt = performance.now();
    }
  }, [isSpeaking, dialogue, audioUrl]);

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

    const img = new window.Image();
    if (/^https?:\/\//i.test(imageUri) && !imageUri.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';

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
        const elapsedMs = Math.max(0, now - (s.speakingStartedAt || now));
        const clockDrift = s.audioCurrentTime > 0 && s.lastAudioTimeAt > 0
          ? Math.min(0.25, Math.max(0, (now - s.lastAudioTimeAt) / 1000))
          : 0;
        const posSec = s.audioCurrentTime > 0 ? s.audioCurrentTime + clockDrift : elapsedMs / 1000;
        const env = s.audioBuffer ? sampleAudioEnvelope(s.audioBuffer, posSec) : null;
        if (env) {
          targetOpen = env.open;
          targetRound = env.round;
        } else {
          const viseme = sampleVisemeAt(s.timeline, elapsedMs);
          targetOpen = viseme.open;
          targetRound = viseme.round;
        }
      }

      const speed = targetOpen > open ? 0.65 : 0.36;
      open += (targetOpen - open) * Math.min(1, speed * (dt / FRAME_MS));
      round += (targetRound - round) * 0.25;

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
      const breathe = Math.sin(t * 1.6) * 0.004;
      let tilt = Math.sin(t * 0.45) * 0.5;
      let dx = Math.sin(t * 0.3) * 0.0025;
      let dy = breathe;
      let zoom = 1;

      if (s.isSpeaking) {
        tilt += Math.sin(t * 1.9) * 1.2 + open * 0.65;
        dy += open * 0.0045;
      } else if (s.isListening) {
        zoom = 1.02;
        dy += Math.max(0, Math.sin(t * 3.1)) ** 3 * 0.01;
      } else if (s.isThinking) {
        tilt += 3.5;
        dx += 0.005;
      }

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
        const mouthX = px(rig.mouth[0]);
        const mouthY = py(rig.mouth[1]);
        const jawLength = (rig.chin - rig.mouth[1]) * H * scale;
        const drop = open * jawLength * 0.28;
        const halfWidth = (rig.mouthW * W * scale) / 2;
        const lipsHalf = halfWidth * (0.84 - round * 0.22);

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(mouthX, mouthY + drop * 0.45, lipsHalf, drop * 0.68 + 0.5, 0, 0, Math.PI * 2);
        ctx.clip();
        const inside = ctx.createLinearGradient(0, mouthY - 2, 0, mouthY + drop);
        inside.addColorStop(0, '#2a1012');
        inside.addColorStop(1, '#4a1c20');
        ctx.fillStyle = inside;
        ctx.fillRect(mouthX - lipsHalf, mouthY - drop, lipsHalf * 2, drop * 3);
        if (open > 0.25) {
          ctx.fillStyle = 'rgba(236, 230, 222, 0.88)';
          ctx.fillRect(mouthX - lipsHalf * 0.62, mouthY - 1, lipsHalf * 1.24, Math.max(1.5, drop * 0.25));
        }
        ctx.restore();

        if (!jawLayer) jawLayer = document.createElement('canvas');
        const regionW = halfWidth * 2 * 2.1;
        const regionH = jawLength * 1.35;
        jawLayer.width = Math.max(1, Math.round(regionW));
        jawLayer.height = Math.max(1, Math.round(regionH));
        const lctx = jawLayer.getContext('2d');
        lctx.clearRect(0, 0, jawLayer.width, jawLayer.height);
        const srcX = crop.x + (mouthX - regionW / 2) / scale;
        const srcY = rig.mouth[1] * H;
        lctx.drawImage(img, srcX, srcY, regionW / scale, regionH / scale, 0, 0, jawLayer.width, jawLayer.height);

        lctx.globalCompositeOperation = 'destination-in';
        const sides = lctx.createLinearGradient(0, 0, jawLayer.width, 0);
        sides.addColorStop(0, 'rgba(0,0,0,0)');
        sides.addColorStop(0.28, 'rgba(0,0,0,1)');
        sides.addColorStop(0.72, 'rgba(0,0,0,1)');
        sides.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = sides;
        lctx.fillRect(0, 0, jawLayer.width, jawLayer.height);
        const bottom = lctx.createLinearGradient(0, 0, 0, jawLayer.height);
        bottom.addColorStop(0, 'rgba(0,0,0,1)');
        bottom.addColorStop(0.7, 'rgba(0,0,0,1)');
        bottom.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = bottom;
        lctx.fillRect(0, 0, jawLayer.width, jawLayer.height);
        lctx.globalCompositeOperation = 'source-over';

        ctx.drawImage(jawLayer, mouthX - regionW / 2, mouthY + drop);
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
      <Image source={config.source} style={styles.fill} resizeMode="cover" />
      {React.createElement('canvas', {
        ref: canvasRef,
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
 * Native renderer (Android/iOS): membelah rahang bawah sebagai layer gambar terpisah yang
 * bergeser turun sesuai bukaan kata + rongga mulut/gigi SVG + kedipan mata + gerak kepala.
 */
function NativeTalkingAvatar({ config, isSpeaking, isThinking, isListening, dialogue, speakingRate }) {
  const [tileSize, setTileSize] = useState({ width: 0, height: 0 });
  const [mouthState, setMouthState] = useState({ open: 0, round: 0.25, blink: 0 });
  const lastRenderedRef = useRef({ open: 0, blink: 0 });
  const headTilt = useRef(new Animated.Value(0)).current;
  const headZoom = useRef(new Animated.Value(1.03)).current;

  const assetMeta = useMemo(() => Asset.fromModule(config.source), [config.source]);
  const timeline = useMemo(() => buildVisemeTimeline(dialogue, speakingRate), [dialogue, speakingRate]);

  useEffect(() => {
    Animated.timing(headZoom, {
      toValue: isListening ? 1.06 : 1.03,
      duration: 320,
      useNativeDriver: true,
    }).start();

    if (isSpeaking) {
      const sway = Animated.loop(
        Animated.sequence([
          Animated.timing(headTilt, { toValue: 1, duration: 650, useNativeDriver: true }),
          Animated.timing(headTilt, { toValue: -1, duration: 850, useNativeDriver: true }),
          Animated.timing(headTilt, { toValue: 0, duration: 650, useNativeDriver: true }),
        ])
      );
      sway.start();
      return () => sway.stop();
    }

    if (isThinking) {
      Animated.timing(headTilt, { toValue: 2.2, duration: 350, useNativeDriver: true }).start();
      return undefined;
    }

    Animated.timing(headTilt, { toValue: 0, duration: 350, useNativeDriver: true }).start();
    return undefined;
  }, [isSpeaking, isThinking, isListening]);

  useEffect(() => {
    let rafId = 0;
    let lastFrame = 0;
    const speakingStart = Date.now();
    let currentOpen = 0;
    let currentRound = 0.25;
    let blink = 0;
    let blinkStartedAt = 0;
    let nextBlinkAt = Date.now() + 1400;

    const tick = () => {
      const now = Date.now();
      rafId = requestAnimationFrame(tick);
      if (now - lastFrame < NATIVE_FRAME_MS) return;
      const dt = Math.min(100, now - (lastFrame || now));
      lastFrame = now;

      let targetOpen = 0;
      let targetRound = currentRound;
      if (isSpeaking) {
        const viseme = sampleVisemeAt(timeline, now - speakingStart);
        targetOpen = viseme.open;
        targetRound = viseme.round;
      }

      const speed = targetOpen > currentOpen ? 0.65 : 0.36;
      currentOpen += (targetOpen - currentOpen) * Math.min(1, speed * (dt / NATIVE_FRAME_MS));
      currentRound += (targetRound - currentRound) * 0.25;

      if (!blinkStartedAt && now >= nextBlinkAt) {
        blinkStartedAt = now;
      }
      if (blinkStartedAt) {
        const bt = (now - blinkStartedAt) / 160;
        blink = bt < 0.5 ? bt * 2 : Math.max(0, 2 - bt * 2);
        if (bt >= 1) {
          blink = 0;
          blinkStartedAt = 0;
          nextBlinkAt = now + (isSpeaking ? 2600 : 3400) * (0.6 + Math.random() * 0.7);
        }
      }

      if (currentOpen > 0.015 || blink > 0.04 || lastRenderedRef.current.open > 0 || lastRenderedRef.current.blink > 0) {
        const nextOpen = currentOpen > 0.015 ? currentOpen : 0;
        const nextBlink = blink > 0.04 ? blink : 0;
        lastRenderedRef.current = { open: nextOpen, blink: nextBlink };
        setMouthState({ open: nextOpen, round: currentRound, blink: nextBlink });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isSpeaking, timeline]);

  const W = assetMeta?.width || 768;
  const H = assetMeta?.height || 768;
  const rig = config.rig;

  const layout = useMemo(() => {
    if (!tileSize.width || !tileSize.height) return null;
    const crop = computeCropRect(W, H, tileSize.width, tileSize.height, rig);
    const px = (fx) => (fx * W - crop.x) * crop.scale;
    const py = (fy) => (fy * H - crop.y) * crop.scale;
    const imgLeft = -crop.x * crop.scale;
    const imgTop = -crop.y * crop.scale;
    const imgW = W * crop.scale;
    const imgH = H * crop.scale;
    const mouthX = px(rig.mouth[0]);
    const mouthY = py(rig.mouth[1]);
    const jawLength = (rig.chin - rig.mouth[1]) * H * crop.scale;
    const halfWidth = (rig.mouthW * W * crop.scale) / 2;
    const jawWidth = halfWidth * 2 * 1.65;
    const jawHeight = jawLength * 1.15;
    const jawLeft = mouthX - jawWidth / 2;

    return {
      crop,
      px,
      py,
      imgLeft,
      imgTop,
      imgW,
      imgH,
      mouthX,
      mouthY,
      jawLength,
      halfWidth,
      jawWidth,
      jawHeight,
      jawLeft,
    };
  }, [tileSize, W, H, rig]);

  const rotateDeg = headTilt.interpolate({
    inputRange: [-1, 0, 2.2],
    outputRange: ['-1.6deg', '0deg', '3deg'],
  });

  const [r, g, b] = config.lidRgb;
  const drop = layout ? mouthState.open * layout.jawLength * 0.34 : 0;
  const lipsHalf = layout ? layout.halfWidth * (0.86 - mouthState.round * 0.22) : 0;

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
            style={{
              position: 'absolute',
              left: layout.imgLeft,
              top: layout.imgTop,
              width: layout.imgW,
              height: layout.imgH,
            }}
            resizeMode="stretch"
          />

          {/* Rongga mulut, gigi atas, dan kelopak mata berkedip */}
          <Svg width={tileSize.width} height={tileSize.height} style={StyleSheet.absoluteFillObject}>
            <Defs>
              <SvgLinearGradient id="voicMouthInside" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#1D080A" />
                <Stop offset="1" stopColor="#4F1A20" />
              </SvgLinearGradient>
            </Defs>

            {mouthState.open >= 0.02 && (
              <>
                <Ellipse
                  cx={layout.mouthX}
                  cy={layout.mouthY + drop * 0.55}
                  rx={lipsHalf}
                  ry={drop * 0.72 + 1}
                  fill="url(#voicMouthInside)"
                />
                {mouthState.open > 0.22 && (
                  <Rect
                    x={layout.mouthX - lipsHalf * 0.62}
                    y={layout.mouthY - 0.5}
                    width={lipsHalf * 1.24}
                    height={Math.max(2, drop * 0.3)}
                    rx={1.5}
                    fill="rgba(244, 239, 231, 0.9)"
                  />
                )}
              </>
            )}

            {mouthState.blink >= 0.05 &&
              rig.eyes.map(([fx, fy], idx) => {
                const x = layout.px(fx);
                const y = layout.py(fy);
                const rx = rig.eyeW * W * layout.crop.scale * 0.52;
                const ry = rig.eyeH * H * layout.crop.scale * 0.62;
                const h = ry * 2 * mouthState.blink;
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

          {/* Layer rahang bawah & dagu: ikut turun membuka mulut saat berbicara */}
          {drop >= 0.6 && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: layout.jawLeft,
                top: layout.mouthY + drop,
                width: layout.jawWidth,
                height: layout.jawHeight,
                overflow: 'hidden',
                borderTopLeftRadius: layout.jawWidth * 0.14,
                borderTopRightRadius: layout.jawWidth * 0.14,
                borderBottomLeftRadius: layout.jawWidth * 0.48,
                borderBottomRightRadius: layout.jawWidth * 0.48,
              }}
            >
              <Image
                source={config.source}
                style={{
                  position: 'absolute',
                  left: layout.imgLeft - layout.jawLeft,
                  top: layout.imgTop - layout.mouthY,
                  width: layout.imgW,
                  height: layout.imgH,
                }}
                resizeMode="stretch"
              />
            </View>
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
  speakingRate = 0.96,
}) {
  const config = EXAMINER_CONFIG[roleType] || EXAMINER_CONFIG.dosen_penguji;

  if (Platform.OS === 'web') {
    return (
      <WebTalkingAvatar
        config={config}
        isSpeaking={isSpeaking}
        isThinking={isThinking}
        isListening={isListening}
        dialogue={dialogue}
        audioUrl={audioUrl}
        audioCurrentTime={audioCurrentTime}
        speakingRate={speakingRate}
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
      speakingRate={speakingRate}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
});
