"""
Records the lines every caller hears (opening greeting, "Hmm…" backchannels) with OmniVoice, the engine behind
VoiceStudio, so they sound natural instead of flat. The app plays them instead of the live voice when the sentence
matches exactly (App\\Services\\Exam\\VoiceLines); everything else is voiced live as before.

Each examiner is cloned from its own online voice (edge-tts, the voice and pitch/rate in voice_engine._EDGE_PERSONAS)
saying a lively line in character, so the recorded lines are the same person as the live ones, only with better
intonation. OmniVoice runs on the CPU here (no NVIDIA GPU): about 1-4 minutes per sentence, once.

Two steps, in two Pythons:
  1. record (the OmniVoice Python, see teaser/scripts/make_voices_omnivoice.py for its setup):
       %USERPROFILE%\\omnivoice-env\\Scripts\\python make_voice_lines.py record [--seeds 0,1] [--only hrd] [--redo]
     takes go to outputs/voice_lines/ (not in git).
  2. pick (the app's Python, it has Whisper):
       python make_voice_lines.py pick
     Whisper checks every take against its sentence; the best one is trimmed, levelled to the live voice's
     loudness, and saved as MP3 where the app looks for it (backend/public/audio/voice-lines/).
Then: php artisan voic:voice-lines  (shows which lines are recorded).
"""

import asyncio
import json
import os
import re
import subprocess
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.dirname(HERE)
TAKES = os.path.join(HERE, "outputs", "voice_lines")
SR = 24000  # OmniVoice output rate

sys.path.insert(0, HERE)
from pronunciation import speech_text  # noqa: E402

# Same voices, pitch and rate as the live online voice (voice_engine._EDGE_PERSONAS; kept in sync by hand so this
# file does not import voice_engine, which needs the app's packages).
EDGE = {
    "dosen_penguji": ("en-US-BrianMultilingualNeural", "-8Hz", "-10%"),
    "hrd": ("en-US-AvaMultilingualNeural", "+4Hz", "+5%"),
    "investor": ("en-US-AndrewMultilingualNeural", "+2Hz", "+14%"),
}

# What each clone learns its manner from: a lively line in character (a question, a reaction, a little emphasis).
REFERENCES = {
    ("hrd", "id"): "Oh ya? Wah, seru banget itu! Terus waktu itu kamu ngapain aja? Ceritain dong, aku penasaran.",
    ("hrd", "en"): "Oh really? That's so cool! So what did you actually do there? Tell me more, I'm curious.",
    ("dosen_penguji", "id"): "Baik. Coba Saudara jelaskan dulu, kenapa memilih metode itu? Saya ingin dengar alasannya.",
    ("dosen_penguji", "en"): "Right. Walk me through it first: why did you choose that method? I'd like to hear your reasoning.",
    ("investor", "id"): "Oke, oke, menarik. Tapi jujur ya, siapa yang mau bayar produk kamu? Kasih angkanya dong.",
    ("investor", "en"): "Okay, okay, interesting. But honestly, who's going to pay for this? Give me the numbers.",
}


def lines():
    """The lines to record, straight from the app (php artisan voic:voice-lines --json)."""
    out = subprocess.run(["php", "artisan", "voic:voice-lines", "--json"], cwd=BACKEND, capture_output=True,
                         text=True, encoding="utf-8", check=True).stdout
    return json.loads(out[out.index("["):])


def take_name(line, seed, raw=False):
    return f"{line['role']}_{line['language']}_{os.path.basename(line['file'])[:-4]}_{'r' if raw else 's'}{seed}.wav"


# A lone "Baik…" came back "Bye" from Whisper in every take (and "Hmm. Baik." as "Hem. Bye."); "Ba-ik" read right
# alone and after a hum (19 Dec 2026). Only these short reactions: inside a sentence "baik" was fine.
SPOKEN = {"Baik…": "Ba-ik...", "Hmm. Baik.": "Hemm. Ba-ik."}


