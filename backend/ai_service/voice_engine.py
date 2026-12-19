"""
VOIC Voice Engine: speech-to-text dan text-to-speech yang berjalan 100% di laptop.

- STT: faster-whisper (model Whisper versi CTranslate2). Default "small" (cukup akurat
  untuk Bahasa Indonesia di CPU). Pakai "medium" jika laptop punya GPU NVIDIA.
- TTS: Piper (suara neural ringan, ~0,1-0,3 detik per kalimat di CPU) dengan suara
  Bahasa Indonesia `id_ID-news_tts-medium`.

Keduanya opsional: jika paket/model belum terpasang, service tetap jalan dan memakai
cadangan (edge-tts online / suara browser untuk TTS, pengenalan suara browser untuk STT).
Jalankan `python setup_models.py` sekali saat ada internet untuk mengunduh semua model.
"""

from __future__ import annotations

import asyncio
import os
import tempfile
import threading
import time
import uuid
import wave
from typing import Dict, Optional

from pronunciation import offline_speech_text, speech_text

BASE_DIR = os.path.dirname(__file__)
AUDIO_OUTPUT_DIR = os.path.join(BASE_DIR, "audio_outputs")
os.makedirs(AUDIO_OUTPUT_DIR, exist_ok=True)
MODELS_DIR = os.getenv("VOIC_MODELS_DIR", os.path.join(BASE_DIR, "models"))

STT_MODEL = os.getenv("VOIC_STT_MODEL", "small")
STT_DEVICE = os.getenv("VOIC_STT_DEVICE", "auto")  # auto | cpu | cuda
STT_COMPUTE = os.getenv("VOIC_STT_COMPUTE", "int8")

PIPER_VOICES = {
    # Satu suara Indonesia tersedia di Piper; pitch/rate dibedakan per persona.
    "id": os.getenv("VOIC_PIPER_VOICE_ID", os.path.join(MODELS_DIR, "piper", "id_ID-news_tts-medium.onnx")),
    "en": os.getenv("VOIC_PIPER_VOICE_EN", os.path.join(MODELS_DIR, "piper", "en_US-lessac-medium.onnx")),
}

# Kecepatan bicara per persona (length_scale Piper: < 1 lebih cepat, > 1 lebih lambat).
# Dosen berwibawa dan pelan, interview ceria dengan tempo normal, investor muda bicara cepat.
PERSONA_PACE = {"hrd": 0.97, "dosen_penguji": 1.15, "investor": 0.84}

# Piper Indonesia hanya punya satu pembicara. Agar tiga penguji tetap terdengar berbeda saat offline,
# nada digeser per persona: header WAV ditulis dengan sample rate x faktor (nada naik/turun), dan
# length_scale dikali faktor yang sama supaya kecepatan bicaranya tidak ikut berubah.
PERSONA_PITCH = {"hrd": 1.08, "dosen_penguji": 0.78, "investor": 0.88}

# Jeda di akhir tiap kalimat (detik): dosen memberi jeda panjang untuk penekanan, investor nyaris tanpa jeda.
# Kalimat diputar berurutan oleh aplikasi, jadi jeda ini terdengar sebagai napas antarkalimat.
PERSONA_SENTENCE_SILENCE = {"hrd": 0.2, "dosen_penguji": 0.45, "investor": 0.08}

# Variasi intonasi Piper (noise_scale) dan ritme suku kata (noise_w_scale). Lebih tinggi = lebih hidup dan
# kurang datar seperti robot; dosen dibuat lebih stabil, interview paling ekspresif. Default Piper 0.667 / 0.8.
PERSONA_EXPRESSION = {"hrd": (0.8, 0.9), "dosen_penguji": (0.6, 0.75), "investor": (0.75, 0.9)}

# Suara online: batas waktu per kalimat, lalu jeda sebelum mencoba lagi setelah gagal (internet putus),
# supaya tiap kalimat tidak menunggu timeout dulu sebelum jatuh ke Piper.
# Di Wi-Fi yang tersendat, server suara online kadang menolak tiga koneksi berturut-turut ("NoAudioReceived")
# lalu menjawab normal (0,6 detik) lagi. Satu kegalan tidak boleh langsung mematikan suara online: jeda
# baru dipasang setelah EDGE_FAILS_BEFORE_COOLDOWN kalimat berturut-turut gagal semua percobaannya.
EDGE_TIMEOUT_SECONDS = 8.0
EDGE_COOLDOWN_SECONDS = 10.0
EDGE_FAILS_BEFORE_COOLDOWN = 3
# Server suara online kadang menjawab dalam 0,9 detik, kadang 5-6 detik untuk kalimat yang sama. Jika belum
# selesai setelah jeda ini, permintaan kedua dikirim paralel dan yang lebih dulu selesai dipakai (suara tetap sama).
# Percobaan yang gagal langsung diganti koneksi baru, sampai jadwal ini habis.
EDGE_HEDGE_AFTER_SECONDS = (1.0, 2.5, 4.0, 5.5)
_edge_down_until = 0.0
_edge_fail_streak = 0

