import { z } from "zod";

import { MAP_ICONS } from "./mind-map-icons";

export const MAX_TITLE_LENGTH = 120;
export const MAX_LABEL_LENGTH = 200;
export const MAX_NODES = 500;
export const ROOT_NODE_ID = "root";
export const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** How far a topic may be nudged from its automatic row, up or down. */
export const MAX_OFFSET_Y = 4000;

export const MAP_COLORS = [
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "blue",
  "violet",
  "pink",
  "slate",
] as const;
export type MapColor = (typeof MAP_COLORS)[number];

export const NODE_SHAPES = ["none", "rect", "rounded", "pill"] as const;
export type NodeShape = (typeof NODE_SHAPES)[number];

const idSchema = z.string().min(1).max(64);
const colorSchema = z.enum(MAP_COLORS);

const nodeSchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable(),
  order: z.number().int().min(0).max(MAX_NODES),
  label: z.string().max(MAX_LABEL_LENGTH),
  collapsed: z.boolean(),
  shape: z.enum(NODE_SHAPES),
  fill: colorSchema.nullable(),
  line: colorSchema.nullable(),
  // Added after the first maps were saved, so these have to tolerate being absent.
  icon: z.enum(MAP_ICONS).nullable().default(null),
  /** Nudge away from the row the automatic layout picked, in pixels; 0 means automatic. */
  offsetY: z.number().min(-MAX_OFFSET_Y).max(MAX_OFFSET_Y).catch(0).default(0),
});

export const mindMapTitleSchema = z.string().trim().min(1).max(MAX_TITLE_LENGTH);

export const mindMapContentSchema = z
  .object({
    version: z.literal(2),
    nodes: z.array(nodeSchema).min(1).max(MAX_NODES),
  })
  .superRefine((content, ctx) => {
    const byId = new Map(content.nodes.map((node) => [node.id, node]));
    if (byId.size !== content.nodes.length) {
      ctx.addIssue({ code: "custom", message: "Duplicate node id", path: ["nodes"] });
      return;
    }
    const roots = content.nodes.filter((node) => node.parentId === null);
    if (roots.length !== 1) {
      ctx.addIssue({ code: "custom", message: "A map has exactly one root", path: ["nodes"] });
      return;
    }
    content.nodes.forEach((node, index) => {
      // Walking up from every node must end at the root without revisiting a node.
      const seen = new Set<string>();
      let current: typeof node | undefined = node;
      while (current && current.parentId !== null) {
        if (seen.has(current.id)) {
          ctx.addIssue({ code: "custom", message: "Cycle in the tree", path: ["nodes", index] });
          return;
        }
        seen.add(current.id);
        current = byId.get(current.parentId);
      }
      if (!current) {
        ctx.addIssue({ code: "custom", message: "Missing parent", path: ["nodes", index] });
      }
    });
  });

export type MindMapContent = z.infer<typeof mindMapContentSchema>;
export type MindMapNode = MindMapContent["nodes"][number];

export interface MindMapSummary {
  id: string;
  title: string;
  isFavorite: boolean;
  isShared: boolean;
  updatedAt: string;
}

export interface MindMapListItem extends MindMapSummary {
  preview: MindMapContent;
}

export interface MindMapDetail extends MindMapSummary {
  shareToken: string | null;
  content: MindMapContent;
}

export interface SharedMindMap {
  title: string;
  updatedAt: string;
  content: MindMapContent;
}

function makeNode(id: string, parentId: string | null, order: number, label: string): MindMapNode {
  const isRoot = parentId === null;
  return {
    id,
    parentId,
    order,
    label: label.slice(0, MAX_LABEL_LENGTH),
    collapsed: false,
    shape: isRoot ? "rounded" : "none",
    fill: isRoot ? "red" : null,
    line: null,
    icon: null,
    offsetY: 0,
  };
}

export function createInitialContent(title: string): MindMapContent {
  return { version: 2, nodes: [makeNode(ROOT_NODE_ID, null, 0, title)] };
}

const legacySchema = z.object({
  nodes: z.array(z.object({ id: idSchema, x: z.number(), y: z.number(), label: z.string() })),
  edges: z.array(z.object({ source: idSchema, target: idSchema })),
});

/** Maps saved before the tree editor stored free positions and links; texts are all kept. */
function convertLegacy(value: unknown): MindMapContent | null {
  const parsed = legacySchema.safeParse(value);
  if (!parsed.success) return null;
  const legacy = parsed.data;
  const first = legacy.nodes.find((node) => node.id === ROOT_NODE_ID) ?? legacy.nodes[0];
  if (!first) return null;

  const neighbours = new Map<string, string[]>();
  const link = (from: string, to: string) => {
    const list = neighbours.get(from) ?? [];
    list.push(to);
    neighbours.set(from, list);
  };
  for (const edge of legacy.edges) {
    link(edge.source, edge.target);
    link(edge.target, edge.source);
  }

  const parentOf = new Map<string, string | null>([[first.id, null]]);
  const queue = [first.id];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) break;
    for (const next of neighbours.get(current) ?? []) {
      if (parentOf.has(next)) continue;
      parentOf.set(next, current);
      queue.push(next);
    }
  }

  const seen = new Set<string>();
  const sorted = [...legacy.nodes].sort((a, b) => a.y - b.y);
  const counters = new Map<string, number>();
  const nodes: MindMapNode[] = [];
  for (const node of sorted) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    if (node.id === first.id) {
      nodes.push(makeNode(node.id, null, 0, node.label));
      continue;
    }
    // Ideas that were never linked hang from the central topic.
    const parentId = parentOf.get(node.id) ?? first.id;
    const order = counters.get(parentId) ?? 0;
    counters.set(parentId, order + 1);
    nodes.push(makeNode(node.id, parentId, order, node.label));
  }
  const result = mindMapContentSchema.safeParse({ version: 2, nodes: nodes.slice(0, MAX_NODES) });
  return result.success ? result.data : null;
}

