// Generated from the installed lucide-react icon data; see scripts note in mind-map-icons.md.
// Shapes are kept as primitives (not flattened to paths) so the same source draws both the
// DOM topic and the export canvas, and the two can never drift apart.

export const MAP_ICONS = [
  "instagram",
  "youtube",
  "facebook",
  "linkedin",
  "twitter",
  "send",
  "message-circle",
  "phone",
  "shopping-cart",
  "credit-card",
  "dollar-sign",
  "tag",
  "trending-up",
  "gift",
  "video",
  "mic",
  "mail",
  "file-text",
  "image",
  "megaphone",
  "target",
  "lightbulb",
  "star",
  "heart",
  "circle-check",
  "triangle-alert",
  "users",
  "calendar",
  "rocket",
  "globe",
] as const;

export type MapIcon = (typeof MAP_ICONS)[number];

export const ICON_GROUPS = ["social", "business", "content", "general"] as const;
export type IconGroup = (typeof ICON_GROUPS)[number];

export const ICONS_BY_GROUP: { id: IconGroup; icons: MapIcon[] }[] = [
  {
    id: "social",
    icons: [
      "instagram",
      "youtube",
      "facebook",
      "linkedin",
      "twitter",
      "send",
      "message-circle",
      "phone",
    ],
  },
  {
    id: "business",
    icons: ["shopping-cart", "credit-card", "dollar-sign", "tag", "trending-up", "gift"],
  },
  { id: "content", icons: ["video", "mic", "mail", "file-text", "image", "megaphone"] },
  {
    id: "general",
    icons: [
      "target",
      "lightbulb",
      "star",
      "heart",
      "circle-check",
      "triangle-alert",
      "users",
      "calendar",
      "rocket",
      "globe",
    ],
  },
];

export type IconShape =
  | { tag: "path"; d: string }
  | { tag: "line"; x1: number; y1: number; x2: number; y2: number }
  | { tag: "circle"; cx: number; cy: number; r: number }
  | { tag: "rect"; x: number; y: number; width: number; height: number; rx: number };

/** Every icon is drawn in this square before being scaled to the topic. */
export const ICON_VIEWBOX = 24;

/** Space between an icon and the text that follows it. */
export const ICON_GAP = 6;

/** An icon sits a little above the text size so it reads as a sibling of the words. */
export function iconSizeFor(fontSize: number): number {
  return Math.round(fontSize * 1.15);
}

export function isMapIcon(value: unknown): value is MapIcon {
  return typeof value === "string" && (MAP_ICONS as readonly string[]).includes(value);
}