# Piper hanya punya suara perempuan (Indonesia: news_tts, Inggris: lessac). Penguji laki-laki tidak pernah
# memakai suara itu (digeser nadanya pun tetap terdengar seperti perempuan yang robotik): tanpa suara online,
# audio dikosongkan dan browser yang bicara dengan suara laki-laki (lihat speakBrowser di exam-room.js).
MALE_ROLES = {"dosen_penguji", "investor"}

ROLE_ALIASES = {
    "hr": "hrd",
    "hrd": "hrd",
    "interview": "hrd",
    "wawancara": "hrd",
    "dosen": "dosen_penguji",
    "dosen_penguji": "dosen_penguji",
    "sidang": "dosen_penguji",
    "investor": "investor",
    "bisnis": "investor",
    "pitching": "investor",
}


def normalize_role(role_type: str) -> str:
    return ROLE_ALIASES.get(str(role_type or "").strip().lower(), "hrd")


def piper_fits(role_type: str) -> bool:
    return normalize_role(role_type) not in MALE_ROLES


_stt_model = None
_stt_lock = threading.Lock()
_stt_error: Optional[str] = None
_piper_voices: Dict[str, object] = {}
_piper_lock = threading.Lock()


# ---------------------------------------------------------------------------
# Speech-to-text
# ---------------------------------------------------------------------------

def stt_model_dir() -> str:
    return os.path.join(MODELS_DIR, "whisper", STT_MODEL)


def stt_available() -> bool:
    """True jika paket terpasang DAN model sudah ada di disk (agar tidak mencoba unduh saat offline)."""
    try:
        import faster_whisper  # noqa: F401
    except ImportError:
        return False
    model_ready = _stt_model is not None or os.path.exists(os.path.join(stt_model_dir(), "model.bin"))
    return model_ready and _stt_error is None


def _load_stt():
    global _stt_model, _stt_error
    if _stt_model is not None:
        return _stt_model
    with _stt_lock:
        if _stt_model is None:
            from faster_whisper import WhisperModel

            if not os.path.exists(os.path.join(stt_model_dir(), "model.bin")):
                raise RuntimeError(f"Model whisper '{STT_MODEL}' belum diunduh. Jalankan: python setup_models.py")
            try:
                _stt_model = WhisperModel(stt_model_dir(), device=STT_DEVICE, compute_type=STT_COMPUTE)
            except Exception as exc:  # model belum diunduh dan tidak ada internet
                _stt_error = str(exc)
                raise
    return _stt_model


def warmup_stt() -> None:
    """Muat model di awal agar giliran pertama peserta tidak lambat."""
    if not stt_available():
        return
    try:
        _load_stt()
    except Exception as exc:
        print(f"STT warmup notice: {exc}")


# Kata-kata yang sering "dihalusinasikan" Whisper saat audio hening/berisik.
_HALLUCINATIONS = {
    "terima kasih.", "terima kasih", "terima kasih telah menonton.", "sampai jumpa.",
    "thank you.", "thanks for watching.", "you", ".", "...",
}


def decode_audio(path: str, sampling_rate: int = 16000):
    """
    Baca file audio (webm/opus dari browser, wav, mp3, ...) menjadi array float32 mono 16 kHz.
    Sengaja tidak memakai faster_whisper.decode_audio: versi 1.2 memanggil av.open(metadata_errors=...),
    parameter yang sudah dihapus di PyAV 19, sehingga SEMUA rekaman gagal dengan
    "open() got an unexpected keyword argument 'metadata_errors'" pada instalasi baru.
    """
    import av
    import numpy as np

    resampler = av.audio.resampler.AudioResampler(format="s16", layout="mono", rate=sampling_rate)
    chunks = []
    with av.open(path, mode="r") as container:
        for frame in container.decode(audio=0):
            for resampled in resampler.resample(frame):
                chunks.append(resampled.to_ndarray().reshape(-1))
        for resampled in resampler.resample(None):  # keluarkan sisa sampel di dalam resampler
            chunks.append(resampled.to_ndarray().reshape(-1))
    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32) / 32768.0


