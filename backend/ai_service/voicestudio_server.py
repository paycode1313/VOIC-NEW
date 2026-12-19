"""
A small VoiceStudio-compatible voice server: OmniVoice (the engine behind VoiceStudio) behind the same
ElevenLabs-style API the app already calls (App\\Services\\Exam\\ExaminerVoice::voiceStudio()), with the three
examiners ready as voices. Every sentence of a call then gets OmniVoice's natural intonation, in a clone of the
examiner's own online voice (the same references as make_voice_lines.py).

It needs an NVIDIA GPU to keep up with a call (about a second per sentence; minutes on a CPU). No GPU at the
booth: run it on Google Colab's free GPU with colab/VOIC_suara_voicestudio.ipynb (built by
colab/buat_notebook_voicestudio.py), which also opens a public tunnel. On a PC with a GPU:
    pip install omnivoice edge-tts fastapi uvicorn soundfile
    python voicestudio_server.py --port 3900 --key <a secret>

Then in backend/.env:
    VOICESTUDIO_URL=<this server's URL>        VOICESTUDIO_API_KEY=<the secret>
    VOIC_VOICESTUDIO_HRD=hrd  VOIC_VOICESTUDIO_DOSEN=dosen_penguji  VOIC_VOICESTUDIO_INVESTOR=investor
and check with: php artisan voic:voicestudio
"""

import argparse
import asyncio
import io
import os
import sys
import tempfile
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_voice_lines import REFERENCES, SR, edge_reference, to_mono  # noqa: E402
from pronunciation import speech_text  # noqa: E402

NAMES = {"hrd": "HR Recruiter", "dosen_penguji": "Dosen Penguji", "investor": "Investor"}

state = {"model": None, "prompts": {}, "key": "", "steps": 16, "device": "cpu"}
lock = threading.Lock()  # one sentence at a time on the GPU


def load(device: str) -> None:
    import soundfile as sf
    import torch
    from omnivoice import OmniVoice

    started = time.time()
    dtype = torch.float16 if device.startswith("cuda") else torch.float32
    model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map=device, dtype=dtype)
    with tempfile.TemporaryDirectory() as tmp:
        for role, language in REFERENCES:
            path = os.path.join(tmp, f"{role}_{language}.mp3")
            text = asyncio.run(edge_reference(role, language, path))
            audio, sr = sf.read(path, dtype="float32")
            state["prompts"][(role, language)] = model.create_voice_clone_prompt(
                ref_audio=(torch.from_numpy(to_mono(audio, sr)).unsqueeze(0), SR), ref_text=text)
    state["model"] = model
    state["device"] = device
    speak("Halo, tes suara.", "hrd", "id")  # warm-up: the first sentence on a fresh GPU is slow
    print(f"OmniVoice ready on {device} in {time.time() - started:.0f}s", flush=True)


def speak(text: str, role: str, language: str) -> bytes:
    """MP3 bytes of one sentence in this examiner's voice."""
    import soundfile as sf

    language = "en" if language == "en" else "id"
    prompt = state["prompts"].get((role, language)) or state["prompts"][("hrd", language)]
    spoken = speech_text(text, language, "omnivoice").replace("…", "...")  # English words as written
    with lock:
        audio = state["model"].generate(text=spoken, language=language, voice_clone_prompt=prompt, num_step=state["steps"])[0]
    buffer = io.BytesIO()
    sf.write(buffer, audio, SR, format="MP3")
    return buffer.getvalue()


def create_app():
    from fastapi import FastAPI, Header, HTTPException, Request
    from fastapi.responses import Response

    app = FastAPI(title="VOIC VoiceStudio (OmniVoice)")

    def check(key):
        if state["key"] and key != state["key"]:
            raise HTTPException(401, "wrong xi-api-key")

    @app.get("/health")
    def health():
        return {"ready": state["model"] is not None, "device": state["device"]}

    @app.get("/elevenlabs/v1/voices")
    def voices(xi_api_key: str = Header(default="")):
        check(xi_api_key)
        return {"voices": [
            {"voice_id": role, "name": name, "category": "cloned", "labels": {"language": "id, en"}}
            for role, name in NAMES.items()
        ]}

    @app.post("/elevenlabs/v1/text-to-speech/{voice_id}")
    async def tts(voice_id: str, request: Request, xi_api_key: str = Header(default="")):
        check(xi_api_key)
        if state["model"] is None:
            raise HTTPException(503, "still loading")
        if voice_id not in NAMES:
            raise HTTPException(404, f"unknown voice {voice_id}")
        body = await request.json()
        text = str(body.get("text", "")).strip()
        if not text:
            raise HTTPException(422, "empty text")
        started = time.time()
        mp3 = await asyncio.to_thread(speak, text, voice_id, str(body.get("language_code", "id")))
        print(f"{voice_id}: {time.time() - started:.1f}s  {text[:70]}", flush=True)
        return Response(mp3, media_type="audio/mpeg")

    return app


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--port", type=int, default=3900)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--key", default=os.environ.get("OMNIVOICE_API_KEY", ""), help="required xi-api-key (empty: none)")
    parser.add_argument("--steps", type=int, default=None, help="diffusion steps: 16 on a GPU (fast), 32 on a CPU (default)")
    parser.add_argument("--device", default=None, help="cuda:0 or cpu (default: cuda when available)")
    args = parser.parse_args()

    import torch
    import uvicorn

    device = args.device or ("cuda:0" if torch.cuda.is_available() else "cpu")
    state["key"] = args.key
    state["steps"] = args.steps or (16 if device.startswith("cuda") else 32)
    if not device.startswith("cuda"):
        print("No NVIDIA GPU: every sentence takes minutes, too slow for a call (the app falls back to its usual voice).", flush=True)
    threading.Thread(target=load, args=(device,), daemon=True).start()
    uvicorn.run(create_app(), host=args.host, port=args.port, log_level="warning")


if __name__ == "__main__":
    main()
