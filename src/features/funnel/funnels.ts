import { createFunnel, validateFunnel, type FunnelDoc, type Locale } from "./core/index.js";

export const MAX_FUNNEL_TITLE_LENGTH = 120;
export const MAX_FUNNELS_PAGE = 24;

/** Which shelf of the list a funnel is on. The bin is never mixed with the rest. */
export const FUNNEL_SCOPES = ["active", "draft", "trash"] as const;
export type FunnelScope = (typeof FUNNEL_SCOPES)[number];
export type FunnelStatus = "draft" | "published";

export interface FunnelSummary {
  id: string;
  title: string;
  isFavorite: boolean;
  updatedAt: string;
  status: FunnelStatus;
  deletedAt: string | null;
}

export interface FunnelListItem extends FunnelSummary {
  preview: FunnelDoc;
}

export interface FunnelDetail extends FunnelSummary {
  content: FunnelDoc;
}

/**
 * Stored content that no longer matches the schema opens as an empty funnel rather than
 * crashing the tab. The caller keeps the original row, so nothing is overwritten by accident.
 */
export function parseStoredFunnel(value: unknown, title = "", locale: Locale = "pt"): FunnelDoc {
  const errors = validateFunnel(value);
  if (errors.length === 0) return value as FunnelDoc;
  return createFunnel({ name: title || "Novo funil", locale });
}

export function funnelHasErrors(value: unknown): string[] {
  return validateFunnel(value);
}