def spoken(line, raw=False):
    """The text OmniVoice reads: abbreviations and standard spellings, English words as written (the online voice's
    respellings came back wrong, "beisikli" -> "berisikli"). --raw: not even that, the sentence as written."""
    if not raw and line["language"] == "id" and line["text"] in SPOKEN:
        return SPOKEN[line["text"]]
    text = line["text"] if raw else speech_text(line["text"], line["language"], "omnivoice")
    return text.replace("…", "...")


def to_mono(audio, sr):
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    if sr != SR:
        audio = np.interp(np.arange(0, len(audio), sr / SR), np.arange(len(audio)), audio)
    return audio.astype(np.float32)


async def edge_reference(role, language, path):
    import edge_tts

    voice, pitch, rate = EDGE[role]
    text = speech_text(REFERENCES[(role, language)], language, "online")
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return text  # made on an earlier run
    # The free endpoint often answers "NoAudioReceived" a few times in a row (one reference failed after 6 quick tries).
    for attempt in range(15):
        try:
            await asyncio.wait_for(edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(path), 20)
            return text
        except Exception:
            await asyncio.sleep(min(2 + attempt * 2, 15))
    raise SystemExit(f"Reference for {role}/{language} failed; check the internet connection.")


# --------------------------------------------------------------------------------------------
# 1. record (OmniVoice Python)
# --------------------------------------------------------------------------------------------

def record(args):
    import soundfile as sf
    import torch
    from omnivoice import OmniVoice

    seeds = [0, 1]
    if "--seeds" in args:
        seeds = [int(x) for x in args[args.index("--seeds") + 1].split(",")]
    only = args[args.index("--only") + 1] if "--only" in args else None
    match = args[args.index("--match") + 1] if "--match" in args else None  # only lines with this exact text
    redo = "--redo" in args
    steps = int(args[args.index("--steps") + 1]) if "--steps" in args else 32  # 16: half the time, fine for a hum
    raw = "--raw" in args  # only sentences the respelling changes, read as written ("Hemm", "okei" stay respelled)

    todo = [(line, seed) for line in lines() if (not only or line["role"] == only) and (not match or line["text"] == match)
            for seed in seeds
            if (not raw or (spoken(line, True) != spoken(line) and len(words(line["text"])) > 3))
            and (redo or not os.path.exists(os.path.join(TAKES, take_name(line, seed, raw))))]
    if not todo:
        print("All takes exist (pass --redo to record them again).")
        return
    os.makedirs(TAKES, exist_ok=True)

    torch.set_num_threads(os.cpu_count() or 4)
    started = time.time()
    model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cpu", dtype=torch.float32)
    print(f"model loaded in {time.time() - started:.0f}s; {len(todo)} takes to record", flush=True)

    prompts = {}
    for n, (line, seed) in enumerate(todo, 1):
        who = (line["role"], line["language"])
        if who not in prompts:
            ref = os.path.join(TAKES, f"_ref_{who[0]}_{who[1]}.mp3")
            ref_text = asyncio.run(edge_reference(*who, ref))
            audio, sr = sf.read(ref, dtype="float32")
            audio = to_mono(audio, sr)
            prompts[who] = model.create_voice_clone_prompt(ref_audio=(torch.from_numpy(audio).unsqueeze(0), SR), ref_text=ref_text)
        torch.manual_seed(seed * 1000 + sum(map(ord, line["text"])))
        t = time.time()
        out = model.generate(text=spoken(line, raw), language=line["language"], voice_clone_prompt=prompts[who], num_step=steps)
        sf.write(os.path.join(TAKES, take_name(line, seed, raw)), out[0], SR)
        print(f"[{n}/{len(todo)}] {who[0]}/{who[1]} {'r' if raw else 's'}{seed}: {line['text']!r} {len(out[0]) / SR:.1f}s audio in {time.time() - t:.0f}s", flush=True)


# --------------------------------------------------------------------------------------------
# 2. pick (app Python: Whisper, PyAV)
# --------------------------------------------------------------------------------------------

# Ways Whisper writes a hum or "oke" (it heard "Hem", "okey", "Oki"): one spelling each, so only real slips count.
SAME = {"hm": "hmm", "hmmm": "hmm", "hem": "hmm", "hemm": "hmm", "mm": "hmm", "mmm": "hmm", "okey": "oke", "okay": "oke", "okei": "oke"}
HUMS = {"hmm", "ooh"}


