import { ICON_GAP, iconSizeFor, type MapIcon } from "./mind-map-icons";
import {
  childrenOf,
  getRoot,
  type MapColor,
  type MindMapContent,
  type MindMapNode,
  type NodeShape,
} from "./mind-maps";

/** Colors of the map itself; they are user content and must look the same in exports. */
export const MAP_COLOR_HEX: Record<MapColor, string> = {
  red: "#c62a2f",
  orange: "#e8590c",
  amber: "#e0a100",
  green: "#2f9e44",
  teal: "#0c9aa0",
  blue: "#2f6fed",
  violet: "#7c4ddb",
  pink: "#d6336c",
  slate: "#3f4654",
};

export const MAP_TEXT_HEX = "#231b1a";
export const MAP_TEXT_ON_FILL_HEX = "#ffffff";
export const MAP_BACKGROUND_HEX = "#ffffff";
export const MAP_FONT_FAMILY = '"Manrope", ui-sans-serif, system-ui, sans-serif';

/** Order in which main branches receive a color when none was chosen. */
const BRANCH_COLORS: MapColor[] = [
  "red",
  "orange",
  "violet",
  "blue",
  "teal",
  "green",
  "pink",
  "amber",
];

export type MeasureText = (text: string, fontSize: number, fontWeight: number) => number;

/** Rough text width for places without a browser canvas (tests, miniatures, server). */
export const estimateText: MeasureText = (text, fontSize) => text.length * fontSize * 0.56;

export interface SceneNode {
  id: string;
  parentId: string | null;
  depth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  lines: string[];
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  padX: number;
  padY: number;
  shape: NodeShape;
  /** Background color, or null when the topic has none. */
  fill: string | null;
  textColor: string;
  /** Color of the branch this topic belongs to. */
  color: string;
  radius: number;
  collapsed: boolean;
  childCount: number;
  /** Topics hidden under this one while it is collapsed. */
  hiddenCount: number;
  /** Icon shown before the text, or null when the topic has none. */
  icon: MapIcon | null;
  /** Side of that icon; 0 when there is none. */
  iconSize: number;
}

export interface Scene {
  nodes: SceneNode[];
  bounds: { x: number; y: number; width: number; height: number };
}

interface TextStyle {
  fontSize: number;
  fontWeight: number;
  maxWidth: number;
  minWidth: number;
}

function textStyle(depth: number): TextStyle {
  if (depth === 0) return { fontSize: 20, fontWeight: 800, maxWidth: 320, minWidth: 60 };
  if (depth === 1) return { fontSize: 16, fontWeight: 600, maxWidth: 280, minWidth: 40 };
  return { fontSize: 14, fontWeight: 500, maxWidth: 260, minWidth: 40 };
}

const LINE_HEIGHT_RATIO = 1.35;
const SIBLING_GAP = 14;
const TOGGLE_SPACE = 26;

function levelGap(depth: number): number {
  return depth === 0 ? 72 : 56;
}

/** Greedy word wrap; a word longer than the line is cut so text never leaves its topic. */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (value: string) => number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      let rest = word;
      while (measure(rest) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines.length > 0 ? lines : [""];
}

function countDescendants(content: MindMapContent, id: string): number {
  let total = 0;
  for (const child of childrenOf(content, id)) total += 1 + countDescendants(content, child.id);
  return total;
}

export interface SceneOptions {
  /** Ignore collapsed branches, as exports show the whole map. */
  expandAll?: boolean;
  /** Text being typed right now, so the topic grows while the person writes. */
  draft?: { id: string; label: string } | null;
}

/**
 * Arranges the tree left to right: each topic sits at the vertical middle of its
 * subtopics, and every branch takes exactly the height its texts need.
 */