/** Stored content that matches no known format opens as a fresh map instead of crashing. */
export function parseStoredContent(value: unknown, title = ""): MindMapContent {
  const parsed = mindMapContentSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  return convertLegacy(value) ?? createInitialContent(title);
}

export function getRoot(content: MindMapContent): MindMapNode {
  const root = content.nodes.find((node) => node.parentId === null) ?? content.nodes[0];
  if (!root) throw new Error("Mind map without nodes");
  return root;
}

export function childrenOf(content: MindMapContent, parentId: string): MindMapNode[] {
  return content.nodes
    .filter((node) => node.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

export function subtreeIds(content: MindMapContent, id: string): Set<string> {
  const ids = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const node of content.nodes) {
      if (node.parentId !== null && ids.has(node.parentId) && !ids.has(node.id)) {
        ids.add(node.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** Rewrites sibling orders as 0..n-1 after `ordered` lists one parent's children. */
function withSiblingOrder(nodes: MindMapNode[], ordered: string[]): MindMapNode[] {
  const position = new Map(ordered.map((id, index) => [id, index]));
  return nodes.map((node) => {
    const order = position.get(node.id);
    return order === undefined || order === node.order ? node : { ...node, order };
  });
}

export function updateNode(
  content: MindMapContent,
  id: string,
  patch: Partial<
    Pick<MindMapNode, "label" | "collapsed" | "shape" | "fill" | "line" | "icon" | "offsetY">
  >,
): MindMapContent {
  return {
    ...content,
    nodes: content.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)),
  };
}

export function addChild(
  content: MindMapContent,
  parentId: string,
  id: string,
  label: string,
  index?: number,
): MindMapContent {
  if (content.nodes.length >= MAX_NODES) return content;
  if (!content.nodes.some((node) => node.id === parentId)) return content;
  const siblings = childrenOf(content, parentId).map((node) => node.id);
  const at = Math.min(Math.max(index ?? siblings.length, 0), siblings.length);
  siblings.splice(at, 0, id);
  const nodes = [
    ...content.nodes.map((node) =>
      node.id === parentId && node.collapsed ? { ...node, collapsed: false } : node,
    ),
    makeNode(id, parentId, at, label),
  ];
  return { ...content, nodes: withSiblingOrder(nodes, siblings) };
}

/** A new topic right below `nodeId`, at the same level; the root gets a subtopic instead. */
export function addSibling(
  content: MindMapContent,
  nodeId: string,
  id: string,
  label: string,
): MindMapContent {
  const node = content.nodes.find((item) => item.id === nodeId);
  if (!node) return content;
  if (node.parentId === null) return addChild(content, node.id, id, label);
  const siblings = childrenOf(content, node.parentId);
  const index = siblings.findIndex((item) => item.id === nodeId);
  return addChild(content, node.parentId, id, label, index + 1);
}

/** Removes a topic with everything under it; the central topic cannot be removed. */
export function removeSubtree(content: MindMapContent, id: string): MindMapContent {
  const node = content.nodes.find((item) => item.id === id);
  if (!node || node.parentId === null) return content;
  const removed = subtreeIds(content, id);
  const nodes = content.nodes.filter((item) => !removed.has(item.id));
  const siblings = nodes
    .filter((item) => item.parentId === node.parentId)
    .sort((a, b) => a.order - b.order)
    .map((item) => item.id);
  return { ...content, nodes: withSiblingOrder(nodes, siblings) };
}

/** Moves a topic under `newParentId` at `index`; a topic never moves into its own branch. */
export function moveNode(
  content: MindMapContent,
  id: string,
  newParentId: string,
  index: number,
): MindMapContent {
  const node = content.nodes.find((item) => item.id === id);
  if (!node || node.parentId === null) return content;
  if (!content.nodes.some((item) => item.id === newParentId)) return content;
  if (subtreeIds(content, id).has(newParentId)) return content;

  const oldParentId = node.parentId;
  const target = childrenOf(content, newParentId)
    .map((item) => item.id)
    .filter((item) => item !== id);
  const at = Math.min(Math.max(index, 0), target.length);
  target.splice(at, 0, id);

  let nodes = content.nodes.map((item) => {
    if (item.id === id) return { ...item, parentId: newParentId };
    if (item.id === newParentId && item.collapsed) return { ...item, collapsed: false };
    return item;
  });
  nodes = withSiblingOrder(nodes, target);
  if (oldParentId !== newParentId) {
    const left = nodes
      .filter((item) => item.parentId === oldParentId)
      .sort((a, b) => a.order - b.order)
      .map((item) => item.id);
    nodes = withSiblingOrder(nodes, left);
  }
  const next = { ...content, nodes };
  return JSON.stringify(next) === JSON.stringify(content) ? content : next;
}

const PREVIEW_NODES = 40;
const PREVIEW_LABEL = 28;

/** A light copy of the top of the map, enough to draw its miniature in the list. */
export function buildPreview(content: MindMapContent): MindMapContent {
  const root = getRoot(content);
  const kept: MindMapNode[] = [];
  const queue: MindMapNode[] = [root];
  while (queue.length > 0 && kept.length < PREVIEW_NODES) {
    const node = queue.shift();
    if (!node) break;
    kept.push({ ...node, label: node.label.slice(0, PREVIEW_LABEL), collapsed: false });
    queue.push(...childrenOf(content, node.id));
  }
  return { version: 2, nodes: kept };
}

/** Makes user text match literally inside a LIKE/ILIKE pattern. */
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}
