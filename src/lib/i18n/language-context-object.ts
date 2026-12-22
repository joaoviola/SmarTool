import { createContext } from "react";

import type { TranslationKey } from "./translations";
import type { Language } from "./types";

export interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
}

/**
 * The context object lives alone, in a module that exports no component.
 * React Fast Refresh re-executes a module when one of its components changes; if
 * `createContext` lived beside `I18nProvider`, every edit minted a brand new context while
 * already-mounted consumers kept the old one, and they threw
 * "useI18n must be used within I18nProvider" until a full reload.
 */
export const LanguageContext = createContext<LanguageContextValue | null>(null);