export function buildScene(
  content: MindMapContent,
  measure: MeasureText,
  options: SceneOptions = {},
): Scene {
  const root = getRoot(content);
  const nodes: SceneNode[] = [];

  const describe = (
    node: MindMapNode,
    depth: number,
    inherited: string,
  ): Omit<SceneNode, "x" | "y"> => {
    const style = textStyle(depth);
    const label = options.draft?.id === node.id ? options.draft.label : node.label;
    const lines = wrapText(label, style.maxWidth, (value) =>
      measure(value, style.fontSize, style.fontWeight),
    );
    const textWidth = Math.max(
      style.minWidth,
      ...lines.map((line) => measure(line, style.fontSize, style.fontWeight)),
    );
    const boxed = node.shape !== "none";
    const padX = depth === 0 ? 24 : boxed ? 16 : 8;
    const padY = depth === 0 ? 16 : boxed ? 9 : 5;
    const lineHeight = Math.round(style.fontSize * LINE_HEIGHT_RATIO);
    const icon = node.icon ?? null;
    const iconSize = icon ? iconSizeFor(style.fontSize) : 0;
    // The icon sits beside the text, so it widens the topic and can also make it taller.
    const iconWidth = icon ? iconSize + ICON_GAP : 0;
    const height = Math.max(lines.length * lineHeight, iconSize) + padY * 2;
    const color = node.line ? MAP_COLOR_HEX[node.line] : inherited;
    const fill = boxed && node.fill ? MAP_COLOR_HEX[node.fill] : null;
    const children = childrenOf(content, node.id);
    const collapsed = node.collapsed && !options.expandAll && children.length > 0;
    return {
      id: node.id,
      parentId: node.parentId,
      depth,
      width: Math.ceil(textWidth) + padX * 2 + iconWidth,
      height,
      lines,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      lineHeight,
      padX,
      padY,
      shape: node.shape,
      fill,
      textColor: fill
        ? node.fill === "amber"
          ? MAP_TEXT_HEX
          : MAP_TEXT_ON_FILL_HEX
        : MAP_TEXT_HEX,
      color,
      radius: node.shape === "pill" ? height / 2 : node.shape === "rounded" ? 12 : 0,
      collapsed,
      childCount: children.length,
      hiddenCount: collapsed ? countDescendants(content, node.id) : 0,
      icon,
      iconSize,
    };
  };

  interface Branch {
    info: Omit<SceneNode, "x" | "y">;
    children: Branch[];
    extent: number;
    /** How far the person dragged this topic from the row the layout picked. */
    offsetY: number;
  }

  const measureBranch = (node: MindMapNode, depth: number, inherited: string): Branch => {
    const info = describe(node, depth, inherited);
    const children = info.collapsed
      ? []
      : childrenOf(content, node.id).map((child, index) => {
          const auto =
            depth === 0
              ? MAP_COLOR_HEX[BRANCH_COLORS[index % BRANCH_COLORS.length] ?? "red"]
              : info.color;
          return measureBranch(child, depth + 1, auto);
        });
    const stacked =
      children.reduce((sum, child) => sum + child.extent, 0) +
      Math.max(0, children.length - 1) * SIBLING_GAP;
    // A nudged child still has to fit, or its neighbours would end up overlapping it.
    const reach = children.reduce((most, child) => Math.max(most, Math.abs(child.offsetY)), 0);
    return {
      info,
      children,
      extent: Math.max(info.height, stacked + reach * 2),
      offsetY: node.offsetY ?? 0,
    };
  };

  // `centerY` is the row the layout chose; the topic's own nudge moves it and, with it,
  // everything hanging below, so a dragged branch keeps its shape.
  const place = (branch: Branch, x: number, centerY: number) => {
    const ownY = centerY + branch.offsetY;
    nodes.push({ ...branch.info, x, y: ownY - branch.info.height / 2 });
    const stacked =
      branch.children.reduce((sum, child) => sum + child.extent, 0) +
      Math.max(0, branch.children.length - 1) * SIBLING_GAP;
    let top = ownY - stacked / 2;
    const childX = x + branch.info.width + levelGap(branch.info.depth);
    for (const child of branch.children) {
      place(child, childX, top + child.extent / 2);
      top += child.extent + SIBLING_GAP;
    }
  };

  const tree = measureBranch(root, 0, MAP_COLOR_HEX.red);
  place(tree, -tree.info.width / 2, 0);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.width + (node.collapsed ? TOGGLE_SPACE : 0));
    maxY = Math.max(maxY, node.y + node.height);
  }
  return { nodes, bounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY } };
}

/** The curve that joins a topic to one of its subtopics. */
export function branchPath(fromX: number, fromY: number, toX: number, toY: number): string {
  const middle = fromX + (toX - fromX) / 2;
  return `M ${fromX} ${fromY} C ${middle} ${fromY}, ${middle} ${toY}, ${toX} ${toY}`;
}

export function branchWidth(childDepth: number): number {
  return childDepth <= 1 ? 3.5 : 2.5;
}
