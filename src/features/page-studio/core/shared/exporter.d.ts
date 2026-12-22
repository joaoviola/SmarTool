// Types for the skill's exporter. The JavaScript beside this file is the skill's own, untouched.
export function preflight(
  html: string,
  options?: { tracking?: Record<string, unknown>; sourceHost?: string },
): { level: string; code: string; detail?: string }[];

export function buildSite(input: {
  html: string;
  assets?: Map<string, { type: string; body: Uint8Array | string }>;
  tracking?: Record<string, unknown>;
  /** Source text of site/runtime.js and site/conversions.mjs. */
  files?: { runtime: string; conversions: string };
  name?: string;
}): Record<string, string | Uint8Array>;

export function zipSite(site: Record<string, string | Uint8Array>): Uint8Array;

export const TRACKING_CHANNELS: string[];
export function readTracking(tracking?: Record<string, unknown>): {
  meta: { id: string; server?: boolean }[];
  tiktok: { id: string; server?: boolean }[];
  gtm: { id: string }[];
  ga4: { id: string }[];
  googleAds: { id: string; label?: string; event?: string }[];
  clarity: { id: string }[];
  custom: { name?: string; place?: string; code: string }[];
  verification: Record<string, string>;
  consent: "required" | "not-required";
  privacyUrl: string;
};
export function checkTracking(tracking?: Record<string, unknown>): string[];
