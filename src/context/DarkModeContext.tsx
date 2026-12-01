import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// ============================================================
// DarkModeContext — Tema scuro/chiaro con persistenza
// ============================================================

const DARK_MODE_KEY = 'eer_dark_mode';

type DarkModeContextType = {
  dark: boolean;
  toggleDark: () => void;
};

const DarkModeContext = createContext<DarkModeContextType | null>(null);

export function DarkModeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(() => {
    // Inizializza dal localStorage o dal pref di sistema
    const stored = localStorage.getItem(DARK_MODE_KEY);
    if (stored) return stored === 'true';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Applica la classe 'dark' all'elemento <html>
  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(DARK_MODE_KEY, String(dark));
  }, [dark]);

  // Ascolta cambiamenti del pref di sistema se non è stato impostato manualmente
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      const stored = localStorage.getItem(DARK_MODE_KEY);
      if (!stored) {
        setDark(e.matches);
      }
    };
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  const toggleDark = useCallback(() => {
    setDark(prev => !prev);
  }, []);

  return (
    <DarkModeContext.Provider value={{ dark, toggleDark }}>
      {children}
    </DarkModeContext.Provider>
  );
}

export function useDarkMode() {
  const ctx = useContext(DarkModeContext);
  if (!ctx) throw new Error('useDarkMode must be used within DarkModeProvider');
  return ctx;
}
