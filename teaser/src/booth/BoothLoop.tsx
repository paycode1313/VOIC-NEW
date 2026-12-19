import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, random, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { BODY } from '../theme';
import {
    B, Backdrop, Bars, CallWindow, Chip, clamp, Cta, DISPLAY, eyebrow, Fade, glass, gradText, h1, LOOP, Logo, MiniCard,
    PEOPLE, Person, PhoneIcon, Rise, SelfTile, sp, sub, typed, XF,
} from './parts';

/**
 * Looping video for the booth screen (1920 x 1080, 34 s), with a looping music bed and sound effects
 * (public/booth/booth-audio.wav, from scripts/make_booth_audio.py; its cues follow the frames below).
 * Hero → incoming call → the three AI callers → a live call → take-home notes → call to action → back to the hero.
 * The hero has no entrance animation and its last copy fades in over the CTA, so frame LOOP - 1 flows into frame 0.
 */
const SCENES = {
    hero: { from: 0, dur: 180 },
    incoming: { from: 165, dur: 180 },
    callers: { from: 330, dur: 210 },
    live: { from: 525, dur: 210 },
    notes: { from: 720, dur: 165 },
    cta: { from: 870, dur: LOOP - 870 },
};

export const BoothLoop: React.FC = () => (
    <AbsoluteFill style={{ background: B.ink }}>
        <Backdrop />
        <Audio src={staticFile('booth/booth-audio.wav')} />
        <Sequence {...dur(SCENES.hero)}><Fade dur={SCENES.hero.dur} fadeIn={false}><Hero /></Fade></Sequence>
        <Sequence {...dur(SCENES.incoming)}><Fade dur={SCENES.incoming.dur}><Incoming /></Fade></Sequence>
        <Sequence {...dur(SCENES.callers)}><Fade dur={SCENES.callers.dur}><Callers /></Fade></Sequence>
        <Sequence {...dur(SCENES.live)}><Fade dur={SCENES.live.dur}><Live /></Fade></Sequence>
        <Sequence {...dur(SCENES.notes)}><Fade dur={SCENES.notes.dur}><Notes /></Fade></Sequence>
        <Sequence {...dur(SCENES.cta)}><Fade dur={SCENES.cta.dur}><Closing /></Fade></Sequence>
        {/* the hero again, fading in over the CTA's fade-out; its clock runs up to -1 so frame 0 continues it */}
        <Sequence from={LOOP - XF} durationInFrames={XF}><Fade dur={XF} fadeOut={false}><Hero offset={-XF} /></Fade></Sequence>
    </AbsoluteFill>
);

const dur = (s: { from: number; dur: number }) => ({ from: s.from, durationInFrames: s.dur });

/* ── 1. Hero: the banner, alive. Only ambient motion, no entrances (it is the loop seam). ── */
const Hero: React.FC<{ offset?: number }> = ({ offset = 0 }) => {
    const t = useCurrentFrame() + offset;
    const pulse = (((t % 60) + 60) % 60) / 60;
    const float = (k: number) => Math.sin((2 * Math.PI * t) / 170 + k) * 8;
    return (
        <AbsoluteFill>
            <div style={{ position: 'absolute', left: 130, top: 130, width: 980 }}>
                <Logo height={76} />
                <div style={{ ...eyebrow, marginTop: 44 }}>Voice &amp; Optics Intelligent Coach</div>
                <h1 style={{ ...h1, fontSize: 92, margin: '22px 0 34px' }}>
                    Deg-degan mau tampil?<br /><span style={gradText}>Latihan bareng AI.</span>
                </h1>
                <p style={{ ...sub, width: 900 }}>
                    Persiapan <b style={{ color: '#fff', fontWeight: 600 }}>interview, sidang skripsi &amp; pitching</b> lewat video call santai dengan HR, Dosen, atau Investor AI.
                </p>
            </div>
            <div style={{ position: 'absolute', left: 130, bottom: 120 }}>
                <Cta pulse={pulse}>Coba nelpon sekarang, gratis!</Cta>
            </div>

            <MiniCard person="dosen" style={{ left: 1040, top: 170 + float(0), transform: 'rotate(-7deg)', opacity: 0.92 }} />
            <MiniCard person="investor" style={{ left: 1060, top: 640 + float(2), transform: 'rotate(5deg)', opacity: 0.92 }} />
            <CallWindow person="hrd" t={t} seconds={222 + t / 30} talk={1} style={{ left: 1230, top: 110, width: 580, height: 860 }}>
                <div style={{ ...glass, position: 'absolute', left: 28, right: 28, bottom: 28, padding: '24px 28px', borderRadius: 30, display: 'flex', gap: 24, alignItems: 'center' }}>
                    <Bars t={t} h={64} w={7} gap={5} seed="hero" />
                    <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 27, lineHeight: 1.3, color: '#fff' }}>
                        <b style={{ display: 'block', fontFamily: DISPLAY, fontSize: 25, color: '#c4b5fd', marginBottom: 4 }}>HR Recruiter</b>
                        “Santai aja ya. Ceritain dong project yang paling kamu banggain?”
                    </div>
                </div>
            </CallWindow>
            <SelfTile t={t} style={{ left: 1660, top: 220 + float(4) }} />
        </AbsoluteFill>
    );
};

