/**
 * Konfigurasi ambang sesi, target metrik, kamus bahasa (ID/EN), dan helper
 * pengolahan feedback untuk halaman Catatan Telepon.
 */

export const SHORT_SESSION_THRESHOLDS = {
  minDurationSeconds: 120, // < 2 menit
  minUserTurns: 4, // < 4 giliran bicara user
};

export const REPORT_LOADING_CONFIG = {
  slowWarningMs: 15000, // 15 detik: tampilkan peringatan "Agak lama ya, sebentar lagi"
  timeoutMs: 45000, // 45 detik: berhenti menunggu AI, tampilkan catatan dasar dari server
};

export const SECTION_STATUS = {
  Pending: 'pending',
  Ready: 'ready',
  Failed: 'failed',
  InsufficientData: 'insufficient_data',
};

export const METRIC_TARGETS = {
  turns: {
    idealMin: 4,
    idealLabel: { id: 'Min 4 giliran', en: 'Min 4 turns' },
  },
  words: {
    idealMin: 120,
    idealLabel: { id: 'Target 120+ kata', en: 'Target 120+ words' },
  },
  wpm: {
    idealMin: 110,
    idealMax: 150,
    idealLabel: { id: 'Target 110–150/mnt', en: 'Target 110–150/min' },
  },
  fillers: {
    idealMax: 0,
    warnThreshold: 3,
    idealLabel: { id: 'Target 0 (Bersih)', en: 'Target 0 (Clean)' },
  },
};

