import math
import os
import struct
import sys
import tempfile
import unittest
import wave

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import voice_engine  # noqa: E402


class PiperMp3Test(unittest.TestCase):
    def test_a_pitched_wav_becomes_a_much_smaller_mp3_of_the_same_length(self):
        folder = tempfile.mkdtemp()
        # Pitch shifting writes an unusual sample rate (seen: 23814 Hz), which MP3 does not know.
        rate = 23814
        with wave.open(os.path.join(folder, "tts_1.wav"), "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(rate)
            wav.writeframes(b"".join(struct.pack("<h", int(8000 * math.sin(i / 9))) for i in range(rate * 3)))
        wav_size = os.path.getsize(os.path.join(folder, "tts_1.wav"))

        name = voice_engine._compress_to_mp3(folder, "tts_1.wav")

        self.assertEqual("tts_1.mp3", name)
        self.assertFalse(os.path.exists(os.path.join(folder, "tts_1.wav")))
        self.assertLess(os.path.getsize(os.path.join(folder, name)), wav_size / 4)
        import av

        with av.open(os.path.join(folder, name)) as mp3:
            self.assertAlmostEqual(3.0, mp3.duration / 1e6, delta=0.15)

    def test_a_wav_that_cannot_be_read_is_kept_as_it_is(self):
        folder = tempfile.mkdtemp()
        with open(os.path.join(folder, "tts_2.wav"), "wb") as broken:
            broken.write(b"not a wav")

        self.assertEqual("tts_2.wav", voice_engine._compress_to_mp3(folder, "tts_2.wav"))
        self.assertTrue(os.path.exists(os.path.join(folder, "tts_2.wav")))
        self.assertFalse(os.path.exists(os.path.join(folder, "tts_2.mp3")))


if __name__ == "__main__":
    unittest.main()
