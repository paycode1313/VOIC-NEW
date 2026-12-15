import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import TalkingExaminerAvatar from './TalkingExaminerAvatar';

const AI_TILE_TOKENS = {
  ring: 'rgba(59, 130, 246, 0.28)',
  ringActive: 'rgba(59, 130, 246, 0.85)',
  glow: 'rgba(59, 130, 246, 0.25)',
  radiusTile: 24,
  speakDurationMs: 1600,
  idleDurationMs: 5000,
  fadeDurationMs: 300,
  pillBg: 'rgba(0, 0, 0, 0.56)',
  pillBorder: 'rgba(255, 255, 255, 0.14)',
  captionBg: 'rgba(0, 0, 0, 0.6)',
  captionBorder: 'rgba(255, 255, 255, 0.12)',
  ghostBg: 'rgba(0, 0, 0, 0.48)',
  ghostHoverBg: 'rgba(255, 255, 255, 0.14)',
  ghostBorder: 'rgba(255, 255, 255, 0.18)',
  accentBlue: '#60A5FA',
  mutedIcon: '#94A3B8',
};

const BAR_PSEUDO_DURATIONS_MS = [360, 520, 640, 430];

const buildAiTileWebCss = () => `
  #voic-ai-tile {
    --ai-ring: ${AI_TILE_TOKENS.ring};
    --ai-ring-active: ${AI_TILE_TOKENS.ringActive};
    --ai-glow: ${AI_TILE_TOKENS.glow};
    --radius-tile: ${AI_TILE_TOKENS.radiusTile}px;
    --speak-duration: ${AI_TILE_TOKENS.speakDurationMs}ms;
    --idle-duration: ${AI_TILE_TOKENS.idleDurationMs}ms;
    --fade-duration: ${AI_TILE_TOKENS.fadeDurationMs}ms;
    --ai-amp: 0;
    --ai-bar-1: 0.28;
    --ai-bar-2: 0.28;
    --ai-bar-3: 0.28;
    --ai-bar-4: 0.28;
    border-radius: var(--radius-tile);
    border-color: var(--ai-ring);
    background: radial-gradient(circle at 50% 35%, rgba(30, 58, 138, 0.36) 0%, rgba(15, 23, 42, 0.94) 62%, #060A14 100%);
    transition: border-color var(--fade-duration) ease, box-shadow var(--fade-duration) ease;
  }

  #voic-ai-tile.is-speaking {
    border-color: var(--ai-ring-active);
    box-shadow: 0 0 0 0 var(--ai-glow), 0 0 calc(14px + var(--ai-amp) * 18px) rgba(59, 130, 246, calc(0.18 + var(--ai-amp) * 0.24));
    animation: voicAiRingPulse var(--speak-duration) ease-in-out infinite;
  }

  @keyframes voicAiRingPulse {
    0%, 100% {
      box-shadow: 0 0 0 0 var(--ai-glow), 0 0 calc(12px + var(--ai-amp) * 16px) rgba(59, 130, 246, calc(0.16 + var(--ai-amp) * 0.22));
    }
    50% {
      box-shadow: 0 0 0 6px var(--ai-glow), 0 0 calc(20px + var(--ai-amp) * 20px) rgba(59, 130, 246, calc(0.28 + var(--ai-amp) * 0.24));
    }
  }

  #voic-ai-tile [data-voic-ai-vignette="true"] {
    background: radial-gradient(ellipse at center, transparent 54%, rgba(2, 6, 23, 0.68) 100%);
  }

  #voic-ai-tile [data-voic-ai-avatar-stage="true"] {
    transform-origin: center 35%;
    transition: transform var(--fade-duration) ease;
    animation: voicAiIdleBreathe var(--idle-duration) ease-in-out infinite alternate;
    will-change: transform;
  }

  #voic-ai-tile.is-speaking [data-voic-ai-avatar-stage="true"] {
    animation: none;
    transform: translate3d(0, calc(var(--ai-amp) * -1.5px), 0) scale(calc(1 + var(--ai-amp) * 0.03));
  }

  #voic-ai-tile [data-voic-ai-avatar-stage="true"] img,
  #voic-ai-tile [data-voic-ai-avatar-stage="true"] canvas {
    object-fit: cover;
    object-position: center 15%;
  }

  #voic-ai-tile [data-voic-ai-wide-frame="true"] {
    -webkit-mask-image: linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%);
    mask-image: linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%);
  }

  @keyframes voicAiIdleBreathe {
    0% {
      transform: translate3d(0, 0, 0) scale(1) rotate(-0.35deg);
    }
    50% {
      transform: translate3d(0, -1px, 0) scale(1.008) rotate(0.45deg);
    }
    100% {
      transform: translate3d(0, -2px, 0) scale(1.015) rotate(-0.2deg);
    }
  }

  #voic-ai-tile [data-voic-ai-pill="true"] {
    background-color: ${AI_TILE_TOKENS.pillBg};
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
  }

  #voic-ai-tile [data-voic-ai-status-text="true"] {
    white-space: nowrap;
  }

  #voic-ai-tile [data-voic-ai-eq-bar] {
    transform-origin: bottom center;
    transition: transform var(--fade-duration) ease;
  }

  #voic-ai-tile.is-speaking[data-voic-audio-mode="analyser"] [data-voic-ai-eq-bar="1"] {
    transform: scaleY(var(--ai-bar-1));
    transition: transform 75ms linear;
  }
  #voic-ai-tile.is-speaking[data-voic-audio-mode="analyser"] [data-voic-ai-eq-bar="2"] {
    transform: scaleY(var(--ai-bar-2));
    transition: transform 75ms linear;
  }
  #voic-ai-tile.is-speaking[data-voic-audio-mode="analyser"] [data-voic-ai-eq-bar="3"] {
    transform: scaleY(var(--ai-bar-3));
    transition: transform 75ms linear;
  }
  #voic-ai-tile.is-speaking[data-voic-audio-mode="analyser"] [data-voic-ai-eq-bar="4"] {
    transform: scaleY(var(--ai-bar-4));
    transition: transform 75ms linear;
  }

  #voic-ai-tile.is-speaking[data-voic-audio-mode="synth"] [data-voic-ai-eq-bar="1"] {
    animation: voicAiBar1 ${BAR_PSEUDO_DURATIONS_MS[0]}ms ease-in-out infinite alternate;
  }
  #voic-ai-tile.is-speaking[data-voic-audio-mode="synth"] [data-voic-ai-eq-bar="2"] {
    animation: voicAiBar2 ${BAR_PSEUDO_DURATIONS_MS[1]}ms ease-in-out infinite alternate;
  }
  #voic-ai-tile.is-speaking[data-voic-audio-mode="synth"] [data-voic-ai-eq-bar="3"] {
    animation: voicAiBar3 ${BAR_PSEUDO_DURATIONS_MS[2]}ms ease-in-out infinite alternate;
  }
  #voic-ai-tile.is-speaking[data-voic-audio-mode="synth"] [data-voic-ai-eq-bar="4"] {
    animation: voicAiBar4 ${BAR_PSEUDO_DURATIONS_MS[3]}ms ease-in-out infinite alternate;
  }

  @keyframes voicAiBar1 {
    0% { transform: scaleY(0.28); }
    45% { transform: scaleY(0.92); }
    100% { transform: scaleY(0.45); }
  }
  @keyframes voicAiBar2 {
    0% { transform: scaleY(0.85); }
    50% { transform: scaleY(0.32); }
    100% { transform: scaleY(1); }
  }
  @keyframes voicAiBar3 {
    0% { transform: scaleY(0.4); }
    55% { transform: scaleY(0.96); }
    100% { transform: scaleY(0.3); }
  }
  @keyframes voicAiBar4 {
    0% { transform: scaleY(0.7); }
    40% { transform: scaleY(0.25); }
    100% { transform: scaleY(0.88); }
  }

  #voic-ai-tile [data-voic-ai-dot="1"] { animation: voicAiDotBlink 1.1s ease-in-out infinite 0ms; }
  #voic-ai-tile [data-voic-ai-dot="2"] { animation: voicAiDotBlink 1.1s ease-in-out infinite 180ms; }
  #voic-ai-tile [data-voic-ai-dot="3"] { animation: voicAiDotBlink 1.1s ease-in-out infinite 360ms; }

  @keyframes voicAiDotBlink {
    0%, 80%, 100% { opacity: 0.3; transform: scale(0.85); }
    40% { opacity: 1; transform: scale(1.15); }
  }

  #voic-ai-tile [data-voic-ai-replay="true"] {
    background-color: ${AI_TILE_TOKENS.ghostBg};
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    cursor: pointer;
    transition: background-color 160ms ease, border-color 160ms ease, opacity 160ms ease;
  }

  #voic-ai-tile [data-voic-ai-replay="true"]:not([aria-disabled="true"]):hover {
    background-color: ${AI_TILE_TOKENS.ghostHoverBg};
    border-color: rgba(255, 255, 255, 0.28);
  }

  #voic-ai-tile [data-voic-ai-replay="true"]:focus-visible {
    outline: 2px solid #93C5FD;
    outline-offset: 2px;
  }

  #voic-ai-tile [data-voic-ai-replay="true"][aria-disabled="true"] {
    opacity: 0.45;
    cursor: not-allowed;
  }

  #voic-ai-tile [data-voic-ai-caption="true"] {
    background-color: ${AI_TILE_TOKENS.captionBg};
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    animation: voicAiCaptionEnter 220ms ease-out both;
  }

  #voic-ai-tile [data-voic-ai-caption-text="true"] {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  @keyframes voicAiCaptionEnter {
    from {
      opacity: 0;
      transform: translate3d(0, 4px, 0);
    }
    to {
      opacity: 1;
      transform: translate3d(0, 0, 0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    #voic-ai-tile,
    #voic-ai-tile *,
    #voic-ai-tile *::before,
    #voic-ai-tile *::after {
      animation: none !important;
      transition-duration: 0.01ms !important;
    }

    #voic-ai-tile.is-speaking {
      border-color: var(--ai-ring-active);
      box-shadow: 0 0 0 3px var(--ai-glow);
    }

    #voic-ai-tile [data-voic-ai-avatar-stage="true"],
    #voic-ai-tile.is-speaking [data-voic-ai-avatar-stage="true"] {
      transform: none !important;
    }
  }
`;

