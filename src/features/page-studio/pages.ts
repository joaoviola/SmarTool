import { z } from "zod";

/**
 * A page in the studio, as the interface reads it. The heavy parts — the HTML and the pictures —
 * are only loaded when a page is opened; the list carries just enough to draw a card.
 */

export const MAX_PAGE_NAME = 160;
export const MAX_PAGES_LIST = 60;
/** Pictures and fonts travel as base64 inside the row, so the whole page saves in one request. */
export const MAX_ASSET_BYTES = 8 * 1024 * 1024;

export const IMPORT_MODES = ["verified", "files", "recreated", "screenshot"] as const;
export type ImportMode = (typeof IMPORT_MODES)[number];

export const assetSchema = z.object({
  path: z.string(),
  type: z.string().default("application/octet-stream"),
  size: z.number().int().nonnegative().default(0),
  body: z.string().default(""),
});
export type PageAsset = z.infer<typeof assetSchema>;

const fidelitySchema = z
  .object({
    score: z.number().catch(0),
    differences: z.array(z.unknown()).default([]),
  })
  .transform((value) => ({ score: value.score, differences: value.differences.length }));

export const sourceSchema = z.object({
  mode: z.enum(IMPORT_MODES).catch("recreated"),
  url: z.string().default(""),
  /** Only an exact copy has one: it is the proof the site allowed it. */
  permission: z.unknown().optional(),
});

export const reportSchema = z.object({
  fidelity: fidelitySchema.nullable().default(null),
  /** Things the import could not bring across, named so the owner can fix them. */
  notes: z.array(z.string()).default([]),
  missingImages: z.number().int().nonnegative().default(0),
  locked: z.number().int().nonnegative().default(0),
});
export type PageReport = z.infer<typeof reportSchema>;

/**
 * The pixels of one page, in the shape the core's `readTracking` understands. Every channel is a
 * list, so an account can carry as many pixels as it needs.
 */
const pixelSchema = z.object({
  id: z.string().default(""),
  name: z.string().default(""),
  server: z.boolean().default(false),
});
const customSchema = z.object({
  name: z.string().default(""),
  place: z.enum(["head", "body"]).catch("head"),
  code: z.string().default(""),
});

/** Google Ads needs the conversion's own label and the event that fires it, not just the id. */
const adsSchema = z.object({
  id: z.string().default(""),
  label: z.string().default(""),
  event: z.string().default("Lead"),
});

export const trackingSchema = z.object({
  meta: z.array(pixelSchema).default([]),
  tiktok: z.array(pixelSchema).default([]),
  gtm: z.array(pixelSchema).default([]),
  ga4: z.array(pixelSchema).default([]),
  clarity: z.array(pixelSchema).default([]),
  googleAds: z.array(adsSchema).default([]),
  custom: z.array(customSchema).default([]),
  /**
   * What the button click counts as. The owner knows whether that button sells, books or
   * collects a lead; guessing it for them puts the wrong event in their ad account and the
   * platform optimises for the wrong thing.
   */
  clickEvent: z
    .enum([
      "none",
      "PageView",
      "ViewContent",
      "Purchase",
      "Lead",
      "CompleteRegistration",
      "AddToCart",
      "InitiateCheckout",
      "Contact",
      "Schedule",
      "Subscribe",
    ])
    .catch("none"),
  consent: z.enum(["required", "not-required"]).catch("required"),
  privacyUrl: z.string().default(""),
});

export type PageTracking = z.infer<typeof trackingSchema>;

export const EMPTY_TRACKING: PageTracking = {
  meta: [],
  tiktok: [],
  gtm: [],
  ga4: [],
  clarity: [],
  googleAds: [],
  custom: [],
  clickEvent: "none",
  consent: "required",
  privacyUrl: "",
};

/** Stored JSON in, a usable panel out; an older or damaged shape falls back to empty. */
export function parseTracking(value: unknown): PageTracking {
  const parsed = trackingSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : EMPTY_TRACKING;
}

export type StudioPageSummary = {
  id: string;
  name: string;
  mode: ImportMode;
  url: string;
  fidelity: number | null;
  updatedAt: string;
};

export type StudioPage = StudioPageSummary & {
  html: string;
  assets: PageAsset[];
  report: PageReport;
  tracking: PageTracking;
  revision: number;
};

/** Stored JSON in, usable values out. A damaged field falls back instead of throwing. */
export function parseSource(value: unknown) {
  const parsed = sourceSchema.safeParse(value);
  return parsed.success ? parsed.data : { mode: "recreated" as ImportMode, url: "" };
}

export function parseReport(value: unknown): PageReport {
  const parsed = reportSchema.safeParse(value);
  return parsed.success ? parsed.data : { fidelity: null, notes: [], missingImages: 0, locked: 0 };
}

export function parseAssets(value: unknown): PageAsset[] {
  if (!Array.isArray(value)) return [];
  const assets: PageAsset[] = [];
  for (const entry of value) {
    const parsed = assetSchema.safeParse(entry);
    if (parsed.success) assets.push(parsed.data);
  }
  return assets;
}

/** What the owner is looking at, said plainly — the skill asks for this to be unmistakable. */
export const MODE_LABEL: Record<ImportMode, string> = {
  verified: "studio.modeVerified",
  files: "studio.modeFiles",
  recreated: "studio.modeRecreated",
  screenshot: "studio.modeScreenshot",
};
