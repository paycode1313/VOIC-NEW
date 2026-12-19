import * as Speech from 'expo-speech';

export const PERSONA_VOICE_PROFILES = {
  hrd: { key: 'hrd', wantFemale: true, pitch: 1.14, rate: 1.0 },
  wawancara: { key: 'hrd', wantFemale: true, pitch: 1.14, rate: 1.0 },
  interview: { key: 'hrd', wantFemale: true, pitch: 1.14, rate: 1.0 },
  dosen_penguji: { key: 'dosen_penguji', wantFemale: false, pitch: 0.7, rate: 0.86 },
  sidang: { key: 'dosen_penguji', wantFemale: false, pitch: 0.7, rate: 0.86 },
  investor: { key: 'investor', wantFemale: false, pitch: 0.92, rate: 1.12 },
  pitching: { key: 'investor', wantFemale: false, pitch: 0.92, rate: 1.12 },
  bisnis: { key: 'investor', wantFemale: false, pitch: 0.92, rate: 1.12 },
};

// Kata utuh saja: tanpa batas kata, "male" cocok dengan "female" dan "man" cocok dengan "Samantha".
// Bukan \b, karena "_" dihitung huruf oleh \b (nama suara Android: "...#male_1-local").
const wholeWord = (words) => new RegExp(`(?<![a-z])(?:${words})(?![a-z])`, 'i');

const FEMALE_HINTS = wholeWord(
  'gadis|damayanti|ava|zira|siti|putri|female|wanita|perempuan|woman|samantha|id-id-x-dfc|id-id-x-ida'
);
const DOSEN_MALE_HINTS = wholeWord('ardi|andika|brian|david|george|id-id-x-idd');
const INVESTOR_MALE_HINTS = wholeWord('andrew|bima|damar|bagus|daniel|alex|mark|ryan|id-id-x-ide');
const MALE_HINTS = wholeWord(
  'male|pria|laki|man|ardi|andika|brian|david|george|andrew|bima|damar|bagus|daniel|alex|mark|ryan'
);

/**
 * Memilih opsi suara TTS (voice identifier, pitch, rate) sesuai karakter persona
 * (HRD wanita, Dosen pria berwibawa, Investor pria energik) agar ketiganya tidak sama.
 */
export async function getPersonaSpeechOptions(roleOrModeKey = 'sidang', language = 'id') {
  const isEn = language === 'en';
  const langPrefix = isEn ? 'en' : 'id';
  const normalizedKey = String(roleOrModeKey || 'sidang').trim().toLowerCase();
  const profile =
    PERSONA_VOICE_PROFILES[normalizedKey] || PERSONA_VOICE_PROFILES.dosen_penguji;

  let chosenVoiceId;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const matching = (Array.isArray(voices) ? voices : []).filter((v) =>
      String(v.language || '')
        .toLowerCase()
        .startsWith(langPrefix)
    );

    const labelOf = (v) => `${v.name || ''} ${v.identifier || ''}`;

    if (profile.wantFemale) {
      chosenVoiceId = matching.find((v) => FEMALE_HINTS.test(labelOf(v)))?.identifier;
    } else {
      const isInvestor = profile.key === 'investor';
      const ownHints = isInvestor ? INVESTOR_MALE_HINTS : DOSEN_MALE_HINTS;
      const otherHints = isInvestor ? DOSEN_MALE_HINTS : INVESTOR_MALE_HINTS;
      const nonFemale = matching.filter((v) => !FEMALE_HINTS.test(labelOf(v)));
      const own = nonFemale.find((v) => ownHints.test(labelOf(v)));
      if (own) {
        chosenVoiceId = own.identifier;
      } else {
        // Tidak ada nama yang dikenal untuk persona ini: utamakan suara berlabel pria, lalu yang bukan wanita.
        // Suara milik penguji pria yang lain dihindari selama masih ada pilihan, supaya keduanya berbeda.
        const taken = nonFemale.find((v) => otherHints.test(labelOf(v)));
        const males = nonFemale.filter((v) => v === taken || MALE_HINTS.test(labelOf(v)));
        const pool = males.length ? males : nonFemale;
        const free = pool.filter((v) => v !== taken);
        const choices = free.length ? free : pool;
        const index = isInvestor && !taken && choices.length > 1 ? 1 : 0;
        chosenVoiceId = choices[index]?.identifier;
      }
    }
  } catch (e) {}

  return {
    language: isEn ? 'en-US' : 'id-ID',
    ...(chosenVoiceId ? { voice: chosenVoiceId } : {}),
    pitch: profile.pitch,
    rate: profile.rate,
  };
}