function resolveShortRoleLabel(roleType, roleName) {
  if (roleType === 'investor') return 'Investor';
  if (roleType === 'hrd') return 'HR Recruiter';
  if (roleType === 'dosen_penguji') return 'Dosen Penguji';
  const cleaned = String(roleName || 'Investor')
    .replace(/^Ngobrol dengan\s+/i, '')
    .trim();
  return cleaned || 'Investor';
}

function StatusEqualizer({ isSpeaking, audioMode, reduceMotion, nativeBars }) {
  return (
    <View style={styles.equalizerWrap} aria-hidden="true">
      {[0, 1, 2, 3].map((idx) => (
        <Animated.View
          key={idx}
          dataSet={{ voicAiEqBar: String(idx + 1) }}
          style={[
            styles.equalizerBar,
            Platform.OS !== 'web' && !reduceMotion && isSpeaking
              ? { transform: [{ scaleY: nativeBars[idx] }] }
              : {
                  transform: [
                    {
                      scaleY:
                        reduceMotion && isSpeaking
                          ? [0.55, 0.9, 0.7, 0.5][idx]
                          : audioMode === 'none'
                            ? 0.35
                            : 0.3,
                    },
                  ],
                },
          ]}
        />
      ))}
    </View>
  );
}

function ThinkingDots({ reduceMotion }) {
  const dots = useRef([
    new Animated.Value(0.4),
    new Animated.Value(0.4),
    new Animated.Value(0.4),
  ]).current;

  useEffect(() => {
    if (Platform.OS === 'web' || reduceMotion) {
      dots.forEach((v) => v.setValue(0.75));
      return undefined;
    }

    const anims = dots.map((val, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(idx * 180),
          Animated.timing(val, { toValue: 1, duration: 360, useNativeDriver: true }),
          Animated.timing(val, { toValue: 0.3, duration: 360, useNativeDriver: true }),
        ])
      )
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [reduceMotion]);

  return (
    <View style={styles.thinkingDotsRow} aria-hidden="true">
      {dots.map((val, idx) => (
        <Animated.View
          key={idx}
          dataSet={{ voicAiDot: String(idx + 1) }}
          style={[
            styles.thinkingDot,
            Platform.OS !== 'web' ? { opacity: val } : null,
          ]}
        />
      ))}
    </View>
  );
}

