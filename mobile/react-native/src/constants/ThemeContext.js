import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { darkColors, lightColors } from './theme';

const STORAGE_KEY = 'voic_theme_preference';
const PREFERENCES = ['system', 'light', 'dark'];

const readStoredPreference = () => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (PREFERENCES.includes(saved)) {
        return saved;
      }
    }
  } catch (e) {}
  return 'dark';
};

const writeStoredPreference = (value) => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, value);
    }
  } catch (e) {}
};

const ThemeContext = createContext({
  colors: darkColors,
  mode: 'dark',
  isDark: true,
  preference: 'dark',
  setPreference: () => {},
});

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState(readStoredPreference);

  const setPreference = useCallback((value) => {
    if (!PREFERENCES.includes(value)) {
      return;
    }
    setPreferenceState(value);
    writeStoredPreference(value);
  }, []);

  const mode = preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;

  const value = useMemo(
    () => ({
      colors: mode === 'light' ? lightColors : darkColors,
      mode,
      isDark: mode === 'dark',
      preference,
      setPreference,
    }),
    [mode, preference, setPreference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
