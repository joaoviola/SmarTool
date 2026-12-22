import { z } from "zod";

/**
 * White-label settings for one account: the name, the logo and the accent colour the app wears.
 * Everything here is optional — an empty field means "keep SmartMind's own".
 */

export const MAX_BRAND_NAME = 40;
export const MAX_LOGO_URL = 2048;

/** Only https, so a logo can never be fetched over a connection someone can tamper with. */
const logoUrlSchema = z
  .string()
  .trim()
  .max(MAX_LOGO_URL)
  .refine((value) => value === "" || /^https:\/\/\S+$/i.test(value), {
    message: "logo-url-must-be-https",
  });

export const workspaceSettingsSchema = z.object({
  brandName: z.string().trim().max(MAX_BRAND_NAME),
  logoUrl: logoUrlSchema,
  accent: z
    .string()
    .trim()
    .refine((value) => value === "" || /^#[0-9a-fA-F]{6}$/.test(value), {
      message: "accent-must-be-hex",
    }),
});

export type WorkspaceSettings = z.infer<typeof workspaceSettingsSchema>;

export const EMPTY_SETTINGS: WorkspaceSettings = { brandName: "", logoUrl: "", accent: "" };

/**
 * Readable text on top of the chosen accent. Uses the sRGB relative luminance from WCAG, so a
 * pale brand colour gets dark text instead of white on white.
 */
export function readableOn(hex: string): string {
  const value = hex.replace("#", "");
  const channel = (from: number) => {
    const part = Number.parseInt(value.slice(from, from + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return luminance > 0.45 ? "#111111" : "#ffffff";
}

/** A few presets, so nobody has to know hex codes to change the colour. */
export const ACCENT_PRESETS = [
  "#B4121B",
  "#C2410C",
  "#B45309",
  "#15803D",
  "#0F766E",
  "#1D4ED8",
  "#6D28D9",
  "#BE185D",
  "#1F2937",
] as const;
