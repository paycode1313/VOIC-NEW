import { Alert, Platform } from 'react-native';

/**
 * Menampilkan dialog informasi lintas platform.
 * `Alert.alert` tidak memunculkan dialog di react-native-web, jadi fallback ke `window.alert`.
 */
export const showAlert = (title, message = '') => {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      const text = title && message ? `${title}\n\n${message}` : title || message || '';
      window.alert(text);
    }
    return;
  }

  Alert.alert(title || 'Informasi', message || '');
};