export const REPORT_STRINGS = {
  id: {
    headerTitle: 'Catatan telepon',
    insightTitle: 'Ringkasan sesi',
    insightSubtitle: 'Bukan nilai, cuma catatan dari obrolanmu tadi.',
    loadingText: 'Lagi nyusun catatanmu...',
    loadingProgress: '{done} dari {total} bagian selesai',
    loadingSlowWarning: 'Agak lama ya, sebentar lagi...',
    sectionComposing: 'Sedang disusun',
    sectionFailedTitle: 'Bagian ini gagal dimuat',
    sectionFailedSubtitle: 'Koneksi sempat terganggu atau waktu tunggu habis.',
    errorTitle: 'Catatan belum bisa dimuat',
    errorSubtitle: 'Periksa koneksi internetmu lalu coba muat ulang.',
    retry: 'Coba lagi',
    shortTitle: 'Sesinya masih singkat, jadi catatannya belum bisa dalam.',
    shortBody: 'Kamu baru berbicara sebentar. Coba ngobrol lebih lama, minimal 3 menit, supaya pola bicara dan saran perbaikannya lebih akurat.',
    shortTip1: 'Jawab pertanyaan dengan 2–3 kalimat lengkap dan beri satu contoh nyata.',
    shortTip2: 'Ceritakan situasi, tindakanmu, dan hasil akhirnya.',
    insufficientData: 'Data belum cukup',
    metricsTitle: 'Statistik bicara',
    turnsLabel: 'Giliran bicara',
    wordsLabel: 'Kata diucapkan',
    tempoLabel: 'Tempo',
    tempoUnit: 'kata/mnt',
    fillersLabel: 'Kata pengisi',
    fillerClean: 'Bersih',
    fillerTooltip: 'Kata pengisi seperti "eh", "hmm", atau "anu" yang muncul di tengah kalimat.',
    statusGood: 'Bagus',
    statusOk: 'Pas',
    statusImprove: 'Perlu naik',
    statusReduce: 'Perlu dikurangi',
    vsPrevious: 'vs sesi lalu',
    strengthsTitle: 'Yang udah oke',
    improvementsTitle: 'Yang perlu dilatih',
    generalTipLabel: 'Saran umum',
    keyMomentsTitle: 'Momen kunci',
    momentStrong: 'Kuat',
    momentImprove: 'Bisa lebih baik',
    viewTranscript: 'Lihat transkrip lengkap',
    transcriptTitle: 'Transkrip percakapan',
    transcriptEmpty: 'Transkrip percakapan belum tersedia untuk sesi ini.',
    speakerYou: 'Kamu',
    speakerCoach: 'AI Coach',
    nextTargetLabel: 'Target sesi berikutnya',
    defaultNextTarget: 'Coba akhiri ceritamu dengan hasil yang bisa diukur.',
    shortNextTarget: 'Coba ngobrol minimal 3 menit dengan jawaban 2–3 kalimat per giliran.',
    practiceAgain: 'Latihan lagi dengan skenario ini',
    tryOther: 'Coba skenario lain',
    backHome: 'Kembali ke beranda',
    shareTitle: 'Bagikan & link catatan',
    shareSubtitle: 'Simpan atau buka kembali catatan telepon ini kapan saja.',
    copyLink: 'Salin link',
    copied: 'Link tersalin',
    shareButton: 'Bagikan',
    openBrowser: 'Buka di browser',
    savePdf: 'Simpan sebagai PDF',
    showQr: 'Tampilkan QR Code',
    hideQr: 'Sembunyikan QR Code',
    unsavedTitle: 'Catatan belum tersimpan',
    unsavedMessage: 'Yakin ingin keluar sebelum catatan selesai disimpan?',
    cancel: 'Batal',
    confirmClose: 'Tetap keluar',
    minuteUnit: 'mnt',
    secondUnit: 'dtk',
  },
  en: {
    headerTitle: 'Call notes',
    insightTitle: 'Session summary',
    insightSubtitle: 'Not a grade, just notes from your conversation.',
    loadingText: 'Putting your notes together...',
    loadingProgress: '{done} of {total} sections ready',
    loadingSlowWarning: 'Taking a little longer, almost there...',
    sectionComposing: 'Composing',
    sectionFailedTitle: 'Could not load this section',
    sectionFailedSubtitle: 'Connection was interrupted or timed out.',
    errorTitle: 'Could not load notes',
    errorSubtitle: 'Check your connection and try again.',
    retry: 'Try again',
    shortTitle: 'The session was brief, so the notes cannot go deep yet.',
    shortBody: 'You only spoke for a short time. Try talking a bit longer, at least 3 minutes, for more accurate pacing and tailored feedback.',
    shortTip1: 'Answer each prompt with 2–3 full sentences and one concrete example.',
    shortTip2: 'Share the situation, what you did, and the outcome.',
    insufficientData: 'Not enough data',
    metricsTitle: 'Speaking stats',
    turnsLabel: 'Speaking turns',
    wordsLabel: 'Words spoken',
    tempoLabel: 'Pace',
    tempoUnit: 'wpm',
    fillersLabel: 'Filler words',
    fillerClean: 'Clean',
    fillerTooltip: 'Filler words like "um", "uh", or "like" used mid-sentence.',
    statusGood: 'Good',
    statusOk: 'On target',
    statusImprove: 'Needs boost',
    statusReduce: 'Cut down',
    vsPrevious: 'vs last session',
    strengthsTitle: 'What went well',
    improvementsTitle: 'What to practice',
    generalTipLabel: 'General tip',
    keyMomentsTitle: 'Key moments',
    momentStrong: 'Strong',
    momentImprove: 'Can be sharper',
    viewTranscript: 'View full transcript',
    transcriptTitle: 'Conversation transcript',
    transcriptEmpty: 'Transcript is not available for this session.',
    speakerYou: 'You',
    speakerCoach: 'AI Coach',
    nextTargetLabel: 'Next session target',
    defaultNextTarget: 'Try ending your story with a measurable result.',
    shortNextTarget: 'Aim for at least 3 minutes with 2–3 sentences per turn.',
    practiceAgain: 'Practice this scenario again',
    tryOther: 'Try another scenario',
    backHome: 'Back to home',
    shareTitle: 'Share & note link',
    shareSubtitle: 'Save or revisit these call notes anytime.',
    copyLink: 'Copy link',
    copied: 'Link copied',
    shareButton: 'Share',
    openBrowser: 'Open in browser',
    savePdf: 'Save as PDF',
    showQr: 'Show QR Code',
    hideQr: 'Hide QR Code',
    unsavedTitle: 'Notes not saved yet',
    unsavedMessage: 'Are you sure you want to leave before your notes finish saving?',
    cancel: 'Stay',
    confirmClose: 'Leave anyway',
    minuteUnit: 'min',
    secondUnit: 'sec',
  },
};

