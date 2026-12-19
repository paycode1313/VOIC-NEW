import React from 'react';
import { loadFont } from '@remotion/fonts';
import { AbsoluteFill, Easing, Img, interpolate, random, spring, staticFile, useCurrentFrame } from 'remotion';
import { BODY } from '../theme';

// The banner's cut of Bricolage (weight axis only); the teaser's optical-size cut gets too condensed at 100 px.
loadFont({ family: 'Bricolage Booth', url: staticFile('booth/bricolage-grotesque-latin-wght-normal.woff2'), weight: '200 800' });
export const DISPLAY = '"Bricolage Booth", Figtree, system-ui, sans-serif';

// Booth loop video: same look as the booth banners (assets/banners/voic-booth), dark navy with a violet → sky gradient.
export const FPS = 30;
export const LOOP = 1020; // 34 s; every ambient motion repeats a whole number of times in it, so the loop has no seam
export const XF = 15; // crossfade between scenes

export const B = {
    ink: '#05051a',
    text: '#ffffff',
    muted: '#c9cdf2',
    eyebrow: '#a5b4fc',
    violet: '#a78bfa',
    indigo: '#818cf8',
    sky: '#38bdf8',
    green: '#22c55e',
    red: '#ef4444',
};

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const GRAD = 'linear-gradient(90deg, #c4b5fd 0%, #a78bfa 25%, #818cf8 55%, #38bdf8 100%)';
export const gradText: React.CSSProperties = { background: GRAD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' };

export const glass: React.CSSProperties = {
    background: 'linear-gradient(160deg, rgba(255,255,255,.12), rgba(255,255,255,.03))',
    border: '2px solid rgba(255,255,255,.16)',
    boxShadow: '0 30px 90px rgba(5,5,30,.7), inset 0 1px 0 rgba(255,255,255,.2)',
    backdropFilter: 'blur(24px)',
};

export const h1: React.CSSProperties = { fontFamily: DISPLAY, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.02, margin: 0, color: '#fff' };
export const eyebrow: React.CSSProperties = { fontFamily: BODY, fontWeight: 600, fontSize: 24, letterSpacing: '.28em', textTransform: 'uppercase', color: B.eyebrow };
export const sub: React.CSSProperties = { fontFamily: BODY, fontSize: 34, lineHeight: 1.38, color: B.muted, margin: 0 };

export const PEOPLE = {
    hrd: { img: 'booth/hrd.png', role: 'HR Recruiter', mode: 'Wawancara kerja', color: B.violet },
    dosen: { img: 'booth/dosen.png', role: 'Dosen Penguji', mode: 'Sidang skripsi', color: B.indigo },
    investor: { img: 'booth/investor.png', role: 'Investor', mode: 'Pitching startup', color: B.sky },
} as const;
export type Person = keyof typeof PEOPLE;

/** A spring that starts `delay` frames into the current scene. */
export const sp = (frame: number, delay = 0, config: { damping?: number; stiffness?: number; mass?: number } = {}) =>
    spring({ frame: frame - delay, fps: FPS, config: { damping: 16, stiffness: 120, mass: 0.9, ...config } });

/** Rises in at `delay` (scene frames). */
export const Rise: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties; dist?: number }> = ({ delay = 0, children, style, dist = 50 }) => {
    const s = sp(useCurrentFrame(), delay);
    return <div style={{ ...style, opacity: Math.min(1, s * 1.3), transform: `translateY(${(1 - s) * dist}px)` }}>{children}</div>;
};

/** Fades and drifts a scene in over its first XF frames and out over its last XF frames. */
export const Fade: React.FC<{ dur: number; fadeIn?: boolean; fadeOut?: boolean; children: React.ReactNode }> = ({ dur, fadeIn = true, fadeOut = true, children }) => {
    const f = useCurrentFrame();
    const ease = Easing.bezier(0.45, 0, 0.55, 1);
    const i = fadeIn ? interpolate(f, [0, XF - 1], [0, 1], { ...clamp, easing: ease }) : 1;
    const o = fadeOut ? interpolate(f, [dur - XF, dur - 1], [1, 0], { ...clamp, easing: ease }) : 1;
    const blur = (1 - i) * 10 + (1 - o) * 10;
    return (
        <AbsoluteFill style={{ opacity: i * o, transform: `translateY(${(1 - i) * 40 - (1 - o) * 40}px) scale(${1 + (1 - i) * 0.03 - (1 - o) * 0.02})`, filter: blur > 0.01 ? `blur(${blur}px)` : undefined }}>
            {children}
        </AbsoluteFill>
    );
};

