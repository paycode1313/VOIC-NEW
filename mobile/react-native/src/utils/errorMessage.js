const DEFAULT_MESSAGE = 'Tidak dapat terhubung ke server. Periksa koneksi internet, lalu coba lagi.';

/** Error dengan pesan teknis untuk log dan `userMessage` yang aman ditampilkan ke pengguna. */
export function createApiError(technicalMessage, userMessage = DEFAULT_MESSAGE) {
  const error = new Error(technicalMessage);
  error.userMessage = userMessage;
  return error;
}

/** Pesan untuk layar. Detail teknis (URL, status HTTP) hanya dicatat di konsol. */
export function userErrorMessage(err, context) {
  console.warn(`[VOIC] ${context}:`, err?.message || err);
  return err?.userMessage || DEFAULT_MESSAGE;
}
