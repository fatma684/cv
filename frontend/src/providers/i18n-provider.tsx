'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import ar from '@/i18n/ar.json';
import de from '@/i18n/de.json';
import en from '@/i18n/en.json';
import fr from '@/i18n/fr.json';
import { LOCALES, Locale } from '@/i18n/types';

type Dictionary = typeof fr;

const DICTIONARIES: Record<Locale, Dictionary> = {
  fr,
  de,
  en,
  ar,
};

interface I18nContextValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  setLocale: (locale: Locale) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'fr',
  dir: 'ltr',
  setLocale: () => {},
  t: fr,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('fr');

  useEffect(() => {
    const saved = window.localStorage.getItem('careerpilot_locale') as Locale | null;
    if (saved && DICTIONARIES[saved]) {
      setLocaleState(saved);
    }
  }, []);

  const dir = LOCALES.find((l) => l.code === locale)?.dir ?? 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem('careerpilot_locale', next);
  };

  return (
    <I18nContext.Provider
      value={{
        locale,
        dir,
        setLocale,
        t: DICTIONARIES[locale],
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
