"""Unit tests for the spoken-text pronunciation fixes. Run: python -m unittest discover -s tests"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from pronunciation import LEXICON, offline_speech_text, speech_text  # noqa: E402


class OnlineVoiceTest(unittest.TestCase):
    """speech_text() feeds the multilingual online voices (Ava, Brian, Andrew)."""

    def test_words_the_online_voice_says_the_indonesian_way_are_respelled(self):
        # Heard on 18 Dec 2026: Ava and Brian said "basikali" in an Indonesian sentence.
        self.assertEqual(speech_text("Oke jadi basically gitu.", "id"), "Okei jadi beisikli gitu.")
        self.assertEqual(speech_text("Feedback-nya exactly itu, anyway.", "id"), "Fidbek-nya egsektli itu, eniwei.")

    def test_words_the_online_voice_already_says_well_stay(self):
        self.assertEqual(speech_text("Honestly, skill frontend kamu oke.", "id"), "Honestly, skill frontend kamu okei.")
        self.assertEqual(speech_text("Deadline-nya mepet, by the way.", "id"), "Deadline-nya mepet, by the way.")


class OmniVoiceTest(unittest.TestCase):
    """speech_text(..., "omnivoice") feeds OmniVoice (recorded lines, the VoiceStudio server)."""

    def test_english_words_stay_as_written(self):
        # 19 Dec 2026: OmniVoice read "beisikli" as "berisikli", but "basically" (and actually, honestly,
        # challenge, feedback, literally) as written came back right from Whisper.
        self.assertEqual(speech_text("Penelitianmu basically tentang apa?", "id", "omnivoice"), "Penelitianmu basically tentang apa?")
        self.assertEqual(speech_text("Feedback-nya exactly itu, anyway.", "id", "omnivoice"), "Feedback-nya exactly itu, anyway.")

    def test_abbreviations_numbers_and_standard_spellings_still_apply(self):
        self.assertEqual(speech_text("Pakai AI, dll. Ada resiko Rp 5.000.000 untuk 12-15 orang.", "id", "omnivoice"),
                         "Pakai ei ai, dan lain-lain. Ada risiko 5000000 rupiah untuk 12 sampai 15 orang.")


class OfflineVoiceTest(unittest.TestCase):
    """offline_speech_text() feeds the Indonesian-only voices (Piper, browser id-ID voice, phone voice)."""

    def test_english_words_are_respelled_for_the_indonesian_voice(self):
        self.assertEqual(offline_speech_text("Feedback dari user online", "id"), "Fidbek dari yuser onlain")
        self.assertEqual(offline_speech_text("Deadline-nya mepet, by the way.", "id"), "Dedlain-nya mepet, bai de wei.")
        # Piper said "fire and no good" for "fair enough" before.
        self.assertEqual(offline_speech_text("Oke, fair enough, which is bagus.", "id"), "Okei, fer inaf, wic is bagus.")

    def test_longest_phrase_wins_and_suffixes_stay(self):
        self.assertEqual(offline_speech_text("Tunjukkan pitch deck-nya", "id"), "Tunjukkan pic dek-nya")
        self.assertEqual(offline_speech_text("aplikasinya di-deploy ke cloud", "id"), "aplikasinya di-diploi ke klaud")

    def test_only_whole_words(self):
        self.assertEqual(offline_speech_text("encoding dan onlinenya", "id"), "encoding dan onlinenya")


class BothVoicesTest(unittest.TestCase):
    """The "id" part of the lexicon applies to every voice."""

    def test_acronyms_only_when_written_in_capitals(self):
        for voice in ("online", "offline"):
            self.assertEqual(speech_text("Divisi IT dan AI, kirim CV", "id", voice), "Divisi ai ti dan ei ai, kirim si fi")
            self.assertEqual(speech_text("pantai it", "id", voice), "pantai it")
        self.assertEqual(speech_text("Desain UI/UX", "id"), "Desain yu ai yu eks")

    def test_nonstandard_spellings_are_spoken_the_kbbi_way(self):
        self.assertEqual(speech_text("Resiko dari praktek ini, silahkan analisa", "id"), "Risiko dari praktik ini, silakan analisis")
        self.assertEqual(offline_speech_text("Ijin di jaman sekarang", "id"), "Izin di zaman sekarang")

    def test_indonesian_acronyms_and_ampersand(self):
        self.assertEqual(speech_text("Target KPI untuk UMKM", "id"), "Target ka pe i untuk u em ka em")
        self.assertEqual(speech_text("Admin & Keuangan, sesi Q&A", "id"), "Admin dan Keuangan, sesi kiu en ei")

    def test_casual_sounds_are_spoken_naturally(self):
        # Piper reads "oke" with a schwa and spells "Hmm" letter by letter.
        self.assertEqual(offline_speech_text("Hmm, oke, relate banget", "id"), "Hemm, okei, rileit banget")

    def test_rupiah_and_abbreviations(self):
        self.assertEqual(speech_text("Modal Rp 5.000.000 dll.", "id"), "Modal 5000000 rupiah dan lain-lain.")
        self.assertEqual(speech_text("Omzet Rp2,5 juta per bulan", "id"), "Omzet 2,5 juta rupiah per bulan")

    def test_ranges_are_spoken_as_ranges(self):
        # Seen live: the coach suggested "Rp 12-15 juta", the voice said "12 rupiah-15 juta".
        self.assertEqual(speech_text("Gaji Rp 12-15 juta per bulan", "id"), "Gaji 12 sampai 15 juta rupiah per bulan")
        self.assertEqual(speech_text("kisaran 12‑15 juta, 2025–2026", "id"), "kisaran 12 sampai 15 juta, 2025 sampai 2026")
        self.assertEqual(speech_text("latensi turun 30 %", "id"), "latensi turun 30%")
        # Words keep their hyphen (the model sometimes writes a non-breaking one).
        self.assertEqual(speech_text("pakai time‑boxing dan e-commerce", "id"), "pakai time-boxing dan e-commerce")


class EnglishTest(unittest.TestCase):
    def test_indonesian_terms_and_rupiah(self):
        self.assertEqual(speech_text("Pak Budi asks about your skripsi.", "en"), "Pahk Budi asks about your skrip-see.")
        self.assertEqual(speech_text("We raised Rp 1.500.000 so far", "en"), "We raised 1500000 rupiah so far")
        self.assertEqual(speech_text("Somewhere around Rp 12-15 juta, 3-5 years", "en"), "Somewhere around 12 to 15 juta rupiah, 3 to 5 years")

    def test_indonesian_respellings_do_not_leak_into_english(self):
        for voice in ("online", "offline"):
            self.assertEqual(speech_text("Basically, my online feedback.", "en", voice), "Basically, my online feedback.")


class LexiconTest(unittest.TestCase):
    def test_every_language_has_entries_and_no_empty_spellings(self):
        self.assertEqual(set(LEXICON), {"id", "id_online", "id_offline", "en"})
        for words in LEXICON.values():
            for key, spoken in words.items():
                self.assertTrue(key.strip() and spoken.strip(), key)
                self.assertNotIn("é", spoken, f"{key}: Piper ignores é")


if __name__ == "__main__":
    unittest.main()