def transcribe(audio_bytes: bytes, language: str = "id", prompt: Optional[str] = None) -> Dict:
    """Ubah rekaman jawaban menjadi teks. `prompt` berisi istilah topik agar ejaan lebih tepat."""
    model = _load_stt()
    suffix = ".webm"
    started = time.time()
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as handle:
        handle.write(audio_bytes)
        path = handle.name
    try:
        segments, info = model.transcribe(
            decode_audio(path),
            language=language if language in ("id", "en") else None,
            beam_size=1,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 400},
            condition_on_previous_text=False,
            without_timestamps=True,  # hanya teksnya yang dipakai; sedikit lebih cepat di CPU
            initial_prompt=prompt[:200] if prompt else None,
        )
        text = " ".join(segment.text.strip() for segment in segments).strip()
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass

    if text.lower() in _HALLUCINATIONS:
        text = ""

    return {
        "text": text,
        "duration": round(float(getattr(info, "duration", 0.0) or 0.0), 2),
        "latency_ms": int((time.time() - started) * 1000),
        "engine": f"faster-whisper:{STT_MODEL}",
    }


# ---------------------------------------------------------------------------
# Text-to-speech
# ---------------------------------------------------------------------------

def piper_voice_path(language: str) -> Optional[str]:
    path = PIPER_VOICES.get("en" if language == "en" else "id")
    return path if path and os.path.exists(path) else None


def tts_engine(language: str = "id") -> str:
    """Nama mesin TTS yang akan dipakai: piper (lokal), edge (online), atau none."""
    try:
        import piper  # noqa: F401

        if piper_voice_path(language):
            return "piper"
    except ImportError:
        pass
    try:
        import edge_tts  # noqa: F401

        return "edge"
    except ImportError:
        return "none"


def _load_piper(path: str):
    voice = _piper_voices.get(path)
    if voice is None:
        with _piper_lock:
            voice = _piper_voices.get(path)
            if voice is None:
                from piper import PiperVoice

                voice = PiperVoice.load(path)
                _piper_voices[path] = voice
    return voice


def synthesize_piper(text: str, role_type: str, language: str, output_dir: str) -> Optional[str]:
    """Sintesis WAV dengan Piper. Mengembalikan nama file, atau None jika Piper tidak tersedia."""
    path = piper_voice_path(language)
    if not path or not text.strip():
        return None
    try:
        voice = _load_piper(path)
    except Exception as exc:
        print(f"Piper load notice: {exc}")
        return None

    role_type = normalize_role(role_type)
    filename = f"tts_{int(time.time() * 1000)}_{uuid.uuid4().hex[:6]}.wav"
    output_path = os.path.join(output_dir, filename)
    pitch = PERSONA_PITCH.get(role_type, 1.0)
    pace = PERSONA_PACE.get(role_type, 1.0) * pitch
    noise, noise_w = PERSONA_EXPRESSION.get(role_type, (0.667, 0.8))

    try:
        with wave.open(output_path, "wb") as wav_file:
            if hasattr(voice, "synthesize_wav"):  # piper-tts >= 1.3
                try:
                    from piper import SynthesisConfig

                    config = SynthesisConfig(length_scale=pace, noise_scale=noise, noise_w_scale=noise_w)
                    voice.synthesize_wav(text, wav_file, syn_config=config)
                except ImportError:
                    voice.synthesize_wav(text, wav_file)
            else:  # piper-tts 1.2
                voice.synthesize(text, wav_file, length_scale=pace, noise_scale=noise, noise_w=noise_w)
    except Exception as exc:
        print(f"Piper synth notice: {exc}")
        try:
            os.unlink(output_path)
        except OSError:
            pass
        return None

    _shift_wav_pitch(output_path, pitch, PERSONA_SENTENCE_SILENCE.get(role_type, 0.0))
    return _compress_to_mp3(output_dir, filename)