export function getStrings(language = 'id') {
  return language === 'en' ? REPORT_STRINGS.en : REPORT_STRINGS.id;
}

export function isShortSession(durationSeconds = 0, userTurns = 0) {
  return (
    Number(durationSeconds || 0) < SHORT_SESSION_THRESHOLDS.minDurationSeconds ||
    Number(userTurns || 0) < SHORT_SESSION_THRESHOLDS.minUserTurns
  );
}

export function evaluateMetricStatus(key, value, language = 'id') {
  const t = getStrings(language);
  const n = Number(value || 0);

  if (key === 'turns') {
    if (n >= 6) return { label: t.statusGood, tone: 'good' };
    if (n >= METRIC_TARGETS.turns.idealMin) return { label: t.statusOk, tone: 'ok' };
    return { label: t.statusImprove, tone: 'improve' };
  }

  if (key === 'words') {
    if (n >= 180) return { label: t.statusGood, tone: 'good' };
    if (n >= METRIC_TARGETS.words.idealMin) return { label: t.statusOk, tone: 'ok' };
    return { label: t.statusImprove, tone: 'improve' };
  }

  if (key === 'wpm') {
    if (n >= METRIC_TARGETS.wpm.idealMin && n <= METRIC_TARGETS.wpm.idealMax) {
      return { label: t.statusOk, tone: 'ok' };
    }
    if (n > METRIC_TARGETS.wpm.idealMax) return { label: t.statusReduce, tone: 'reduce' };
    if (n > 0) return { label: t.statusImprove, tone: 'improve' };
    return { label: t.insufficientData, tone: 'neutral' };
  }

  if (key === 'fillers') {
    if (n === 0) return { label: t.statusGood, tone: 'good' };
    if (n <= METRIC_TARGETS.fillers.warnThreshold) return { label: t.statusOk, tone: 'ok' };
    return { label: t.statusReduce, tone: 'reduce' };
  }

  return { label: t.statusOk, tone: 'ok' };
}

/**
 * Memeriksa apakah teks feedback terdeteksi berbahasa lain dari bahasa sesi.
 */
export function isLanguageMismatch(text = '', expectedLang = 'id') {
  const lower = String(text || '').toLowerCase();
  if (!lower) return false;

  const idMarkers = /\b(kamu|yang|dengan|untuk|tidak|sudah|bisa|coba|ceritamu|karena|kalimat)\b/;
  const enMarkers = /\b(you|your|with|for|that|this|could|should|sentence|story|because)\b/;

  if (expectedLang === 'en') {
    return idMarkers.test(lower) && !enMarkers.test(lower);
  }
  return enMarkers.test(lower) && !idMarkers.test(lower);
}

const truncateWords = (text = '', maxWords = 15) => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return `${words.slice(0, maxWords).join(' ')}…`;
};

const QUOTE_MAX_WORDS = 15;
const MOMENT_MAX_WORDS = 25;
const MAX_KEY_MOMENTS = 3;
const STRONG_ANSWER_BAND = 6;

// Kata yang tidak menunjukkan topik: kata sambung, sapaan, dan istilah khas catatan pelatih.
const QUOTE_STOPWORDS = new Set(
  (
    'ada adalah agar aja akan aku anda antara apa atau bagaimana bagus bahwa baik banget banyak bagi begitu belum berapa ' +
    'biar biasa biasanya bikin bisa boleh buat bukan cara cerita ceritakan ceritamu coba contoh contohnya cukup cuma dalam dan ' +
    'dapat dari dengan detail di dia dong dulu enak enggak gak gimana gini gitu hal hanya harus hasil ini itu jadi jawab jawaban ' +
    'jawabanmu jelas jelaskan jika juga kalau kalimat kali kamu kan kasih karena kata kayak ke kemudian kita konkret kok kurang ' +
    'lagi lain langkah langsung lebih lewat mana masih mau melalui membuat memakai memang menjadi menjelaskan menurut menyebut ' +
    'merasa misal misalkan misalnya mulai nah nanti nggak nyata oke orang pada paling pakai pas pasti penting pernah poin saat ' +
    'saja sama sambil sampai sangat satu saya sebagai sebelum sebut sebutkan sedang sedikit sehingga selalu semua seperti serta ' +
    'sesuatu setelah siapa sih singkat spesifik suatu sudah supaya tadi tambah tambahkan tanpa tapi telepon tentang terus tetap ' +
    'tidak tiga tunjukkan tutup udah untuk utama waktu walau ya yaitu yang ' +
    'about also and answer are because but can clear clearly close could did does example first for from give had has have how ' +
    'into its just like main make more next not one open out point really result results said sentence should show some specific ' +
    'story talk tell than that the their them then there they thing think this try use used very was well were what when where ' +
    'which while will with would you your ' +
    'am an as at be by do go he if in is it me my no of on or so to up us we ga yg tau deh nih tuh loh'
  ).split(' ')
);

