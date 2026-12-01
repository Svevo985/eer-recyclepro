// ============================================================
// LanguageContext.tsx — Lingua IT/EN con persistenza localStorage
// ============================================================

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { translations, type TranslationKey } from '../i18n/translations';

type Lang = 'it' | 'en';

interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const stored = localStorage.getItem('eer-lang');
    return (stored === 'it' || stored === 'en') ? stored : 'it';
  });

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem('eer-lang', l);
  }, []);

  const t = useCallback((key: TranslationKey) => {
    return translations[lang][key] ?? key;
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