/* ── 2. Incoming call: "this is a phone call, not an exam". ── */
const Incoming: React.FC = () => {
    const f = useCurrentFrame();
    const ACCEPT = 112;
    const accepted = f >= ACCEPT;
    // phone buzzes in short bursts while ringing
    const buzz = !accepted && f % 36 < 12 ? Math.sin(f * 2.6) * 2.2 : 0;
    const phoneIn = sp(f, 4);
    const press = interpolate(f, [ACCEPT - 6, ACCEPT, ACCEPT + 8], [1, 0.86, 1], clamp);
    const connected = sp(f, ACCEPT);
    return (
        <AbsoluteFill>
            <div style={{ position: 'absolute', left: 130, top: 250, width: 960 }}>
                <Rise delay={6}><div style={eyebrow}>Ngobrol santai</div></Rise>
                <Rise delay={12}>
                    <h1 style={{ ...h1, fontSize: 104, margin: '22px 0 34px' }}>Ini telepon,<br /><span style={gradText}>bukan ujian.</span></h1>
                </Rise>
                <Rise delay={22}>
                    <p style={{ ...sub, width: 880 }}>Lawan bicaramu nelpon dan ngobrol sesuai perannya. Campur Indonesia-Inggris, santai kayak aslinya.</p>
                </Rise>
                <Rise delay={34} style={{ display: 'flex', gap: 18, marginTop: 44 }}>
                    <Chip>Maks. 10 menit</Chip>
                    <Chip dot={B.violet}>Tanpa skor</Chip>
                    <Chip dot={B.green}>Jawab pakai suara</Chip>
                </Rise>
            </div>

            {/* phone */}
            <div style={{
                position: 'absolute', left: 1220, top: 80, width: 480, height: 920, borderRadius: 72, overflow: 'hidden',
                border: '10px solid #1b1b3a', boxShadow: '0 0 0 2px rgba(255,255,255,.12), 0 50px 140px rgba(20,10,80,.9), 0 0 140px rgba(99,102,241,.3)',
                transform: `translateY(${(1 - phoneIn) * 120}px) rotate(${buzz + (1 - phoneIn) * 6}deg)`, opacity: phoneIn,
            }}>
                <Img src={staticFile(PEOPLE.dosen.img)} style={{ position: 'absolute', inset: -40, width: 'calc(100% + 80px)', height: 'calc(100% + 80px)', objectFit: 'cover', filter: 'blur(28px) brightness(.45) saturate(1.2)' }} />
                <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(20,12,70,.55), rgba(5,5,26,.85))' }} />

                <div style={{ position: 'absolute', top: 120, left: 0, right: 0, textAlign: 'center', fontFamily: BODY, color: '#fff' }}>
                    <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '.2em', textTransform: 'uppercase', color: '#c7d2fe', opacity: 1 - connected }}>Panggilan masuk</div>
                    <div style={{ position: 'relative', width: 210, height: 210, margin: '44px auto 34px' }}>
                        {!accepted && [0, 20].map((d) => {
                            const p = ((f + d) % 40) / 40;
                            return <div key={d} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '3px solid rgba(167,139,250,.8)', transform: `scale(${1 + p * 0.6})`, opacity: 1 - p }} />;
                        })}
                        <Img src={staticFile(PEOPLE.dosen.img)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', objectPosition: '50% 20%', border: '4px solid rgba(255,255,255,.35)' }} />
                    </div>
                    <div style={{ fontFamily: DISPLAY, fontSize: 46, fontWeight: 700, letterSpacing: '-.02em' }}>Dosen Penguji</div>
                    <div style={{ fontSize: 26, color: '#c7d2fe', marginTop: 10 }}>
                        {accepted ? `Tersambung · ${'00:0' + Math.min(9, Math.floor((f - ACCEPT) / 30) + 1)}` : 'Sidang skripsi · VOIC'}
                    </div>
                </div>

                {/* answer / decline */}
                <div style={{ position: 'absolute', bottom: 110, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: accepted ? 0 : 150 }}>
                    {!accepted && (
                        <div style={{ width: 104, height: 104, borderRadius: '50%', background: B.red, display: 'grid', placeItems: 'center' }}>
                            <PhoneIcon size={50} color="#fff" rotate={135} />
                        </div>
                    )}
                    <div style={{ position: 'relative', width: 104, height: 104 }}>
                        {!accepted && <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: B.green, opacity: 0.5 * (1 - (f % 30) / 30), transform: `scale(${1 + ((f % 30) / 30) * 0.6})` }} />}
                        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: accepted ? B.red : B.green, display: 'grid', placeItems: 'center', transform: `scale(${press})` }}>
                            <PhoneIcon size={50} color="#fff" rotate={accepted ? 135 : 0} />
                        </div>
                    </div>
                </div>
                {/* finger tapping the green button (centre of the 104 px button in the 460 px screen) */}
                <div style={{
                    position: 'absolute', left: 320, bottom: 125, width: 74, height: 74, borderRadius: '50%',
                    background: 'rgba(255,255,255,.35)', border: '3px solid rgba(255,255,255,.8)',
                    opacity: interpolate(f, [ACCEPT - 30, ACCEPT - 18, ACCEPT, ACCEPT + 10], [0, 1, 1, 0], clamp),
                    transform: `translate(${interpolate(f, [ACCEPT - 30, ACCEPT - 4], [60, 0], clamp)}px, ${interpolate(f, [ACCEPT - 30, ACCEPT - 4], [80, 0], clamp)}px)`,
                }} />
            </div>
        </AbsoluteFill>
    );
};

