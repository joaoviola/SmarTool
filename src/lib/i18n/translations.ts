import { en } from "./en";
import { pt, type TranslationKey } from "./pt";
import type { Language } from "./types";

export const translations: Record<Language, Record<TranslationKey, string>> = { pt, en };

export { pt };
export type { TranslationKey };