def words(text):
    return [SAME.get(w, w) for w in re.findall(r"[a-z0-9']+", text.lower().replace("’", "'"))]


def word_error(expected, heard):
    """Word error rate (Levenshtein over words)."""
    a, b = words(expected), words(heard)
    if not a:
        return 0.0
    d = list(range(len(b) + 1))
    for i, wa in enumerate(a, 1):
        prev, d[0] = d[0], i
        for j, wb in enumerate(b, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (wa != wb))
    return d[len(b)] / len(a)


def trim(audio, threshold=0.02, pad=0.08):
    loud = np.where(np.abs(audio) > threshold * (np.max(np.abs(audio)) or 1))[0]
    if not len(loud):
        return audio
    a, b = max(0, loud[0] - int(pad * SR)), min(len(audio), loud[-1] + int(pad * 2 * SR))
    return audio[a:b]


def rms(audio):
    return float(np.sqrt(np.mean(audio ** 2))) or 1e-6


def write_mp3(path, audio):
    import av

    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").reshape(1, -1)
    with av.open(path, "w", format="mp3") as out:
        stream = out.add_stream("mp3", rate=SR)
        stream.bit_rate = 64000
        frame = av.AudioFrame.from_ndarray(pcm, format="s16", layout="mono")
        frame.sample_rate = SR
        for packet in stream.encode(frame):
            out.mux(packet)
        for packet in stream.encode(None):
            out.mux(packet)


def pick(args):
    from faster_whisper import WhisperModel

    from voice_engine import decode_audio

    whisper = WhisperModel("small", device="cpu", compute_type="int8")
    report = []
    for line in lines():
        takes = sorted(f for f in os.listdir(TAKES) if f.startswith(take_name(line, 0)[:-6]) and f.endswith(".wav")) if os.path.isdir(TAKES) else []
        if not takes:
            report.append((line, None, None, "no takes"))
            continue
        short = len(words(line["text"])) <= 3
        hum = set(words(line["text"])) <= HUMS  # "Hmm…", "Ooh…": Whisper is no judge of a hum, "Baik…" it is
        scored = []
        for name in takes:
            path = os.path.join(TAKES, name)
            audio = decode_audio(path, SR)
            seconds = len(trim(audio)) / SR
            if hum:
                # a hum is 0.4-1.6 s; anything far outside that is a garbled take
                scored.append((abs(seconds - 0.9), name, "", seconds))
                continue
            segments, _ = whisper.transcribe(decode_audio(path), language=line["language"], beam_size=5)
            heard = " ".join(s.text.strip() for s in segments)
            # a short reaction ties often: then the length nearest a natural 1 s wins
            scored.append((word_error(line["text"], heard) + (abs(seconds - 1.0) / 100 if short else 0), name, heard, seconds))
        score, name, heard, seconds = min(scored)
        out = os.path.join(BACKEND, "public", line["file"])
        if not hum and score > (0.5 if short else 0.25):
            if os.path.exists(out):
                os.remove(out)  # an earlier pick's file: the app voices this line live again
            report.append((line, name, heard, f"rejected (WER {score:.2f})"))
            continue
        audio = trim(decode_audio(os.path.join(TAKES, name), SR))
        # Level it to the live voice (the edge reference of the same examiner), so nothing jumps in volume.
        ref_path = os.path.join(TAKES, f"_ref_{line['role']}_{line['language']}.mp3")
        target = rms(decode_audio(ref_path, SR)) if os.path.exists(ref_path) else 0.08
        audio = audio * min(target / rms(audio), 0.95 / (np.max(np.abs(audio)) or 1))
        write_mp3(out, audio)
        report.append((line, name, heard, f"ok ({seconds:.1f}s" + ("" if hum else f", WER {score:.2f}") + ")"))

    for line, name, heard, result in report:
        print(f"{result:22s} {line['role']}/{line['language']}  {line['text']}" + (f"\n{'':22s} heard: {heard}" if heard else ""))


if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in ("record", "pick"):
        raise SystemExit(__doc__)
    {"record": record, "pick": pick}[sys.argv[1]](sys.argv[2:])