/* ── 3. The three AI callers. ── */
const CALLERS: { who: Person; line: string }[] = [
    { who: 'hrd', line: '“Santai aja ya. Ceritain dong project yang paling kamu banggain?”' },
    { who: 'dosen', line: '“Coba jelaskan, kenapa kamu memilih metode itu?”' },
    { who: 'investor', line: '“Oke, problem-nya jelas. Tapi siapa yang mau bayar?”' },
];

const Callers: React.FC = () => {
    const f = useCurrentFrame();
    return (
        <AbsoluteFill>
            <div style={{ position: 'absolute', top: 96, left: 0, right: 0, textAlign: 'center' }}>
                <Rise delay={4}><div style={eyebrow}>Pilih lawan bicaramu</div></Rise>
                <Rise delay={10}><h1 style={{ ...h1, fontSize: 84, marginTop: 20 }}>3 lawan bicara, <span style={gradText}>3 karakter.</span></h1></Rise>
            </div>
            <div style={{ position: 'absolute', top: 330, left: 150, right: 150, display: 'flex', gap: 60 }}>
                {CALLERS.map(({ who, line }, i) => {
                    const p = PEOPLE[who];
                    const s = sp(f, 22 + i * 9);
                    // spotlight walks across the cards once they are in
                    const spot = interpolate(f, [70 + i * 40, 82 + i * 40, 108 + i * 40, 120 + i * 40], [0, 1, 1, 0], clamp);
                    return (
                        <div key={who} style={{
                            ...glass, position: 'relative', flex: 1, height: 640, borderRadius: 40, overflow: 'hidden',
                            borderColor: `rgba(255,255,255,${0.16 + 0.4 * spot})`,
                            boxShadow: `0 30px 90px rgba(5,5,30,.7), 0 0 ${80 * spot}px ${p.color}88`,
                            opacity: Math.min(1, s * 1.3),
                            transform: `translateY(${(1 - s) * 140 - spot * 14}px) scale(${1 + spot * 0.03})`,
                        }}>
                            <div style={{ position: 'relative', height: 360, overflow: 'hidden' }}>
                                <Img src={staticFile(p.img)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%', transform: `scale(${1.02 + spot * 0.04})` }} />
                                <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 55%, rgba(12,10,40,.95))' }} />
                                <div style={{ position: 'absolute', left: 28, top: 24 }}>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', height: 44, padding: '0 20px', borderRadius: 999, background: 'rgba(10,10,40,.65)', border: `2px solid ${p.color}`, fontFamily: BODY, fontWeight: 600, fontSize: 21, color: '#fff' }}>{p.mode}</div>
                                </div>
                            </div>
                            <div style={{ padding: '6px 34px 0' }}>
                                <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 46, letterSpacing: '-.02em', color: '#fff' }}>{p.role}</div>
                                <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 28, lineHeight: 1.35, color: B.muted, marginTop: 16 }}>{line}</div>
                            </div>
                            <div style={{ position: 'absolute', right: 30, bottom: 30 }}>
                                <Bars t={f} n={7} h={40} w={6} gap={5} level={spot} seed={who} />
                            </div>
                        </div>
                    );
                })}
            </div>
        </AbsoluteFill>
    );
};