export const ICON_SHAPES: Record<MapIcon, IconShape[]> = {
  instagram: [
    { tag: "rect", x: 2, y: 2, width: 20, height: 20, rx: 5 },
    { tag: "path", d: "M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" },
    { tag: "line", x1: 17.5, y1: 6.5, x2: 17.51, y2: 6.5 },
  ],
  youtube: [
    {
      tag: "path",
      d: "M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17",
    },
    { tag: "path", d: "m10 15 5-3-5-3z" },
  ],
  facebook: [
    { tag: "path", d: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" },
  ],
  linkedin: [
    {
      tag: "path",
      d: "M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z",
    },
    { tag: "rect", x: 2, y: 9, width: 4, height: 12, rx: 0 },
    { tag: "circle", cx: 4, cy: 4, r: 2 },
  ],
  twitter: [
    {
      tag: "path",
      d: "M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z",
    },
  ],
  send: [
    {
      tag: "path",
      d: "M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z",
    },
    { tag: "path", d: "m21.854 2.147-10.94 10.939" },
  ],
  "message-circle": [
    {
      tag: "path",
      d: "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719",
    },
  ],
  phone: [
    {
      tag: "path",
      d: "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384",
    },
  ],
  "shopping-cart": [
    { tag: "circle", cx: 8, cy: 21, r: 1 },
    { tag: "circle", cx: 19, cy: 21, r: 1 },
    {
      tag: "path",
      d: "M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12",
    },
  ],
  "credit-card": [
    { tag: "rect", x: 2, y: 5, width: 20, height: 14, rx: 2 },
    { tag: "line", x1: 2, y1: 10, x2: 22, y2: 10 },
  ],
  "dollar-sign": [
    { tag: "line", x1: 12, y1: 2, x2: 12, y2: 22 },
    { tag: "path", d: "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" },
  ],
  tag: [
    {
      tag: "path",
      d: "M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z",
    },
    { tag: "circle", cx: 7.5, cy: 7.5, r: 0.5 },
  ],
  "trending-up": [
    { tag: "path", d: "M16 7h6v6" },
    { tag: "path", d: "m22 7-8.5 8.5-5-5L2 17" },
  ],
  gift: [
    { tag: "path", d: "M12 7v14" },
    { tag: "path", d: "M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8" },
    { tag: "path", d: "M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5" },
    { tag: "rect", x: 3, y: 7, width: 18, height: 4, rx: 1 },
  ],
  video: [
    { tag: "path", d: "m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" },
    { tag: "rect", x: 2, y: 6, width: 14, height: 12, rx: 2 },
  ],
  mic: [
    { tag: "path", d: "M12 19v3" },
    { tag: "path", d: "M19 10v2a7 7 0 0 1-14 0v-2" },
    { tag: "rect", x: 9, y: 2, width: 6, height: 13, rx: 3 },
  ],
  mail: [
    { tag: "path", d: "m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" },
    { tag: "rect", x: 2, y: 4, width: 20, height: 16, rx: 2 },
  ],
  "file-text": [
    {
      tag: "path",
      d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z",
    },
    { tag: "path", d: "M14 2v5a1 1 0 0 0 1 1h5" },
    { tag: "path", d: "M10 9H8" },
    { tag: "path", d: "M16 13H8" },
    { tag: "path", d: "M16 17H8" },
  ],
  image: [
    { tag: "rect", x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { tag: "circle", cx: 9, cy: 9, r: 2 },
    { tag: "path", d: "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" },
  ],
  megaphone: [
    {
      tag: "path",
      d: "M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
    },
    { tag: "path", d: "M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14" },
    { tag: "path", d: "M8 6v8" },
  ],
  target: [
    { tag: "circle", cx: 12, cy: 12, r: 10 },
    { tag: "circle", cx: 12, cy: 12, r: 6 },
    { tag: "circle", cx: 12, cy: 12, r: 2 },
  ],
  lightbulb: [
    {
      tag: "path",
      d: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5",
    },
    { tag: "path", d: "M9 18h6" },
    { tag: "path", d: "M10 22h4" },
  ],
  star: [
    {
      tag: "path",
      d: "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",
    },
  ],
  heart: [
    {
      tag: "path",
      d: "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5",
    },
  ],
  "circle-check": [
    { tag: "circle", cx: 12, cy: 12, r: 10 },
    { tag: "path", d: "m9 12 2 2 4-4" },
  ],
  "triangle-alert": [
    { tag: "path", d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" },
    { tag: "path", d: "M12 9v4" },
    { tag: "path", d: "M12 17h.01" },
  ],
  users: [
    { tag: "path", d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" },
    { tag: "path", d: "M16 3.128a4 4 0 0 1 0 7.744" },
    { tag: "path", d: "M22 21v-2a4 4 0 0 0-3-3.87" },
    { tag: "circle", cx: 9, cy: 7, r: 4 },
  ],
  calendar: [
    { tag: "path", d: "M8 2v4" },
    { tag: "path", d: "M16 2v4" },
    { tag: "rect", x: 3, y: 4, width: 18, height: 18, rx: 2 },
    { tag: "path", d: "M3 10h18" },
  ],
  rocket: [
    { tag: "path", d: "M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" },
    {
      tag: "path",
      d: "M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09",
    },
    {
      tag: "path",
      d: "M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z",
    },
    { tag: "path", d: "M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05" },
  ],
  globe: [
    { tag: "circle", cx: 12, cy: 12, r: 10 },
    { tag: "path", d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" },
    { tag: "path", d: "M2 12h20" },
  ],
};

/**
 * Strokes an icon on a 2D canvas so PNG and PDF exports match the editor.
 * `size` is the side of the square the icon is drawn into, with its top-left at (x, y).
 */
export function drawIcon(
  ctx: CanvasRenderingContext2D,
  icon: MapIcon,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const shapes = ICON_SHAPES[icon];
  if (!shapes) return;
  const scale = size / ICON_VIEWBOX;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = "transparent";
  // Lucide draws on a 24px grid with a 2px stroke; keep both so the weight survives scaling.
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const shape of shapes) {
    ctx.beginPath();
    switch (shape.tag) {
      case "path":
        ctx.stroke(new Path2D(shape.d));
        continue;
      case "line":
        ctx.moveTo(shape.x1, shape.y1);
        ctx.lineTo(shape.x2, shape.y2);
        break;
      case "circle":
        ctx.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
        break;
      case "rect":
        ctx.roundRect(shape.x, shape.y, shape.width, shape.height, shape.rx);
        break;
    }
    ctx.stroke();
  }

  ctx.restore();
}