def _compress_to_mp3(output_dir: str, filename: str) -> str:
    """
    WAV Piper -> MP3 48 kbps (PyAV, sudah terpasang bersama faster-whisper): sekitar 8x lebih kecil
    (satu kalimat 360 KB -> 46 KB, ~60 ms). Audio dikirim base64 di dalam stream jawaban; WAV 0,4-1 MB per
    kalimat membuat kalimat terakhir tiba beberapa detik terlambat di HP lewat tunnel. Gagal: tetap WAV.
    """
    wav_path = os.path.join(output_dir, filename)
    mp3_name = filename[:-4] + ".mp3"
    mp3_path = os.path.join(output_dir, mp3_name)
    try:
        import av

        # MP3 hanya mengenal laju sampel standar; nada yang digeser menulis laju lain (mis. 23814 Hz).
        with av.open(wav_path) as src, av.open(mp3_path, "w", format="mp3") as dst:
            stream = dst.add_stream("libmp3lame", rate=24000, layout="mono")
            stream.bit_rate = 48000
            resampler = av.AudioResampler(format="s32p", layout="mono", rate=24000)
            for frame in src.decode(audio=0):
                for resampled in resampler.resample(frame):
                    for packet in stream.encode(resampled):
                        dst.mux(packet)
            for resampled in resampler.resample(None):
                for packet in stream.encode(resampled):
                    dst.mux(packet)
            for packet in stream.encode(None):
                dst.mux(packet)
    except Exception as exc:
        print(f"Piper mp3 notice: {exc}")
        try:
            os.unlink(mp3_path)
        except OSError:
            pass
        return filename
    try:
        os.unlink(wav_path)
    except OSError:
        pass
    return mp3_name


def _shift_wav_pitch(path: str, factor: float, trailing_silence: float = 0.0) -> None:
    """
    Putar WAV sedikit lebih cepat/lambat dengan menulis ulang sample rate di header (nada ikut bergeser),
    lalu tambahkan jeda hening di akhir kalimat (dalam detik waktu putar).
    """
    if factor == 1.0 and trailing_silence <= 0:
        return
    try:
        with wave.open(path, "rb") as src:
            params = src.getparams()
            frames = src.readframes(params.nframes)
        framerate = int(round(params.framerate * factor))
        silence = b"\x00" * (int(trailing_silence * framerate) * params.sampwidth * params.nchannels)
        with wave.open(path, "wb") as dst:
            dst.setnchannels(params.nchannels)
            dst.setsampwidth(params.sampwidth)
            dst.setframerate(framerate)
            dst.writeframes(frames + silence)
    except Exception as exc:
        print(f"Piper pitch notice: {exc}")


# Suara online (edge-tts, suara neural Microsoft). Jauh lebih alami daripada Piper: dipakai lebih dulu
# jika aplikasi meminta engine="edge" (mode cepat online), selain itu hanya cadangan jika Piper tidak ada.
# Bahasa Indonesia: HRD = Gadis (ceria, sedikit lebih tinggi), dosen = Ardi (berwibawa: lebih rendah dan pelan),
# investor = Andrew (suara "multilingual", muda, energik, jauh lebih cepat; hanya ada satu suara pria id-ID).
# Bahasa Inggris: HRD = Ava, dosen = Brian, investor = Andrew, dengan karakter yang sama.
_EDGE_PERSONAS_ID = {
    "hrd": ("id-ID-GadisNeural", "+3Hz", "+4%"),
    "dosen_penguji": ("id-ID-ArdiNeural", "-10Hz", "-10%"),
    "investor": ("en-US-AndrewMultilingualNeural", "+4Hz", "+12%"),
}
_EDGE_PERSONAS_EN = {
    "hrd": ("en-US-AvaMultilingualNeural", "+4Hz", "+5%"),
    "dosen_penguji": ("en-US-BrianMultilingualNeural", "-8Hz", "-10%"),
    "investor": ("en-US-AndrewMultilingualNeural", "+2Hz", "+14%"),
}
EDGE_VOICES = {"id": _EDGE_PERSONAS_ID, "en": _EDGE_PERSONAS_EN}


async def synthesize_edge(text: str, role_type: str, language: str, output_dir: str) -> Optional[str]:
    try:
        import edge_tts
    except ImportError:
        return None
    global _edge_down_until, _edge_fail_streak
    if time.monotonic() < _edge_down_until:
        return None  # internet baru saja gagal: langsung pakai suara offline
    role_type = normalize_role(role_type)
    lang_key = "en" if language == "en" else "id"
    voice, pitch, rate = EDGE_VOICES[lang_key].get(role_type, EDGE_VOICES[lang_key]["hrd"])

    async def attempt() -> str:
        filename = f"tts_{int(time.time() * 1000)}_{uuid.uuid4().hex[:6]}.mp3"
        path = os.path.join(output_dir, filename)
        try:
            await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(path)
            return filename
        except BaseException:  # termasuk dibatalkan karena percobaan lain menang
            _unlink(path)
            raise

    try:
        filename = await asyncio.wait_for(
            _hedged(attempt, EDGE_HEDGE_AFTER_SECONDS, discard=lambda name: _unlink(os.path.join(output_dir, name))),
            EDGE_TIMEOUT_SECONDS,
        )
        _edge_down_until = 0.0
        _edge_fail_streak = 0
        return filename
    except Exception as exc:
        _edge_fail_streak += 1
        if _edge_fail_streak >= EDGE_FAILS_BEFORE_COOLDOWN:
            _edge_down_until = time.monotonic() + EDGE_COOLDOWN_SECONDS
            print(f"edge-tts notice: {type(exc).__name__} {exc} ({_edge_fail_streak}x gagal, suara cadangan {int(EDGE_COOLDOWN_SECONDS)} detik)")
        else:
            print(f"edge-tts notice: {type(exc).__name__} {exc} (kalimat ini pakai suara cadangan)")
        return None


