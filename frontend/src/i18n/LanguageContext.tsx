import React, { createContext, useContext, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from './index';
import { translations, Language } from './translations';
import { api, getAccessToken } from '../services/api';

interface LangContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  t: (typeof translations)['en'];
  tr: (key: string, fallback?: string, options?: Record<string, any>) => string;
}

const LanguageContext = createContext<LangContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t: i18nT } = useTranslation();
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('ss_lang');
    return saved === 'hi' ? 'hi' : 'en';
  });

  useEffect(() => {
    localStorage.setItem('ss_lang', lang);
    document.documentElement.lang = lang;
    i18n.changeLanguage(lang);
  }, [lang]);

  const setLang = (l: Language) => {
    setLangState(l);
    if (getAccessToken()) {
      api.patch('/auth/preferences', { preferredLanguage: l }).catch(() => {});
    }
  };
  const toggleLang = () => setLang(lang === 'en' ? 'hi' : 'en');

  const tr = (key: string, fallback?: string, options?: Record<string, any>) => {
    const val = i18nT(key, { defaultValue: fallback || key, ...(options || {}) });
    return typeof val === 'string' ? val : fallback || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t: translations[lang] as any, tr }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
