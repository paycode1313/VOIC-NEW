import * as Speech from 'expo-speech';

export const PERSONA_VOICE_PROFILES = {
  hrd: { wantFemale: true, pitch: 1.08, rate: 0.98 },
  wawancara: { wantFemale: true, pitch: 1.08, rate: 0.98 },
  dosen_penguji: { wantFemale: false, pitch: 0.74, rate: 0.89 },
  sidang: { wantFemale: false, pitch: 0.74, rate: 0.89 },
  investor: { wantFemale: false, pitch: 0.86, rate: 1.08 },
  pitching: { wantFemale: false, pitch: 0.86, rate: 1.08 },
};

const MALE_HINTS =
  /(ardi|andika|bima|damar|bagus|brian|andrew|david|daniel|alex|george|mark|ryan|male|pria|man|id-id-x-idd|id-id-x-ide)/i;
const FEMALE_HINTS =
  /(gadis|ava|zira|siti|putri|female|wanita|woman|samantha|id-id-x-dfc|id-id-x-ida)/i;

/**
 * Memilih opsi suara TTS (voice identifier, pitch, rate) sesuai karakter persona
 * (HRD wanita, Dosen pria berwibawa, Investor pria energik).
 */
export async function getPersonaSpeechOptions(roleOrModeKey = 'sidang', language = 'id') {
  const isEn = language === 'en';
  const langPrefix = isEn ? 'en' : 'id';
  const profile =
    PERSONA_VOICE_PROFILES[roleOrModeKey] || PERSONA_VOICE_PROFILES.dosen_penguji;

  let chosenVoiceId;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const matching = (Array.isArray(voices) ? voices : []).filter((v) =>
      String(v.language || '')
        .toLowerCase()
        .startsWith(langPrefix)
    );

    const preferred = matching.find((v) => {
      const label = `${v.name || ''} ${v.identifier || ''}`;
      return profile.wantFemale ? FEMALE_HINTS.test(label) : MALE_HINTS.test(label);
    });

    if (preferred?.identifier) {
      chosenVoiceId = preferred.identifier;
    } else if (!profile.wantFemale && matching.length > 1) {
      // Jika tidak ada label gender eksplisit, hindari memilih suara wanita yang sama dengan HRD
      const nonFemale = matching.find((v) => {
        const label = `${v.name || ''} ${v.identifier || ''}`;
        return !FEMALE_HINTS.test(label);
      });
      chosenVoiceId = nonFemale?.identifier;
    }
  } catch (e) {}

  return {
    language: isEn ? 'en-US' : 'id-ID',
    ...(chosenVoiceId ? { voice: chosenVoiceId } : {}),
    pitch: profile.pitch,
    rate: profile.rate,
  };
}