const topicWords = (text = '') =>
  String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9\u00c0-\u024f]+/)
    .map((word) => (word.length > 5 ? word.replace(/nya$/, '') : word))
    .filter((word) => word.length >= 2 && !/^\d$/.test(word) && !QUOTE_STOPWORDS.has(word));

/**
 * Mencari ucapan user yang memang membahas isi sebuah poin catatan, lalu mengambil potongannya.
 * Kata yang jarang muncul di percakapan (mis. nama alat) lebih menentukan daripada kata yang ada di mana-mana.
 * Mengembalikan null bila tidak ada yang cukup cocok: lebih baik tanpa kutipan daripada kutipan yang tidak nyambung.
 */
export function findRelatedQuote(observation = '', userMessages = [], maxWords = QUOTE_MAX_WORDS) {
  // Contoh kalimat dalam tanda kutip adalah usulan pelatih, bukan ucapan user.
  const wanted = new Set(topicWords(String(observation || '').replace(/[“"][^”"]*[”"]/g, ' ')));
  const turns = userMessages.map((turn) => String(turn?.message || '').trim());
  const turnWords = turns.map((text) => new Set(topicWords(text)));

  const weight = {};
  wanted.forEach((word) => {
    const usedIn = turnWords.filter((words) => words.has(word)).length;
    if (usedIn > 0) weight[word] = 1 / usedIn;
  });

  let best = { index: -1, score: 0 };
  turnWords.forEach((words, index) => {
    const matched = Object.keys(weight).filter((word) => words.has(word));
    const score = matched.reduce((sum, word) => sum + weight[word], 0);
    if (matched.length >= 2 && score >= 1 && score > best.score) {
      best = { index, score };
    }
  });
  if (best.index < 0) return null;

  // Potongan yang memuat kata cocok terbanyak; bila seri, utamakan yang mulai di awal kalimat.
  const words = turns[best.index].split(/\s+/);
  let start = 0;
  let bestWindow = -1;
  for (let i = 0; i <= Math.max(0, words.length - maxWords); i += 1) {
    const inWindow = new Set(topicWords(words.slice(i, i + maxWords).join(' ')));
    const startsClause = i === 0 || /[.,;:?!]$/.test(words[i - 1]);
    const score =
      Object.keys(weight).reduce((sum, word) => sum + (inWindow.has(word) ? weight[word] : 0), 0) +
      (startsClause ? 0.01 : 0);
    if (score > bestWindow) {
      bestWindow = score;
      start = i;
    }
  }
  const end = start + maxWords;
  return {
    turnIndex: best.index,
    quote: `${start > 0 ? '…' : ''}${words.slice(start, end).join(' ')}${end < words.length ? '…' : ''}`,
  };
}

/**
 * Mengubah daftar string feedback menjadi item terstruktur dengan kutipan singkat user (maks 15 kata).
 * Kutipan hanya ada bila nyambung dengan poinnya; saran tanpa kutipan diberi label "Saran umum".
 */
export function buildStructuredFeedback(rawItems = [], userMessages = [], kind = 'strength', language = 'id') {
  const t = getStrings(language);
  const fallbackPool =
    kind === 'strength'
      ? language === 'en'
        ? [
            'You kept the conversation flowing naturally.',
            'Your main ideas came across clearly.',
          ]
        : [
            'Kamu menjaga alur obrolan tetap mengalir.',
            'Poin utamamu tersampaikan dengan jelas.',
          ]
      : language === 'en'
        ? [
            'Try opening with your main point in the first sentence.',
            'Close your story with a concrete, measurable outcome.',
          ]
        : [
            'Coba buka jawaban dengan poin utama di kalimat pertama.',
            'Tutup ceritamu dengan hasil yang bisa diukur.',
          ];

  const items = (Array.isArray(rawItems) ? rawItems : []).slice(0, 3);

  return items.map((item, idx) => {
    const rawText = typeof item === 'string' ? item : item?.observation || item?.text || '';
    const safeObservation = isLanguageMismatch(rawText, language)
      ? fallbackPool[idx % fallbackPool.length]
      : rawText;

    const quoteText = findRelatedQuote(safeObservation, userMessages)?.quote || '';

    if (kind === 'improvement' && quoteText) {
      return {
        id: `${kind}-${idx}`,
        observation: safeObservation,
        quote: quoteText,
        suggestion:
          language === 'en'
            ? `You said "${quoteText}" — try tightening it with a clear result.`
            : `Kamu bilang "${quoteText}" — coba rapikan dengan hasil yang lebih jelas.`,
        isGeneral: false,
      };
    }

    return {
      id: `${kind}-${idx}`,
      observation: safeObservation,
      quote: quoteText,
      suggestion: '',
      isGeneral: kind === 'improvement',
      generalLabel: t.generalTipLabel,
    };
  });
}

/**
 * Maksimal 3 momen kunci, urut waktu. Labelnya mengikuti penilaian yang sudah ada, bukan panjang jawaban:
 * - ujian: nilai tiap jawaban;
 * - telepon latihan: jawaban yang dibahas di catatan ("udah oke" = Kuat, "perlu dilatih" = Bisa lebih baik).
 * Kosong bila tidak ada jawaban yang bisa ditunjuk, supaya tidak ada label yang asal.
 */
export function buildKeyMoments({
  strengths = [],
  improvements = [],
  userMessages = [],
  answers = [],
  language = 'id',
} = {}) {
  const t = getStrings(language);
  const toMoment = (id, order, isStrong, quote, timestamp) => ({
    id: `moment-${id}`,
    order,
    quote,
    label: isStrong ? t.momentStrong : t.momentImprove,
    tone: isStrong ? 'strong' : 'improve',
    timestamp: timestamp || '',
  });
  const inOrder = (moments) => moments.sort((a, b) => a.order - b.order);

  const scored = (Array.isArray(answers) ? answers : [])
    .map((ans, order) => ({ ...ans, order, band: Number(ans.band || 0) }))
    .filter((ans) => String(ans.answer || '').trim());
  if (scored.length > 0) {
    const byBand = [...scored].sort((a, b) => b.band - a.band);
    const strong = byBand.filter((ans) => ans.band >= STRONG_ANSWER_BAND).slice(0, 2);
    const weak = byBand
      .filter((ans) => ans.band < STRONG_ANSWER_BAND)
      .slice(-(MAX_KEY_MOMENTS - strong.length));
    return inOrder(
      [...strong, ...weak].map((ans) =>
        toMoment(
          ans.message_id || ans.order,
          ans.order,
          ans.band >= STRONG_ANSWER_BAND,
          truncateWords(ans.answer, MOMENT_MAX_WORDS),
          userMessages.find((turn) => turn.id === ans.message_id)?.timestamp
        )
      )
    );
  }

  const usedTurns = new Set();
  const fromNotes = (items, isStrong) =>
    items.reduce((found, item) => {
      const related = findRelatedQuote(item.observation, userMessages, MOMENT_MAX_WORDS);
      if (related && !usedTurns.has(related.turnIndex)) {
        usedTurns.add(related.turnIndex);
        const turn = userMessages[related.turnIndex];
        found.push(toMoment(turn.id ?? related.turnIndex, related.turnIndex, isStrong, related.quote, turn.timestamp));
      }
      return found;
    }, []);

  const strong = fromNotes(strengths, true);
  const improve = fromNotes(improvements, false);
  // Sisakan satu tempat untuk hal yang perlu dilatih, kalau ada.
  return inOrder([...strong.slice(0, MAX_KEY_MOMENTS - Math.min(improve.length, 1)), ...improve].slice(0, MAX_KEY_MOMENTS));
}

export function formatClockTimestamp(seconds = 0) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