/** Dark gradient, slow orbs and a faint grid. Orbs move on whole fractions of LOOP, so frame LOOP looks like frame 0. */
export const Backdrop: React.FC = () => {
    const frame = useCurrentFrame();
    const a = (2 * Math.PI * frame) / LOOP;
    const orb = (x: number, y: number, r: number, color: string, k: number, phase: number) => (
        <div style={{ position: 'absolute', left: x - r + Math.sin(a * k + phase) * 120, top: y - r + Math.cos(a * k + phase) * 80, width: r * 2, height: r * 2, borderRadius: '50%', background: color, filter: 'blur(90px)' }} />
    );
    return (
        <AbsoluteFill style={{ background: 'linear-gradient(115deg, #0b0626 0%, #0a0a2e 45%, #071233 100%)', overflow: 'hidden' }}>
            {orb(150, 1100, 620, 'rgba(124,58,237,.45)', 1, 0)}
            {orb(1800, -80, 640, 'rgba(37,99,235,.45)', 1, 2)}
            {orb(1050, 540, 420, 'rgba(79,70,229,.28)', 2, 4)}
            {orb(1750, 1050, 320, 'rgba(56,189,248,.22)', 1, 1)}
            <AbsoluteFill style={{
                backgroundImage: 'linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)',
                backgroundSize: '64px 64px',
                backgroundPosition: `0 ${(frame / LOOP) * 64 * 3}px`, // drifts exactly 3 cells per loop
                maskImage: 'radial-gradient(1100px 700px at 60% 50%, #000 20%, transparent 75%)',
            }} />
        </AbsoluteFill>
    );
};

export const Logo: React.FC<{ height: number; style?: React.CSSProperties }> = ({ height, style }) => (
    <Img src={staticFile('booth/voic-logo-horizontal-dark.svg')} style={{ height, width: 'auto', display: 'block', ...style }} />
);

export const PhoneIcon: React.FC<{ size: number; color: string; rotate?: number }> = ({ size, color, rotate = 0 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block', transform: `rotate(${rotate}deg)` }}>
        <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" />
    </svg>
);

export const UserIcon: React.FC<{ size: number }> = ({ size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#a5b4fc" style={{ display: 'block', opacity: 0.85 }}>
        <circle cx="12" cy="8" r="4.2" /><path d="M3.5 21c.8-4.4 4.2-7 8.5-7s7.7 2.6 8.5 7z" />
    </svg>
);

/** Voice bars like the banner's. `level` 0..1: 0 rests them, 1 talks. `t` is any continuous time. */
export const Bars: React.FC<{ t: number; n?: number; h: number; w?: number; gap?: number; level?: number; seed?: string }> = ({ t, n = 11, h, w = 8, gap = 6, level = 1, seed = 'b' }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap, height: h, flex: 'none' }}>
        {Array.from({ length: n }).map((_, i) => {
            const env = Math.pow(Math.sin((Math.PI * (i + 0.5)) / n), 0.6);
            const wob = 0.5 + 0.5 * Math.sin(t / (1.6 + random(`${seed}${i}`) * 2.2) + i * 1.7);
            const v = 0.14 + 0.86 * env * level * (0.35 + 0.65 * wob);
            return <div key={i} style={{ width: w, height: `${v * 100}%`, borderRadius: 99, background: 'linear-gradient(180deg, #c4b5fd, #38bdf8)', opacity: 0.55 + 0.45 * env }} />;
        })}
    </div>
);

export const Pill: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, height: 52, padding: '0 24px', borderRadius: 999, background: 'rgba(10,10,40,.6)', border: '2px solid rgba(255,255,255,.18)', fontFamily: BODY, fontWeight: 600, fontSize: 24, color: '#fff', ...style }}>
        {children}
    </div>
);

export const Chip: React.FC<{ children: React.ReactNode; dot?: string }> = ({ children, dot = B.sky }) => (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, height: 62, padding: '0 28px', borderRadius: 999, border: '2px solid rgba(165,180,252,.35)', background: 'rgba(255,255,255,.06)', fontFamily: BODY, fontWeight: 600, fontSize: 28, color: '#e0e7ff' }}>
        <i style={{ width: 12, height: 12, borderRadius: '50%', background: dot, boxShadow: `0 0 14px ${dot}` }} />
        {children}
    </div>
);

export const LiveDot: React.FC<{ t: number }> = ({ t }) => (
    <i style={{ width: 14, height: 14, borderRadius: '50%', background: B.red, boxShadow: `0 0 16px ${B.red}`, opacity: 0.55 + 0.45 * Math.cos((2 * Math.PI * t) / 30) }} />
);

