"""Buat notebook Colab "tinggal Run all" untuk suara VoiceStudio (OmniVoice) di GPU gratis Colab.

Server suara (voicestudio_server.py), referensi suara penguji, dan kamus pelafalan tertanam di dalamnya,
jadi tidak perlu upload file apa pun. Jalankan dari folder backend/ lagi setiap salah satu file itu berubah:

    python ai_service/colab/buat_notebook_voicestudio.py

Hasilnya ai_service/colab/VOIC_suara_voicestudio.ipynb (boleh masuk git: tidak berisi data atau kunci).
Di Colab: File -> Upload notebook -> pilih file itu -> Runtime -> Change runtime type -> T4 GPU -> Run all.
"""
import base64
import io
import json
import os
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SERVICE = os.path.dirname(HERE)
FILES = ["voicestudio_server.py", "make_voice_lines.py", "pronunciation.py", "pronunciation.json"]
OUTPUT = os.path.join(HERE, "VOIC_suara_voicestudio.ipynb")


def bundle() -> str:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in FILES:
            archive.write(os.path.join(SERVICE, name), name)
    return base64.b64encode(buffer.getvalue()).decode("ascii")


def source(text: str) -> list:
    lines = text.strip("\n").split("\n")
    return [line + "\n" for line in lines[:-1]] + [lines[-1]]


def markdown(text: str) -> dict:
    return {"cell_type": "markdown", "metadata": {}, "source": source(text)}


def code(text: str) -> dict:
    return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": source(text)}


def build(payload: str) -> dict:
    cells = [
        markdown("""
# Suara VOIC dengan VoiceStudio (OmniVoice) di GPU Colab

Semua kalimat penguji di telepon VOIC jadi bersuara OmniVoice (mesin VoiceStudio): intonasinya hidup, suaranya
tetap orang yang sama (kloning dari suara online aplikasi).

1. **Runtime → Change runtime type → T4 GPU**, lalu **Runtime → Run all**.
2. Tunggu ±5-10 menit sampai muncul kotak berisi 5 baris `.env`. Salin ke `backend/.env` di laptop booth,
   lalu jalankan `php artisan config:clear` dan cek dengan `php artisan voic:voicestudio`.
3. **Biarkan tab ini terbuka** selama booth. Kalau Colab putus (sesi gratis bisa berhenti setelah beberapa
   jam atau kalau lama tidak disentuh), aplikasi otomatis kembali ke suara biasa; jalankan ulang notebook
   ini, alamatnya berubah, jadi salin lagi `VOICESTUDIO_URL`.
"""),
        code("""
# 1. GPU dan paket (±3 menit)
!nvidia-smi --query-gpu=name,memory.total --format=csv
!pip -q install omnivoice edge-tts fastapi uvicorn soundfile
"""),
        code(f"""
# 2. Kode server suara VOIC (tertanam di notebook ini)
import base64, io, os, zipfile
os.makedirs('/content/voic', exist_ok=True)
zipfile.ZipFile(io.BytesIO(base64.b64decode('{payload}'))).extractall('/content/voic')
print(sorted(os.listdir('/content/voic')))
"""),
        code("""
# 3. Nyalakan server (unduh model ±3 GB dan siapkan 3 suara penguji, ±5 menit)
import json, secrets, subprocess, time, urllib.request
KEY = secrets.token_hex(16)
server = subprocess.Popen(['python', 'voicestudio_server.py', '--port', '3900', '--key', KEY],
                          cwd='/content/voic', stdout=open('/content/server.log', 'w'), stderr=subprocess.STDOUT)
for i in range(180):
    time.sleep(5)
    try:
        if json.load(urllib.request.urlopen('http://127.0.0.1:3900/health')).get('ready'):
            print('Server siap.'); break
    except Exception:
        pass
    if server.poll() is not None:
        raise SystemExit('Server berhenti:\\n' + open('/content/server.log').read()[-3000:])
    if i % 12 == 0:
        print(f'menunggu... {i * 5} detik')
else:
    raise SystemExit('Belum siap setelah 15 menit:\\n' + open('/content/server.log').read()[-3000:])
"""),
        code("""
# 4. Alamat publik (Cloudflare tunnel) dan baris .env
import re
if not os.path.exists('/content/cloudflared'):
    urllib.request.urlretrieve('https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64', '/content/cloudflared')
    os.chmod('/content/cloudflared', 0o755)
tunnel = subprocess.Popen(['/content/cloudflared', 'tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:3900'],
                          stdout=open('/content/tunnel.log', 'w'), stderr=subprocess.STDOUT)
URL = None
for _ in range(60):
    time.sleep(2)
    found = re.search(r'https://[-a-z0-9]+\\.trycloudflare\\.com', open('/content/tunnel.log').read())
    if found:
        URL = found.group(0); break
if not URL:
    raise SystemExit('Tunnel gagal:\\n' + open('/content/tunnel.log').read()[-2000:])
time.sleep(8)  # the new address needs a few seconds before it answers
print('Salin ke backend/.env di laptop booth, lalu: php artisan config:clear && php artisan voic:voicestudio\\n')
print(f'VOICESTUDIO_URL={URL}')
print(f'VOICESTUDIO_API_KEY={KEY}')
print('VOIC_VOICESTUDIO_HRD=hrd')
print('VOIC_VOICESTUDIO_DOSEN=dosen_penguji')
print('VOIC_VOICESTUDIO_INVESTOR=investor')
"""),
        code("""
# 5. Tes satu kalimat lewat alamat publik, lalu dengarkan
from IPython.display import Audio, display
request = urllib.request.Request(f'{URL}/elevenlabs/v1/text-to-speech/hrd', method='POST',
    data=json.dumps({'text': 'Oke, honestly itu menarik. Coba ceritain lebih detail dong, gimana caranya?', 'language_code': 'id'}).encode(),
    headers={'Content-Type': 'application/json', 'xi-api-key': KEY})
started = time.time()
mp3 = urllib.request.urlopen(request, timeout=60).read()
print(f'{time.time() - started:.1f} detik (untuk telepon idealnya di bawah 3 detik)')
display(Audio(mp3, autoplay=False))
"""),
        code("""
# 6. Biarkan sel ini berjalan selama booth: menampilkan kalimat yang disuarakan, dan menjaga sesi tetap hidup
while True:
    time.sleep(60)
    if server.poll() is not None:
        print('Server berhenti, jalankan ulang notebook ini.'); print(open('/content/server.log').read()[-2000:]); break
    print(time.strftime('%H:%M'), '|', ' / '.join(open('/content/server.log').read().strip().splitlines()[-3:])[-300:])
"""),
    ]
    return {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {"accelerator": "GPU", "colab": {"provenance": [], "gpuType": "T4"},
                     "kernelspec": {"name": "python3", "display_name": "Python 3"}},
        "cells": cells,
    }


def main() -> None:
    with open(OUTPUT, "w", encoding="utf-8") as handle:
        json.dump(build(bundle()), handle, indent=1, ensure_ascii=False)
    print(f"{OUTPUT} ({os.path.getsize(OUTPUT) // 1024} KB)")


if __name__ == "__main__":
    main()
