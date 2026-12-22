import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { LanguageContext } from "./language-context-object";
import { pt, translations, type TranslationKey } from "./translations";
import { isLanguage, type Language } from "./types";

export const LANGUAGE_STORAGE_KEY = "smartmind-language";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("pt");

  useEffect(() => {
    try {
      const storedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isLanguage(storedLanguage)) {
        setLanguageState(storedLanguage);
      }
    } catch {
      // Storage can be unavailable in private browsing; Portuguese remains the fallback.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((nextLanguage: Language) => {
    setLanguageState(nextLanguage);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
    } catch {
      // The in-memory choice still works when persistent storage is unavailable.
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey) => translations[language][key] ?? pt[key],
    [language],
  );

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return context;
}

export function useLocalizedDocumentTitle(key: TranslationKey) {
  const { t } = useI18n();

  useEffect(() => {
    document.title = t(key);
  }, [key, t]);
}
