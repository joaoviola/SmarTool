// Types for the dependency-free funnel core shipped by the funnel-builder-tab skill.
// The runtime is plain JavaScript (see the .js files beside this one); this file only
// describes it to TypeScript, because the project compiles with `strict` and no `allowJs`.

export type Locale = "pt" | "en";
export type CategoryId = "page" | "traffic" | "action" | "message" | "payment" | "misc";
export type EdgeKind = "flow" | "followup" | "no" | "link";
export type Metric = "lead" | "sale" | "extra" | "engage";

export interface Category {
  id: CategoryId;
  shape: string;
  pt: string;
  en: string;
}

export interface FunnelElement {
  id: string;
  category: CategoryId;
  name: Record<Locale, string>;
  hint: Record<Locale, string>;
  metric?: Metric;
  source?: boolean;
  brand?: string;
  glyph?: string;
  color?: string;
}

// Every field is optional AND may be written as an explicit `undefined`: the runtime reads them
// through `num()`/`?.`, which treats missing and undefined alike. Spelled out because the project
// compiles with `exactOptionalPropertyTypes`.
export interface FunnelNodeData {
  visitors?: number | undefined;
  cost?: number | undefined;
  costPerVisitor?: number | undefined;
  price?: number | undefined;
  url?: string | undefined;
  note?: string | undefined;
  color?: string | undefined;
  image?: string | undefined;
  actual?: number | undefined;
  targetFunnelId?: string | undefined;
}

export interface FunnelNode {
  id: string;
  type: string;
  label?: string;
  /** Centre of the icon, not its top-left corner. */
  x: number;
  y: number;
  data?: FunnelNodeData;
}

export interface FunnelEdge {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  /** 0..100, or null for a link that moves nobody. */
  rate: number | null;
  label?: string;
}

export interface FunnelStage {
  id: string;
  label: string;
  x: number;
  w: number;
}

export interface FunnelNote {
  id: string;
  text: string;
  x: number;
  y: number;
  w: number;
}

export interface FunnelDoc {
  schemaVersion: number;
  id: string;
  name: string;
  currency: string;
  locale: Locale;
  nodes: FunnelNode[];
  edges: FunnelEdge[];
  stages: FunnelStage[];
  notes: FunnelNote[];
  /** Free arrows, shapes and labels drawn over the funnel. Optional: older docs lack it. */
  marks?: FunnelMark[] | undefined;
}

export interface ForecastWarning {
  code: string;
  id?: string;
  total?: number;
}

export interface ForecastSummary {
  cost: number;
  revenue: number;
  leads: number;
  sales: number;
  extras: number;
  engagements: number;
  visitors: number;
  profit: number;
  roas: number | null;
  costPerLead: number | null;
  costPerSale: number | null;
  averageOrder: number | null;
}

export interface ForecastResult {
  nodes: Record<string, { people: number; cost: number; revenue: number }>;
  edges: Record<string, number | null>;
  summary: ForecastSummary;
  warnings: ForecastWarning[];
}

export interface Lever {
  /** The arrow whose rate would be raised. */
  edgeId: string;
  /** Current rate, and the rate after the lift. */
  from: number;
  to: number;
  /** Extra result of the chosen metric, in the funnel's currency when it is money. */
  gain: number;
}

export interface Theme {
  font?: string;
  text?: string;
  muted?: string;
  line?: string;
  surface?: string;
  [key: string]: unknown;
}

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
}

// catalog.js
export const CATEGORIES: Category[];
export const ELEMENTS: FunnelElement[];
export function getElement(id: string): FunnelElement | undefined;
export function searchElements(query: string, category?: CategoryId | null): FunnelElement[];
export function categoryName(id: CategoryId, locale?: Locale): string;

// icons.js — nodeMarkup output is already escaped and safe to inject.
export const DEFAULT_THEME: Theme;
export const NODE_SIZE: Record<CategoryId, Size>;
export function sizeOf(type: string): Size;
export function nodeMarkup(
  type: string,
  opts?: {
    label?: string;
    locale?: Locale;
    theme?: Theme;
    color?: string;
    image?: string;
    selected?: boolean;
    [key: string]: unknown;
  },
): string;
export function iconSvg(
  type: string,
  opts?: { size?: number; theme?: Theme; [key: string]: unknown },
): string;

// schema.js
export const SCHEMA_VERSION: number;
export const EDGE_KINDS: EdgeKind[];
export function newId(prefix?: string): string;
export function createFunnel(options?: {
  name?: string;
  currency?: string;
  locale?: Locale;
}): FunnelDoc;
export function validateFunnel(doc: unknown): string[];
export function removeNodes(doc: FunnelDoc, ids: Iterable<string>): FunnelDoc;

// forecast.js
export function forecast(doc: FunnelDoc): ForecastResult;
export function findLevers(
  doc: FunnelDoc,
  options?: { metric?: keyof ForecastSummary; lift?: number; top?: number },
): Lever[];
/** null when the goal cannot be reached with the current numbers. */
export function trafficForGoal(
  doc: FunnelDoc,
  metric: "sales" | "leads" | "revenue" | "profit",
  target: number,
): { multiplier: number; visitors: number } | null;

export type ActualStatus = "below" | "on-track" | "above" | "none";

/** Keyed by node id, for the nodes where the owner typed a real number. */
export function compareActuals(
  doc: FunnelDoc,
  tolerance?: number,
): Record<string, { plan: number; actual: number; diff: number | null; status: ActualStatus }>;

// geometry.js
/** Routes between two node icons. Both arguments need `type`, `x` and `y`. */
export function edgePath(
  a: Pick<FunnelNode, "type" | "x" | "y">,
  b: Pick<FunnelNode, "type" | "x" | "y">,
): { d: string; mid: [number, number] };
export function bounds(doc: FunnelDoc, pad?: number): { x: number; y: number; w: number; h: number };

// render.js
export function formatPeople(value: number, locale?: Locale): string;
export function formatMoney(value: number, currency?: string, locale?: Locale): string;
export function wrap(text: string, max?: number): string[];
export function renderFunnelSvg(
  doc: FunnelDoc,
  opts?: { theme?: Theme; locale?: Locale; [key: string]: unknown },
): string;

// templates.js
export const TEMPLATES: { id: string; name: Record<Locale, string> }[];
export function instantiateTemplate(
  id: string,
  options?: { locale?: Locale; currency?: string },
): FunnelDoc;

// Free annotation layer, added by this app on top of the skill's core. The core ignores it,
// so a document still validates and still renders without these.
export type MarkKind = "arrow" | "line" | "circle" | "rect" | "text";

export interface FunnelMark {
  id: string;
  kind: MarkKind;
  /** Start point for arrows and lines; top-left corner for shapes and text. */
  x: number;
  y: number;
  /** End point for arrows and lines; width and height for shapes and text. */
  x2: number;
  y2: number;
  text?: string | undefined;
  color?: string | undefined;
}
