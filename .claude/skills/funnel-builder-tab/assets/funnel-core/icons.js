// Pure functions: element type -> SVG markup centred on (0,0). No DOM, no framework.
import { getElement, CATEGORIES } from './catalog.js';
import { GLYPHS } from './glyphs.js';
import { BRAND_ICONS } from './brand-icons.generated.js';

/** Override any key with the host app's own design tokens. */
export const DEFAULT_THEME = {
  ink: '#1B2A41', surface: '#FFFFFF', canvas: '#F6F7F9', line: '#C9D1DC', soft: '#E6EAF0', muted: '#5B6B82',
  page: '#0F766E', message: '#4F46E5', payment: '#9A5B13', misc: '#475569', traffic: '#334155',
  good: '#15803D', lead: '#B45309', bad: '#B91C1C', neutral: '#6D28D9',
};

export const NODE_SIZE = {
  page: { w: 96, h: 120 }, traffic: { w: 56, h: 56 }, action: { w: 60, h: 56 },
  message: { w: 54, h: 54 }, payment: { w: 70, h: 48 }, misc: { w: 54, h: 54 },
};
export const sizeOf = (type) => NODE_SIZE[getElement(type)?.category || 'misc'];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const rect = (x, y, w, h, r, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
export const glyph = (name, cx, cy, size, color, width = 2) =>
  `<g transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name] || GLYPHS['circle-help']}</g>`;

function brandMark(key, size, color) {
  const b = BRAND_ICONS[key];
  if (!b) return null;
  const [, , w, h] = b.viewBox.split(' ').map(Number);
  const k = size / Math.max(w, h);
  return `<path transform="translate(${(-w * k) / 2} ${(-h * k) / 2}) scale(${k})" fill="${color}" d="${b.path}"/>`;
}

// Wireframes use a 96x120 box with the origin at the top-left corner.
const WIRE = {
  image: (t, c, y, h) => rect(10, y, 76, h, 3, t.soft) + glyph('image', 48, y + h / 2, Math.min(20, h - 4), t.muted),
  video: (t, c, y, h, g = 'play') => rect(10, y, 76, h, 4, t.ink) + `<circle cx="48" cy="${y + h / 2}" r="12" fill="${t.surface}"/>` + glyph(g, 48, y + h / 2, 14, t.ink, 2.4),
  lines: (t, c, y, n) => Array.from({ length: n }, (_, i) => rect(10, y + i * 8, i % 2 ? 52 : 76, 3.5, 1.7, i ? t.line : t.muted)).join(''),
  field: (t, c, y) => rect(10.5, y, 75, 11, 2.5, t.surface, `stroke="${t.line}"`) + rect(15, y + 4, 28, 3, 1.5, t.line),
  cta: (t, c, y, tone) => rect(10, y, 76, 14, 4, t[tone] || c) + rect(32, y + 5.5, 32, 3, 1.5, t.surface),
  cols: (t, c, y) => [10, 37, 64].map((x) => rect(x, y, 22, 26, 2.5, t.soft) + rect(x + 4, y + 17, 14, 3, 1.5, t.muted)).join(''),
  two: (t, c, y) => rect(10, y, 46, 14, 4, t.good) + rect(60, y, 26, 14, 4, t.soft) + glyph('check', 33, y + 7, 10, t.surface, 3) + glyph('x', 73, y + 7, 10, t.bad, 3),
  glyph: (t, c, y, name, s) => glyph(name, 48, y + s / 2, s, c, 1.8),
  avatars: (t, c, y) => [24, 36, 48, 60, 72].map((x, i) => `<circle cx="${x}" cy="${y + 6}" r="6" fill="${i % 2 ? t.line : t.muted}" stroke="${t.surface}" stroke-width="1.5"/>`).join(''),
  avatar: (t, c, y) => `<circle cx="48" cy="${y + 11}" r="11" fill="${c}"/>` + glyph('user-round', 48, y + 11, 13, t.surface),
  bars: (t, c, y, n) => Array.from({ length: n }, (_, i) => rect(16, y + i * 15, 64, 11, 5.5, i ? t.soft : c)).join(''),
  checks: (t, c, y, n) => Array.from({ length: n }, (_, i) => rect(10.5, y + i * 16, 10, 10, 2.5, i < 2 ? c : t.surface, `stroke="${i < 2 ? c : t.line}"`) + (i < 2 ? glyph('check', 15.5, y + 5 + i * 16, 8, t.surface, 3.5) : '') + rect(26, y + 3.5 + i * 16, i % 2 ? 44 : 58, 3.5, 1.7, t.line)).join(''),
  grid: (t, c, y, cols, rows) => Array.from({ length: cols * rows }, (_, i) => rect(10 + (i % cols) * 15.6, y + Math.floor(i / cols) * 12.6, 13, 10, 2, i === 12 ? c : t.soft)).join(''),
  tiles: (t, c, y, g = 'play') => [0, 1, 2, 3].map((i) => rect(10 + (i % 2) * 40, y + (i >> 1) * 33, 36, 29, 3, i === 0 ? c : t.soft) + glyph(g, 28 + (i % 2) * 40, y + 14.5 + (i >> 1) * 33, 13, i === 0 ? t.surface : t.muted)).join(''),
  popup: (t, c, y) => rect(4, 17, 88, 99, 4, t.ink, 'opacity=".28"') + rect(16, y, 64, 50, 5, t.surface, `stroke="${t.line}"`) + rect(24, y + 10, 40, 4, 2, t.muted) + rect(24, y + 18, 28, 3, 1.5, t.line) + rect(24, y + 30, 48, 12, 4, t.lead) + glyph('x', 73, y + 7, 8, t.muted, 3),
};

/**
 * SVG markup (a <g>) for a node, centred on 0,0.
 * opts: { theme, color, imageHref } - color: user override; imageHref: user image (data: or https:).
 */
export function nodeMarkup(type, opts = {}) {
  const t = { ...DEFAULT_THEME, ...opts.theme };
  const e = getElement(type) || { category: 'misc', glyph: 'circle-help' };
  const color = opts.color || e.color || t[e.tone] || t[e.category];
  const { w, h } = NODE_SIZE[e.category];
  const img = /^(data:image\/(png|jpeg|webp|gif);base64,|https:\/\/)/.test(opts.imageHref || '') && opts.imageHref;
  const mark = (size, c) => (img
    ? `<image href="${esc(img)}" x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`
    : (e.brand && brandMark(e.brand, size, c)) || glyph(e.glyph, 0, 0, size, c));

  if (e.category === 'page') {
    const body = img
      ? `<image href="${esc(img)}" x="4" y="17" width="88" height="99" preserveAspectRatio="xMidYMin slice"/>`
      : e.wire.map(([op, ...a]) => WIRE[op](t, color, ...a)).join('');
    return `<g transform="translate(-48 -60)">${rect(0.75, 0.75, 94.5, 118.5, 7, t.surface, `stroke="${color}" stroke-width="1.5"`)}` +
      `<path d="M.75 14V7.75a7 7 0 0 1 7-7h80.5a7 7 0 0 1 7 7V14z" fill="${color}"/>${rect(8, 5, 46, 5, 2.5, t.surface, 'opacity=".85"')}${body}</g>`;
  }
  if (e.category === 'traffic') {
    const badge = e.paid ? `<circle cx="20" cy="20" r="10" fill="${t.lead}" stroke="${t.surface}" stroke-width="2"/>` + glyph('badge-dollar-sign', 20, 20, 13, t.surface, 2.2) : '';
    return `<g><circle r="27" fill="${color}"/>${mark(28, '#fff')}${badge}</g>`;
  }
  if (e.category === 'action')
    return `<g><path d="M-15-26h30a4 4 0 0 1 3.5 2l12 21a6 6 0 0 1 0 6l-12 21a4 4 0 0 1-3.5 2h-30a4 4 0 0 1-3.5-2l-12-21a6 6 0 0 1 0-6l12-21a4 4 0 0 1 3.5-2z" fill="${color}"/>${mark(27, '#fff')}</g>`;
  if (e.category === 'payment')
    return `<g><path d="M-30-23h60a4 4 0 0 1 4 4v12a7 7 0 0 0 0 14v12a4 4 0 0 1-4 4h-60a4 4 0 0 1-4-4V7a7 7 0 0 0 0-14v-12a4 4 0 0 1 4-4z" fill="${t.surface}" stroke="${color}" stroke-width="2"/>${mark(26, color)}</g>`;
  if (e.category === 'message')
    return `<g>${rect(-w / 2, -h / 2, w, h, 16, color)}${mark(28, '#fff')}</g>`;
  return `<g>${rect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 8, t.surface, `stroke="${color}" stroke-width="2"`)}${mark(28, color)}</g>`;
}

/** Standalone <svg> for the palette, inspector and legend. */
export function iconSvg(type, opts = {}) {
  const { w, h } = sizeOf(type);
  const k = opts.size ? opts.size / Math.max(w, h) : 1;
  const name = getElement(type)?.name[opts.locale || 'pt'] || type;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-w / 2 - 3} ${-h / 2 - 3} ${w + 6} ${h + 6}" width="${(w + 6) * k}" height="${(h + 6) * k}" role="img" aria-label="${esc(name)}">${nodeMarkup(type, opts)}</svg>`;
}

/** Translated category name for palette tabs. */
export const categoryName = (id, locale = 'pt') => CATEGORIES.find((c) => c.id === id)?.[locale] || id;
