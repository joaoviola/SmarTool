export const MIND_MAP_FILTERS = ["recent", "favorites", "shared"] as const;
export type MindMapFilter = (typeof MIND_MAP_FILTERS)[number];

export function isMindMapFilter(value: unknown): value is MindMapFilter {
  return typeof value === "string" && MIND_MAP_FILTERS.some((filter) => filter === value);
}