export const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The big video-call window with the AI on screen (dark fade top and bottom for the pills and the caption). */
export const CallWindow: React.FC<{ person: Person; style: React.CSSProperties; t: number; seconds: number; children?: React.ReactNode; talk?: number }> = ({ person, style, t, seconds, children, talk = 0 }) => {
    const p = PEOPLE[person];
    // speaking: a tiny bob, so the still portrait feels alive
    const bob = Math.sin(t / 3.1) * 2.5 * talk;
    return (
        <div style={{
            position: 'absolute', borderRadius: 48, overflow: 'hidden',
            border: '3px solid rgba(196,181,253,.35)',
            boxShadow: '0 0 0 12px rgba(139,92,246,.08), 0 40px 120px rgba(30,20,90,.9), 0 0 140px rgba(99,102,241,.35)',
            ...style,
        }}>
            <Img src={staticFile(p.img)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%', transform: `scale(${1.04 + Math.sin(t / 47) * 0.012}) translateY(${bob}px)` }} />
            <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(8,8,32,.55) 0%, transparent 22%, transparent 45%, rgba(8,8,32,.94) 100%)' }} />
            <div style={{ position: 'absolute', left: 32, right: 32, top: 30, display: 'flex', justifyContent: 'space-between' }}>
                <Pill><LiveDot t={t} />Live · {clock(seconds)}</Pill>
                <Pill>{p.mode}</Pill>
            </div>
            {children}
        </div>
    );
};

/** "Kamu" self-view tile. `talk` lights it up while the caller speaks. */
export const SelfTile: React.FC<{ style: React.CSSProperties; t: number; talk?: number }> = ({ style, t, talk = 0 }) => (
    <div style={{
        position: 'absolute', width: 190, height: 240, borderRadius: 32, overflow: 'hidden',
        background: 'linear-gradient(160deg, #312e81, #1e1b4b)',
        border: `3px solid rgba(255,255,255,${0.3 + 0.5 * talk})`,
        boxShadow: `0 24px 70px rgba(0,0,0,.6), 0 0 ${50 * talk}px rgba(56,189,248,${0.7 * talk})`,
        display: 'grid', placeItems: 'center', ...style,
    }}>
        <UserIcon size={120} />
        <div style={{ position: 'absolute', left: 18, right: 18, bottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: '#fff' }}>Kamu</span>
            <Bars t={t} n={5} h={24} w={5} gap={4} level={talk} seed="self" />
        </div>
    </div>
);

/** Small tilted portrait card. */
export const MiniCard: React.FC<{ person: Person; style: React.CSSProperties; label?: boolean }> = ({ person, style, label = true }) => (
    <div style={{ position: 'absolute', width: 210, height: 260, borderRadius: 32, overflow: 'hidden', border: '3px solid rgba(255,255,255,.18)', boxShadow: '0 24px 70px rgba(0,0,0,.6)', ...style }}>
        <Img src={staticFile(PEOPLE[person].img)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 25%' }} />
        {label && (
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '40px 18px 14px', background: 'linear-gradient(transparent, rgba(8,8,32,.92))', fontFamily: BODY, fontWeight: 600, fontSize: 22, color: '#fff' }}>
                {PEOPLE[person].role}
            </div>
        )}
    </div>
);

/** The gradient call-to-action pill from the banner. `pulse` 0..1 drives a ring around the phone dot. */
export const Cta: React.FC<{ children: React.ReactNode; scale?: number; pulse?: number }> = ({ children, scale = 1, pulse = 0 }) => (
    <div style={{
        display: 'inline-flex', alignItems: 'center', gap: 24 * scale, height: 100 * scale, padding: `0 ${48 * scale}px 0 ${24 * scale}px`, borderRadius: 999,
        background: 'linear-gradient(90deg, #7c3aed, #4f46e5 50%, #2563eb)',
        boxShadow: '0 20px 60px rgba(99,102,241,.55), inset 0 2px 0 rgba(255,255,255,.25)',
        fontFamily: BODY, fontWeight: 800, fontSize: 40 * scale, letterSpacing: '-.01em', color: '#fff', whiteSpace: 'nowrap',
    }}>
        <span style={{ position: 'relative', width: 66 * scale, height: 66 * scale, flex: 'none' }}>
            <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `${3 * scale}px solid rgba(255,255,255,${0.7 * (1 - pulse)})`, transform: `scale(${1 + pulse * 0.7})` }} />
            <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center' }}>
                <PhoneIcon size={34 * scale} color="#4f46e5" />
            </span>
        </span>
        {children}
    </div>
);

/** Text that types out from `start` over `frames`. */
export const typed = (text: string, frame: number, start: number, frames: number) =>
    text.slice(0, Math.round(text.length * interpolate(frame, [start, start + frames], [0, 1], clamp)));
