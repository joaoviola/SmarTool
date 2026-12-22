// Types for the parts of the skill's importer this app calls. The JavaScript beside this file
// is the skill's own, untouched; this only describes it, because the project compiles with
// `strict` and no `allowJs`.
export interface ImportOptions {
  browser: unknown;
  lang?: "pt" | "en";
  brief?: string;
  brand?: Record<string, unknown>;
  complete?: (prompt: string) => Promise<string>;
  code?: string;
  onStep?: (step: string) => void;
}

export interface ImportedPage {
  mode?: string;
  html?: string;
  assets?: Map<string, { type: string; body: Uint8Array | string }>;
  missing?: unknown[];
  report?: Record<string, unknown>;
  source?: { mode?: string; url?: string; permission?: unknown };
  fidelity?: { score: number; differences: unknown[] };
}

/** Paste a link: an allowed site gives an exact copy, any other public page is recreated. */
export function importLink(url: string, options: ImportOptions): Promise<ImportedPage>;
export function importPage(url: string, options: ImportOptions): Promise<ImportedPage>;
export function recreatePage(url: string, options: ImportOptions): Promise<ImportedPage>;
export function importFiles(
  files: Map<string, { type: string; body: Uint8Array | string }>,
  options: ImportOptions & { declaration: { ownsRights: boolean } },
): Promise<ImportedPage>;
export const FONT_SUGGESTIONS: Record<string, string[]>;