/* ── 4. A live call: the AI asks, you answer by voice, it follows up. ── */
const TURNS: { from: number; to: number; who: 'ai' | 'you'; text: string }[] = [
    { from: 14, to: 72, who: 'ai', text: 'Oke, problem-nya jelas. Tapi siapa yang mau bayar?' },
    { from: 76, to: 140, who: 'you', text: 'Kampus, Pak. Biro karier butuh alat latihan buat mahasiswanya.' },
    { from: 144, to: 205, who: 'ai', text: 'Nice, that makes sense. Terus harganya berapa?' },
];

const Live: React.FC = () => {
    const f = useCurrentFrame();
    const turn = [...TURNS].reverse().find((x) => f >= x.from) ?? TURNS[0];
    const typedText = typed(turn.text, f, turn.from, Math.min(40, (turn.to - turn.from) * 0.7));
    const speaking = interpolate(f, [turn.from, turn.from + 4, turn.from + 46, turn.from + 54], [0, 1, 1, 0], clamp);
    const ai = turn.who === 'ai' ? speaking : 0;
    const you = turn.who === 'you' ? speaking : 0;
    const win = sp(f, 2);
    return (
        <AbsoluteFill>
            <div style={{ position: 'absolute', left: 130, top: 250, width: 860 }}>
                <Rise delay={6}><div style={eyebrow}>Ngobrol beneran</div></Rise>
                <Rise delay={12}>
                    <h1 style={{ ...h1, fontSize: 100, margin: '22px 0 34px' }}>Kamu ngomong,<br /><span style={gradText}>dia nanggepin.</span></h1>
                </Rise>
                <Rise delay={22}>
                    <p style={{ ...sub, width: 820 }}>Jawab pakai suara. Lawan bicaramu bertanya balik sesuai jawabanmu, dan kamera bantu membaca kontak mata.</p>
                </Rise>
            </div>
            <div style={{ position: 'absolute', inset: 0, opacity: win, transform: `translateX(${(1 - win) * 120}px)` }}>
                <CallWindow person="investor" t={f} seconds={127 + f / 30} talk={ai} style={{ left: 1040, top: 100, width: 760, height: 880 }}>
                    <div style={{ ...glass, position: 'absolute', left: 28, right: 28, bottom: 28, minHeight: 170, padding: '26px 30px', borderRadius: 30, display: 'flex', gap: 24, alignItems: 'center' }}>
                        <Bars t={f} h={64} w={7} gap={5} level={Math.max(ai, you)} seed="live" />
                        <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 30, lineHeight: 1.3, color: '#fff' }}>
                            <b style={{ display: 'block', fontFamily: DISPLAY, fontSize: 26, color: turn.who === 'ai' ? '#7dd3fc' : '#c4b5fd', marginBottom: 6 }}>
                                {turn.who === 'ai' ? 'Investor' : 'Kamu'}
                            </b>
                            “{typedText}{typedText.length < turn.text.length ? '' : '”'}
                        </div>
                    </div>
                </CallWindow>
                <SelfTile t={f} talk={you} style={{ left: 1580, top: 190 }} />
            </div>
        </AbsoluteFill>
    );
};