export default function AiExaminerTile({
  roleType = 'dosen_penguji',
  roleName = '',
  isSpeaking = false,
  isThinking = false,
  isListening = false,
  dialogue = '',
  audioUrl = null,
  audioPlayer = null,
  audioPlaying = false,
  audioCurrentTime = 0,
  audioDuration = 0,
  speechSync = null,
  speakingRate = 0.96,
  showCaptions = true,
  onReplay,
}) {
  const tileRef = useRef(null);
  const [tileLayout, setTileLayout] = useState({ width: 0, height: 0 });
  const [reduceMotion, setReduceMotion] = useState(false);

  // Native fallback animations when Platform.OS !== 'web'
  const idleAnim = useRef(new Animated.Value(0)).current;
  const speakIntensityAnim = useRef(new Animated.Value(0)).current;
  const captionAnim = useRef(new Animated.Value(1)).current;
  const nativeBars = useRef([
    new Animated.Value(0.32),
    new Animated.Value(0.32),
    new Animated.Value(0.32),
    new Animated.Value(0.32),
  ]).current;

  const shortName = useMemo(
    () => resolveShortRoleLabel(roleType, roleName),
    [roleType, roleName]
  );
  const avatarAlt = roleType === 'investor' ? 'Avatar investor' : `Avatar ${shortName}`;
  const replayLabel = roleType === 'investor' ? 'Ulangi suara investor' : `Ulangi suara ${shortName}`;

  // Update caption per sentence (ignoring per-character boundary updates) so it never flickers
  const activeSentence = useMemo(() => {
    if (isThinking) return 'Lagi nyiapin balasan...';
    const text = speechSync?.text || dialogue || '';
    return String(text).trim();
  }, [isThinking, speechSync?.text, dialogue]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });

    let mq;
    let onMqChange;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq.matches) setReduceMotion(true);
      onMqChange = (ev) => setReduceMotion(ev.matches);
      mq.addEventListener?.('change', onMqChange);
    }

    return () => {
      mounted = false;
      sub?.remove?.();
      mq?.removeEventListener?.('change', onMqChange);
    };
  }, []);

  // Inject web CSS variables and animations once
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return undefined;
    }
    const styleId = 'voic-ai-tile-styles';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildAiTileWebCss();
    return () => {
      const existing = document.getElementById(styleId);
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
    };
  }, []);

  // Bind .is-speaking class directly on the tile element (web)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = tileRef.current;
    if (node?.classList) {
      node.classList.toggle('is-speaking', Boolean(isSpeaking));
    }
  }, [isSpeaking]);

  // Web Audio API AnalyserNode + pseudo-random fallback via requestAnimationFrame
  const hasAnalyserSource = Platform.OS === 'web' && Boolean(audioUrl) && Boolean(audioPlaying);
  const audioMode = !isSpeaking ? 'none' : hasAnalyserSource ? 'analyser' : 'synth';

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const node = tileRef.current;
    if (!node?.style) return undefined;

    if (!isSpeaking || reduceMotion) {
      node.style.setProperty('--ai-amp', '0');
      node.style.setProperty('--ai-bar-1', '0.28');
      node.style.setProperty('--ai-bar-2', '0.28');
      node.style.setProperty('--ai-bar-3', '0.28');
      node.style.setProperty('--ai-bar-4', '0.28');
      return undefined;
    }

    let rafId = 0;
    let freqData = null;
    let analyser = null;

    if (hasAnalyserSource && audioPlayer) {
      try {
        if (typeof audioPlayer.setAudioSamplingEnabled === 'function') {
          audioPlayer.setAudioSamplingEnabled(true);
        }
        if (audioPlayer.analyser) {
          analyser = audioPlayer.analyser;
          freqData = new Uint8Array(analyser.frequencyBinCount);
        }
      } catch (e) {
        analyser = null;
      }
    }

    let smoothedAmp = 0;
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const tick = (now) => {
      rafId = window.requestAnimationFrame(tick);

      let amp = 0;
      const bars = [0.3, 0.3, 0.3, 0.3];

      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        // Sample speech-dominant frequency bins into 4 equalizer bands
        const bandRanges = [
          [2, 10],
          [10, 26],
          [26, 52],
          [52, 96],
        ];
        let total = 0;
        for (let b = 0; b < 4; b += 1) {
          const [start, end] = bandRanges[b];
          let sum = 0;
          const limit = Math.min(freqData.length, end);
          const count = Math.max(1, limit - start);
          for (let i = start; i < limit; i += 1) {
            sum += freqData[i];
          }
          const avg = sum / (count * 255);
          const scaled = Math.min(1, Math.max(0.24, avg * 2.1));
          bars[b] = scaled;
          total += avg;
        }
        amp = Math.min(1, (total / 4) * 2.3);
      } else {
        // Controlled pseudo-random envelope for browser speechSynthesis fallback
        const t = (now - startedAt) / 1000;
        const syllable =
          0.5 +
          0.32 * Math.sin(t * 7.8) +
          0.18 * Math.sin(t * 13.1 + 1.1);
        amp = Math.min(1, Math.max(0.15, syllable * 0.72));
      }

      smoothedAmp += (amp - smoothedAmp) * 0.28;
      node.style.setProperty('--ai-amp', smoothedAmp.toFixed(3));
      if (analyser) {
        node.style.setProperty('--ai-bar-1', bars[0].toFixed(2));
        node.style.setProperty('--ai-bar-2', bars[1].toFixed(2));
        node.style.setProperty('--ai-bar-3', bars[2].toFixed(2));
        node.style.setProperty('--ai-bar-4', bars[3].toFixed(2));
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (node?.style) {
        node.style.setProperty('--ai-amp', '0');
      }
    };
  }, [isSpeaking, hasAnalyserSource, audioPlayer, reduceMotion]);

  // Native breathing + speaking scale + equalizer bar animations (Android/iOS)
  useEffect(() => {
    if (Platform.OS === 'web' || reduceMotion) {
      idleAnim.setValue(0);
      return undefined;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(idleAnim, {
          toValue: 1,
          duration: AI_TILE_TOKENS.idleDurationMs,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(idleAnim, {
          toValue: 0,
          duration: AI_TILE_TOKENS.idleDurationMs,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion]);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;

    if (reduceMotion) {
      speakIntensityAnim.setValue(0);
      nativeBars.forEach((b) => b.setValue(0.32));
      return undefined;
    }

    if (isSpeaking) {
      const glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(speakIntensityAnim, { toValue: 1, duration: 800, useNativeDriver: false }),
          Animated.timing(speakIntensityAnim, { toValue: 0.25, duration: 800, useNativeDriver: false }),
        ])
      );
      glowLoop.start();

      const barLoops = nativeBars.map((bar, idx) =>
        Animated.loop(
          Animated.sequence([
            Animated.timing(bar, {
              toValue: [0.95, 1, 0.88, 0.92][idx],
              duration: BAR_PSEUDO_DURATIONS_MS[idx],
              useNativeDriver: true,
            }),
            Animated.timing(bar, {
              toValue: [0.3, 0.25, 0.36, 0.28][idx],
              duration: BAR_PSEUDO_DURATIONS_MS[(idx + 1) % 4],
              useNativeDriver: true,
            }),
          ])
        )
      );
      barLoops.forEach((l) => l.start());

      return () => {
        glowLoop.stop();
        barLoops.forEach((l) => l.stop());
      };
    }

    Animated.timing(speakIntensityAnim, {
      toValue: 0,
      duration: AI_TILE_TOKENS.fadeDurationMs,
      useNativeDriver: false,
    }).start();
    nativeBars.forEach((bar) =>
      Animated.timing(bar, {
        toValue: 0.3,
        duration: AI_TILE_TOKENS.fadeDurationMs,
        useNativeDriver: true,
      }).start()
    );
    return undefined;
  }, [isSpeaking, reduceMotion]);

  // Smooth fade + 4px rise on sentence change
  useEffect(() => {
    if (!showCaptions || !activeSentence || reduceMotion) {
      captionAnim.setValue(1);
      return;
    }
    captionAnim.setValue(0);
    Animated.timing(captionAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [activeSentence, showCaptions, reduceMotion]);

  const isWideTile =
    tileLayout.width > 0 &&
    tileLayout.height > 0 &&
    tileLayout.width / tileLayout.height > 1.32;

  const wideStageWidth = isWideTile
    ? Math.min(tileLayout.width, Math.round(tileLayout.height * 1.12))
    : undefined;

  const nativeIdleScale = idleAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] });
  const nativeIdleTranslateY = idleAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const nativeIdleRotate = idleAnim.interpolate({ inputRange: [0, 1], outputRange: ['-0.35deg', '0.45deg'] });
  const nativeBorderColor = speakIntensityAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [AI_TILE_TOKENS.ring, AI_TILE_TOKENS.ringActive],
  });

  const captionTranslateY = captionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 0],
  });

  const statusText = isSpeaking
    ? 'Berbicara'
    : isThinking
      ? 'Berpikir...'
      : 'Mendengarkan';

  const replayDisabled = isSpeaking || !dialogue;

  return (
    <Animated.View
      ref={tileRef}
      nativeID="voic-ai-tile"
      dataSet={{
        aiTile: 'true',
        speaking: isSpeaking ? 'true' : 'false',
        voicAudioMode: audioMode,
      }}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width && height) {
          setTileLayout((prev) =>
            Math.abs(prev.width - width) > 1 || Math.abs(prev.height - height) > 1
              ? { width, height }
              : prev
          );
        }
      }}
      style={[
        styles.tileContainer,
        Platform.OS !== 'web' && isSpeaking && !reduceMotion
          ? { borderColor: nativeBorderColor }
          : null,
        isSpeaking && reduceMotion ? styles.tileReducedSpeaking : null,
      ]}
    >
      {/* Subtle dark-blue radial depth behind avatar */}
      {Platform.OS !== 'web' && (
        <LinearGradient
          colors={['#12203B', '#0B1325', '#060A14']}
          start={{ x: 0.5, y: 0.15 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />
      )}

      {/* Avatar framing wrapper (prevents excessive zoom & head clipping on wide/desktop tiles) */}
      <View
        style={styles.avatarCenterWrap}
        accessibilityRole="image"
        accessibilityLabel={avatarAlt}
      >
        <Animated.View
          dataSet={{
            voicAiAvatarStage: 'true',
            voicAiWideFrame: isWideTile ? 'true' : 'false',
          }}
          style={[
            styles.avatarStage,
            wideStageWidth ? { width: wideStageWidth, alignSelf: 'center' } : styles.avatarStageFull,
            Platform.OS !== 'web' && !reduceMotion
              ? {
                  transform: [
                    { translateY: nativeIdleTranslateY },
                    { scale: nativeIdleScale },
                    { rotate: nativeIdleRotate },
                  ],
                }
              : null,
          ]}
        >
          <TalkingExaminerAvatar
            roleType={roleType}
            isSpeaking={isSpeaking}
            isThinking={isThinking}
            isListening={isListening}
            dialogue={dialogue}
            audioUrl={audioUrl}
            audioCurrentTime={audioCurrentTime}
            audioDuration={audioDuration}
            speechSync={speechSync}
            speakingRate={speakingRate}
            altText={avatarAlt}
            reducedMotion={reduceMotion}
          />
        </Animated.View>
      </View>

      {/* Thin edge vignette */}
      <View
        pointerEvents="none"
        dataSet={{ voicAiVignette: 'true' }}
        style={styles.vignetteOverlay}
      />

      {/* Bottom dark gradient (transparent -> black 70%) for caption & nameplate legibility */}
      <LinearGradient
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.24)', 'rgba(0, 0, 0, 0.7)']}
        locations={[0.38, 0.72, 1]}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />

      {/* Top Row: Status Pill (left) + Replay Ghost Button (right) */}
      <View style={styles.tileTopRow}>
        <View
          dataSet={{ voicAiPill: 'true' }}
          accessibilityLiveRegion="polite"
          aria-live="polite"
          style={styles.statusPill}
        >
          {isSpeaking ? (
            <StatusEqualizer
              isSpeaking={isSpeaking}
              audioMode={audioMode}
              reduceMotion={reduceMotion}
              nativeBars={nativeBars}
            />
          ) : isThinking ? (
            <ThinkingDots reduceMotion={reduceMotion} />
          ) : (
            <Feather name="mic" size={13} color={AI_TILE_TOKENS.mutedIcon} />
          )}
          <Text
            dataSet={{ voicAiStatusText: 'true' }}
            style={styles.statusPillText}
            numberOfLines={1}
          >
            {statusText}
          </Text>
        </View>

        <Pressable
          dataSet={{ voicAiReplay: 'true' }}
          accessibilityRole="button"
          accessibilityLabel={replayLabel}
          accessibilityState={{ disabled: replayDisabled }}
          disabled={replayDisabled}
          onPress={onReplay}
          hitSlop={4}
          style={({ hovered, pressed }) => [
            styles.replayBtn,
            hovered && !replayDisabled && styles.replayBtnHover,
            pressed && !replayDisabled && styles.replayBtnPressed,
            replayDisabled && styles.replayBtnDisabled,
          ]}
        >
          <Feather name="volume-2" size={14} color="#FFFFFF" />
          <Text style={styles.replayBtnText}>Ulangi</Text>
        </Pressable>
      </View>

      {/* Bottom Stack: Caption above Nameplate (never overlaps, no layout shift) */}
      <View style={styles.bottomStack} pointerEvents="box-none">
        {showCaptions && activeSentence ? (
          <Animated.View
            key={activeSentence}
            dataSet={{ voicAiCaption: 'true' }}
            style={[
              styles.captionPill,
              Platform.OS !== 'web' && !reduceMotion
                ? {
                    opacity: captionAnim,
                    transform: [{ translateY: captionTranslateY }],
                  }
                : null,
            ]}
          >
            <Text
              dataSet={{ voicAiCaptionText: 'true' }}
              style={styles.captionText}
              numberOfLines={2}
            >
              {activeSentence}
            </Text>
          </Animated.View>
        ) : null}

        <View dataSet={{ voicAiPill: 'true' }} style={styles.namePill}>
          <Feather
            name="mic"
            size={12}
            color={isSpeaking ? AI_TILE_TOKENS.accentBlue : AI_TILE_TOKENS.mutedIcon}
          />
          <Text style={styles.namePillText} numberOfLines={1}>
            {shortName}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tileContainer: {
    flex: 1,
    minHeight: 0,
    borderRadius: AI_TILE_TOKENS.radiusTile,
    overflow: 'hidden',
    backgroundColor: '#070B14',
    borderWidth: 1,
    borderColor: AI_TILE_TOKENS.ring,
    position: 'relative',
  },
  tileReducedSpeaking: {
    borderColor: AI_TILE_TOKENS.ringActive,
    borderWidth: 2,
  },
  avatarCenterWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarStage: {
    height: '100%',
    position: 'relative',
  },
  avatarStageFull: {
    width: '100%',
  },
  vignetteOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  tileTopRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 10,
  },
  statusPill: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: AI_TILE_TOKENS.pillBg,
    borderWidth: 1,
    borderColor: AI_TILE_TOKENS.pillBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F8FAFC',
    lineHeight: 16,
  },
  equalizerWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 12,
    gap: 2,
  },
  equalizerBar: {
    width: 2.5,
    height: 12,
    borderRadius: 2,
    backgroundColor: AI_TILE_TOKENS.accentBlue,
  },
  thinkingDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  thinkingDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FBBF24',
  },
  replayBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: AI_TILE_TOKENS.ghostBg,
    borderWidth: 1,
    borderColor: AI_TILE_TOKENS.ghostBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexShrink: 0,
  },
  replayBtnHover: {
    backgroundColor: AI_TILE_TOKENS.ghostHoverBg,
  },
  replayBtnPressed: {
    opacity: 0.85,
  },
  replayBtnDisabled: {
    opacity: 0.45,
  },
  replayBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    lineHeight: 16,
  },
  bottomStack: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    gap: 8,
    zIndex: 10,
  },
  captionPill: {
    alignSelf: 'center',
    maxWidth: '100%',
    backgroundColor: AI_TILE_TOKENS.captionBg,
    borderWidth: 1,
    borderColor: AI_TILE_TOKENS.captionBorder,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  captionText: {
    fontSize: 14,
    lineHeight: 19.6,
    fontWeight: '500',
    color: '#F8FAFC',
    textAlign: 'center',
  },
  namePill: {
    alignSelf: 'flex-start',
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: AI_TILE_TOKENS.pillBg,
    borderWidth: 1,
    borderColor: AI_TILE_TOKENS.pillBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  namePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F8FAFC',
    lineHeight: 16,
  },
});