def _unlink(path: str) -> None:
    try:
        os.unlink(path)
    except OSError:
        pass


async def _hedged(make_attempt, hedge_after, discard=None):
    """
    Jalankan make_attempt(). Pada tiap waktu di hedge_after (detik sejak mulai, satu angka atau beberapa),
    jika belum ada yang berhasil, jalankan satu percobaan lagi secara paralel; percobaan yang gagal juga langsung
    diganti. Hasil pertama yang berhasil dipakai dan sisanya dibatalkan; hasil lain yang kebetulan juga sudah jadi
    diserahkan ke discard(). Gagal hanya jika semua percobaan gagal.
    """
    schedule = sorted(hedge_after) if isinstance(hedge_after, (list, tuple)) else [hedge_after]
    started_at = time.monotonic()
    tasks = [asyncio.ensure_future(make_attempt())]
    chosen = None
    error: Optional[BaseException] = None
    try:
        while True:
            pending = {task for task in tasks if not task.done()}
            next_at = schedule[0] - (time.monotonic() - started_at) if schedule else None
            if pending:
                done, _ = await asyncio.wait(pending, timeout=max(0.0, next_at) if next_at is not None else None, return_when=asyncio.FIRST_COMPLETED)
            else:
                done = set()
            for task in done:
                if task.exception() is None:
                    chosen = task
                    return task.result()
                error = task.exception()
            if done and pending - done:
                continue  # sebagian gagal, masih ada percobaan lain yang berjalan
            if not schedule:
                if not {task for task in tasks if not task.done()}:
                    raise error or RuntimeError("semua percobaan gagal")
                continue
            # Waktunya tiba, atau semua percobaan yang berjalan gagal: mulai percobaan berikutnya.
            schedule.pop(0)
            tasks.append(asyncio.ensure_future(make_attempt()))
    finally:
        for task in tasks:
            if not task.done():
                task.cancel()
            elif task is not chosen and discard and not task.cancelled() and task.exception() is None:
                discard(task.result())


def edge_online() -> bool:
    """False selama jeda setelah edge-tts gagal (dipakai untuk penanda mode offline)."""
    return time.monotonic() >= _edge_down_until


async def synthesize(text: str, role_type: str = "hrd", language: str = "id", output_dir: str = AUDIO_OUTPUT_DIR,
                     prefer: Optional[str] = None) -> Optional[str]:
    """TTS: Piper (offline) lalu edge-tts (online); prefer="edge" membalik urutannya. None = biarkan browser bicara."""
    role_type = normalize_role(role_type)
    text = speech_text(text, language)  # "coding" -> "koding", "Rp 5.000.000" -> "5000000 rupiah", dst.
    # Piper has one Indonesian voice: English slang in the sentence is respelled for it ("honestly" -> "onestli").
    offline_text = offline_speech_text(text, language)
    if prefer == "edge" or not piper_fits(role_type):
        filename = await synthesize_edge(text, role_type, language, output_dir)
        if filename or not piper_fits(role_type):
            return filename  # laki-laki tanpa suara online: None, browser bicara dengan suara laki-laki
        return await asyncio.to_thread(synthesize_piper, offline_text, role_type, language, output_dir)
    filename = await asyncio.to_thread(synthesize_piper, offline_text, role_type, language, output_dir)
    if filename:
        return filename
    return await synthesize_edge(text, role_type, language, output_dir)


def warmup_tts() -> None:
    for language in ("id", "en"):
        path = piper_voice_path(language)
        if path:
            try:
                _load_piper(path)
            except Exception as exc:
                print(f"Piper warmup notice: {exc}")


def status() -> Dict:
    return {
        "stt": {
            "available": stt_available(),
            "engine": f"faster-whisper:{STT_MODEL}" if stt_available() else None,
            "loaded": _stt_model is not None,
            "error": _stt_error,
            "local": True,
        },
        "tts": {
            "engine": tts_engine("id"),
            "local": tts_engine("id") == "piper",
            "edge_online": edge_online(),
        },
    }
