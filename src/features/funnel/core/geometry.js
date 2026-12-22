// Edge routing between node icons. Coordinates are icon centres.
import { sizeOf } from './icons.js';
const GAP = 7;

/** Picks facing sides and returns an SVG path plus the midpoint for the rate chip. */
export function edgePath(a, b) {
  const A = sizeOf(a.type), B = sizeOf(b.type), dx = b.x - a.x, dy = b.y - a.y;
  const clearX = Math.abs(dx) - (A.w + B.w) / 2;
  // Labels sit under icons, so horizontal exits are preferred whenever there is room.
  const horizontal = clearX > 24 || Math.abs(dx) > Math.abs(dy);
  const sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1, under = 38, over = 24; // room for a two-line label below and the number chip above
  const p = horizontal ? [a.x + sx * (A.w / 2 + 2), a.y] : [a.x, a.y + sy * (A.h / 2 + (sy > 0 ? under : over))];
  const q = horizontal ? [b.x - sx * (B.w / 2 + GAP), b.y] : [b.x, b.y - sy * (B.h / 2 + (sy > 0 ? over + GAP : under + GAP))];
  const span = Math.max(18, Math.abs(horizontal ? q[0] - p[0] : q[1] - p[1]) / 2);
  const c1 = horizontal ? [p[0] + sx * span, p[1]] : [p[0], p[1] + sy * span];
  const c2 = horizontal ? [q[0] - sx * span, q[1]] : [q[0], q[1] - sy * span];
  return { d: `M${p}C${c1} ${c2} ${q}`, mid: [(p[0] + 3 * c1[0] + 3 * c2[0] + q[0]) / 8, (p[1] + 3 * c1[1] + 3 * c2[1] + q[1]) / 8] };
}

export function bounds(doc, pad = 60) {
  const xs = [], ys = [];
  for (const x of doc.nodes) { const s = sizeOf(x.type); xs.push(x.x - s.w / 2, x.x + s.w / 2); ys.push(x.y - s.h / 2, x.y + s.h / 2 + 40); }
  for (const s of doc.stages || []) xs.push(s.x, s.x + s.w);
  for (const s of doc.notes || []) { xs.push(s.x, s.x + (s.w || 160)); ys.push(s.y, s.y + 60); }
  if (!xs.length || !ys.length) return { x: 0, y: 0, w: 800, h: 500 };
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad - (doc.stages?.length ? 40 : 0);
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}
