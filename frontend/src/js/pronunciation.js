// Pelafalan untuk suara browser dan suara HP (cadangan jika server tidak mengirim audio).
// Kamus dan aturannya sama dengan backend/ai_service/pronunciation.py: ubah di sana dan di sini bersamaan.
// Dipakai juga oleh aplikasi HP (mobile/react-native), jadi regex di sini tanpa lookbehind dan tanpa \p{...}
// (Hermes, mesin JavaScript di HP, tidak selalu mendukungnya).
import lexicon from '../../../backend/ai_service/pronunciation.json';

// "Rp 2,5 juta" -> "2,5 juta rupiah", also a range: "Rp 12-15 juta" -> "12-15 juta rupiah" (then "12 sampai 15").
const RUPIAH_UNIT = /\bRp\.?\s*(\d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?\s*(?:ribu|juta|miliar|triliun|thousand|million|billion|trillion))\b/gi;
const RUPIAH = /\bRp\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)(?![.,]?\d)/g;
// Hyphens the model writes in place of "-" (non-breaking, figure dash).
const HYPHENS = /[‐‑‒]/g;
// "12-15" / "2025–2026" -> "12 sampai 15": read as a range, not "dua belas strip lima belas".
// The leading group stands in for a lookbehind: start of text or a character that is not part of a word or number.
const RANGE = /(^|[^0-9A-Za-zÀ-ÿ_.,])(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)(?![0-9A-Za-zÀ-ÿ_-])/g;
const LETTER = '0-9A-Za-zÀ-ÿ_';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function table(words) {
    const keys = Object.keys(words).sort((a, b) => b.length - a.length);
    // Longest phrase first ("pitch deck" before "pitch"), whole words only, so "-nya" and "di-" stay attached.
    const pattern = new RegExp(`(^|[^${LETTER}])(${keys.map(escape).join('|')})(?![${LETTER}])`, 'gi');
    return { pattern, words: new Map(Object.entries(words).map(([k, v]) => [k.toLowerCase(), [k, v]])) };
}

// Browser and phone voices only speak Indonesian, like Piper: they use the "offline" spellings.
const TABLES = {
    en: table(lexicon.en),
    id: table({ ...lexicon.id, ...lexicon.id_offline }),
};

/** Teks yang diucapkan suara browser/HP untuk bahasa ini ('id' atau 'en'); teks di layar tidak berubah. */
export function speechText(text, language = 'id') {
    if (!text) return text;
    const { pattern, words } = TABLES[language === 'en' ? 'en' : 'id'];
    return text
        .replace(HYPHENS, '-')
        .replace(/(\d)\s+%/g, '$1%')
        .replace(RUPIAH_UNIT, (_, amount) => `${amount} rupiah`)
        .replace(RUPIAH, (_, amount) => `${amount.replace(/[.,]/g, '')} rupiah`)
        .replace(RANGE, (_, before, from, to) => `${before}${from}${language === 'en' ? ' to ' : ' sampai '}${to}`)
        .replace(pattern, (_, before, found) => before + respell(words, found));
}

function respell(words, found) {
    const [key, spoken] = words.get(found.toLowerCase());
    // Acronyms only when written in capitals: "IT" yes, "it" no.
    if (key === key.toUpperCase() && /[A-Za-z]/.test(key)) return found === key ? spoken : found;
    return found[0] !== found[0].toLowerCase() ? spoken[0].toUpperCase() + spoken.slice(1) : spoken;
}