/* ── 5. Take-home notes: no score, notes to your phone by QR. ── */
const NOTE_ROWS: { icon: string; color: string; title: string; body: string }[] = [
    { icon: '✓', color: B.green, title: 'Yang sudah bagus', body: 'Contohmu konkret: “biro karier butuh alat latihan”.' },
    { icon: '↗', color: '#fbbf24', title: 'Yang perlu dilatih', body: 'Sebut angka lebih awal biar jawabannya mantap.' },
    { icon: '♪', color: B.sky, title: 'Kalimat siap pakai', body: '“Our first customers are campus career centers.”' },
];

const Notes: React.FC = () => {
    const f = useCurrentFrame();
    const phone = sp(f, 2);
    return (
        <AbsoluteFill>
            <div style={{
                position: 'absolute', left: 220, top: 80, width: 480, height: 920, borderRadius: 72, overflow: 'hidden',
                border: '10px solid #1b1b3a', background: 'linear-gradient(180deg, #14123a, #0b0a26)',
                boxShadow: '0 0 0 2px rgba(255,255,255,.12), 0 50px 140px rgba(20,10,80,.9), 0 0 140px rgba(99,102,241,.3)',
                opacity: phone, transform: `translateY(${(1 - phone) * 120}px) rotate(${(1 - phone) * -6 - 2}deg)`,
            }}>
                <div style={{ padding: '70px 34px 0', fontFamily: BODY, color: '#fff' }}>
                    <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '.2em', textTransform: 'uppercase', color: B.eyebrow }}>Catatan latihan</div>
                    <div style={{ fontFamily: DISPLAY, fontSize: 38, fontWeight: 700, letterSpacing: '-.02em', marginTop: 10 }}>Ngobrol dengan Investor</div>
                    <div style={{ fontSize: 22, color: B.muted, marginTop: 6 }}>6 menit · 412 kata diucapkan</div>
                    {NOTE_ROWS.map((r, i) => {
                        const s = sp(f, 18 + i * 12);
                        return (
                            <div key={r.title} style={{ ...glass, boxShadow: 'none', marginTop: i === 0 ? 30 : 16, padding: '18px 20px', borderRadius: 24, display: 'flex', gap: 16, opacity: Math.min(1, s * 1.3), transform: `translateX(${(1 - s) * 60}px)` }}>
                                <div style={{ flex: 'none', width: 44, height: 44, borderRadius: 14, background: `${r.color}26`, color: r.color, display: 'grid', placeItems: 'center', fontSize: 26, fontWeight: 800 }}>{r.icon}</div>
                                <div>
                                    <div style={{ fontSize: 22, fontWeight: 700 }}>{r.title}</div>
                                    <div style={{ fontSize: 20, lineHeight: 1.35, color: B.muted, marginTop: 4 }}>{r.body}</div>
                                    {i === 2 && (
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginTop: 10, height: 38, padding: '0 16px', borderRadius: 999, background: 'rgba(56,189,248,.18)', border: '2px solid rgba(56,189,248,.5)', fontSize: 18, fontWeight: 700, color: '#bae6fd' }}>
                                            <Bars t={f} n={5} h={18} w={4} gap={3} level={interpolate(f, [70, 76, 120, 126], [0, 1, 1, 0], clamp)} seed="dengar" /> Dengar
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                    <QrRow f={f} />
                </div>
            </div>

            <div style={{ position: 'absolute', left: 860, top: 250, width: 960 }}>
                <Rise delay={8}><div style={eyebrow}>Setelah telepon</div></Rise>
                <Rise delay={14}>
                    <h1 style={{ ...h1, fontSize: 92, margin: '22px 0 34px' }}>Tanpa nilai.<br /><span style={gradText}>Catatannya dibawa pulang.</span></h1>
                </Rise>
                <Rise delay={24}>
                    <p style={{ ...sub, width: 900 }}>Yang sudah bagus, yang perlu dilatih, dan kalimat yang bisa kamu pakai lagi. Scan QR, langsung masuk HP. Tanpa akun.</p>
                </Rise>
            </div>
        </AbsoluteFill>
    );
};

/** "Simpan ke HP" row with a decorative (not scannable) QR that a scan line sweeps over. */
const QrRow: React.FC<{ f: number }> = ({ f }) => {
    const s = sp(f, 56);
    const cells = 9;
    const finder = (x: number, y: number) => (x < 3 && y < 3) || (x >= cells - 3 && y < 3) || (x < 3 && y >= cells - 3);
    const scan = interpolate(f, [80, 120], [0, 1], clamp);
    return (
        <div style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 22, opacity: Math.min(1, s * 1.3), transform: `translateY(${(1 - s) * 40}px)` }}>
            <div style={{ position: 'relative', width: 108, height: 108, padding: 10, borderRadius: 18, background: '#fff', display: 'grid', gridTemplateColumns: `repeat(${cells}, 1fr)`, gap: 1, overflow: 'hidden', flex: 'none' }}>
                {Array.from({ length: cells * cells }).map((_, i) => {
                    const x = i % cells, y = Math.floor(i / cells);
                    const on = finder(x, y) ? !(x % 6 === 1 && y % 6 === 1) : random(`qr${i}`) > 0.5;
                    return <div key={i} style={{ background: on ? '#14123a' : 'transparent', borderRadius: 1 }} />;
                })}
                <div style={{ position: 'absolute', left: 0, right: 0, top: `${scan * 100}%`, height: 4, background: B.sky, boxShadow: `0 0 16px ${B.sky}`, opacity: scan > 0 && scan < 1 ? 1 : 0 }} />
            </div>
            <div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{scan >= 1 ? 'Tersimpan di HP ✓' : 'Scan, bawa pulang'}</div>
                <div style={{ fontSize: 19, color: B.muted, marginTop: 4 }}>Tanpa akun, tanpa install.</div>
            </div>
        </div>
    );
};

