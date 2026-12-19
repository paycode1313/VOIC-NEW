"""Male examiners never get Piper's female voice; one failed online sentence does not mute the online voice.
Run: python -m unittest discover -s tests"""

import asyncio
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import voice_engine  # noqa: E402


class VoiceGenderTest(unittest.TestCase):
    def setUp(self):
        voice_engine._edge_down_until = 0.0
        voice_engine._edge_fail_streak = 0

    def run_synth(self, role, prefer=None, edge=None):
        with mock.patch.object(voice_engine, "synthesize_piper", return_value="piper.wav") as piper, \
                mock.patch.object(voice_engine, "synthesize_edge", new=mock.AsyncMock(return_value=edge)):
            result = asyncio.run(voice_engine.synthesize("Halo, apa kabar?", role, "id", "/tmp", prefer=prefer))
        return result, piper.called

    def test_male_examiner_without_online_voice_gets_no_audio_instead_of_the_female_piper_voice(self):
        for role in ("dosen_penguji", "investor"):
            for prefer in ("edge", "piper", None):
                self.assertEqual(self.run_synth(role, prefer, edge=None), (None, False))

    def test_male_examiner_uses_the_online_voice_even_in_offline_mode(self):
        self.assertEqual(self.run_synth("dosen_penguji", "piper", edge="brian.mp3"), ("brian.mp3", False))

    def test_hr_recruiter_still_falls_back_to_piper(self):
        self.assertEqual(self.run_synth("hrd", "edge", edge=None), ("piper.wav", True))

    def test_mode_names_get_the_voice_of_their_examiner(self):
        for alias, role in (("wawancara", "hrd"), ("Sidang", "dosen_penguji"), (" pitching ", "investor"), (None, "hrd")):
            self.assertEqual(voice_engine.normalize_role(alias), role)
        self.assertEqual(self.run_synth("sidang", "piper", edge=None), (None, False))

    def test_each_examiner_has_an_own_online_voice(self):
        for voices in voice_engine.EDGE_VOICES.values():
            self.assertEqual(set(voices), {"hrd", "dosen_penguji", "investor"})
            self.assertEqual(len({voice for voice, _, _ in voices.values()}), 3)

    def test_one_failed_sentence_does_not_mute_the_online_voice(self):
        async def fail(*args, **kwargs):
            raise RuntimeError("NoAudioReceived")

        with mock.patch.object(voice_engine, "_hedged", new=fail), \
                mock.patch.dict(sys.modules, {"edge_tts": mock.MagicMock()}):
            asyncio.run(voice_engine.synthesize_edge("Halo.", "investor", "id", "/tmp"))
            self.assertTrue(voice_engine.edge_online())
            for _ in range(voice_engine.EDGE_FAILS_BEFORE_COOLDOWN - 1):
                asyncio.run(voice_engine.synthesize_edge("Halo.", "investor", "id", "/tmp"))
            self.assertFalse(voice_engine.edge_online())


if __name__ == "__main__":
    unittest.main()
