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
  timeoutMs: 45000, // 45 detik: tandai bagian pending sebagai gagal
  pollIntervalMs: 3500, // interval cek pembaruan catatan dari server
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
    if (n > 0) return { label: t.statusImprove, tone: 'improve' };
    return { label: t.insufficientData, tone: 'neutral' };
  }

  if (key === 'fillers') {
    if (n === 0) return { label: t.statusGood, tone: 'good' };
    if (n <= METRIC_TARGETS.fillers.warnThreshold) return { label: t.statusOk, tone: 'ok' };
    return { label: t.statusImprove, tone: 'improve' };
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

/**
 * Mengubah daftar string feedback menjadi item terstruktur dengan kutipan singkat user (maks 15 kata)
 * atau label "Saran umum" bila tidak ada kutipan relevan.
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

    const matchedUserTurn = userMessages[idx] || userMessages[0] || null;
    const quoteText = matchedUserTurn?.message ? truncateWords(matchedUserTurn.message, 15) : '';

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
      quote: quoteText || '',
      suggestion: '',
      isGeneral: !quoteText,
      generalLabel: t.generalTipLabel,
    };
  });
}

/**
 * Mengekstrak maksimal 3 momen kunci dari percakapan.
 */
export function buildKeyMoments(transcript = [], answers = [], language = 'id') {
  const t = getStrings(language);
  const userTurns = transcript.filter((m) => m.sender === 'user' && String(m.message || '').trim().length > 0);

  if (userTurns.length > 0) {
    return userTurns.slice(0, 3).map((turn, idx) => {
      const wordCount = String(turn.message || '').trim().split(/\s+/).length;
      const isStrong = wordCount >= 14;
      return {
        id: `moment-${turn.id || idx}`,
        quote: truncateWords(turn.message, 15),
        label: isStrong ? t.momentStrong : t.momentImprove,
        tone: isStrong ? 'strong' : 'improve',
        timestamp: turn.timestamp || '',
      };
    });
  }

  return (Array.isArray(answers) ? answers : []).slice(0, 3).map((ans, idx) => {
    const isStrong = Number(ans.band || 0) >= 6.0;
    return {
      id: `ans-moment-${ans.message_id || idx}`,
      quote: truncateWords(ans.answer || '', 15),
      label: isStrong ? t.momentStrong : t.momentImprove,
      tone: isStrong ? 'strong' : 'improve',
      timestamp: '',
    };
  });
}

export function formatClockTimestamp(seconds = 0) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