/* ── 6. Call to action. ── */
const Closing: React.FC = () => {
    const f = useCurrentFrame();
    const pulse = (f % 60) / 60;
    const big = sp(f, 10, { damping: 12 });
    return (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
            <Rise delay={2}><Logo height={84} style={{ margin: '0 auto' }} /></Rise>
            <div style={{ transform: `scale(${0.9 + 0.1 * big})`, opacity: Math.min(1, big * 1.3) }}>
                <h1 style={{ ...h1, fontSize: 132, margin: '46px 0 18px' }}>Berani ditelepon?</h1>
                <h1 style={{ ...h1, ...gradText, fontSize: 132, paddingBottom: 12 }}>Coba sekarang, gratis.</h1>
            </div>
            <Rise delay={26} style={{ marginTop: 46 }}>
                <Cta scale={1.15} pulse={pulse}>Tanya kakak di booth, langsung nelpon!</Cta>
            </Rise>
            <Rise delay={36} style={{ display: 'flex', gap: 28, marginTop: 48, justifyContent: 'center' }}>
                {(Object.keys(PEOPLE) as Person[]).map((k) => (
                    <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: BODY, fontWeight: 600, fontSize: 28, color: '#e0e7ff' }}>
                        <Img src={staticFile(PEOPLE[k].img)} style={{ width: 58, height: 58, borderRadius: '50%', objectFit: 'cover', objectPosition: '50% 20%', border: `3px solid ${PEOPLE[k].color}` }} />
                        {PEOPLE[k].role}
                    </div>
                ))}
            </Rise>
        </AbsoluteFill>
    );
};

