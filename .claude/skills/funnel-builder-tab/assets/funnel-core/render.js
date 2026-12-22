// Whole funnel -> standalone SVG string. Used for export, thumbnails and visual tests.
import { nodeMarkup, sizeOf, esc, DEFAULT_THEME } from './icons.js';
import { edgePath, bounds } from './geometry.js';
import { forecast } from './forecast.js';

export const formatPeople = (n, locale = 'pt') => {
  const v = n > 0 && n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
  return new Intl.NumberFormat(locale === 'pt' ? 'pt-PT' : 'en-GB', { useGrouping: 'always' }).format(v);
};
export const formatMoney = (n, currency = 'AOA', locale = 'pt') =>
  new Intl.NumberFormat(locale === 'pt' ? 'pt-PT' : 'en-GB', { style: 'currency', currency, maximumFractionDigits: currency === 'AOA' ? 0 : 2, minimumFractionDigits: 0, useGrouping: 'always' }).format(n);

export function wrap(text, max = 18) {
  const lines = [''];
  for (const w of String(text).split(/\s+/)) {
    const l = lines[lines.length - 1];
    if (l && (l + ' ' + w).length > max) lines.push(w); else lines[lines.length - 1] = l ? l + ' ' + w : w;
  }
  return lines;
}

const chip = (x, y, s, fill, color, stroke) => {
  const w = s.length * 6.2 + 12;
  return `<rect x="${x - w / 2}" y="${y - 8.5}" width="${w}" height="17" rx="8.5" fill="${fill}" stroke="${stroke}"/><text x="${x}" y="${y + 3.8}" font-size="10.5" font-weight="600" fill="${color}">${esc(s)}</text>`;
};

export function renderFunnelSvg(doc, { numbers = true, theme = {}, locale = doc.locale || 'pt', font = 'system-ui, sans-serif' } = {}) {
  const t = { ...DEFAULT_THEME, ...theme }, f = forecast(doc), b = bounds(doc), at = new Map(doc.nodes.map((x) => [x.id, x]));
  const EDGE = { flow: [t.page, ''], followup: [t.message, '6 5'], no: [t.bad, '6 5'], link: [t.muted, '2 5'] };
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" width="${b.w}" height="${b.h}" font-family="${esc(font)}" text-anchor="middle">`,
    '<defs>' + Object.entries(EDGE).map(([k, [c]]) => `<marker id="fa-${k}" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" fill="${c}"/></marker>`).join('') + '</defs>',
    `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${t.canvas}"/>`];
  for (const s of doc.stages || [])
    o.push(`<path d="M${s.x + 4} ${b.y + 48}H${s.x + s.w - 4}" stroke="${t.ink}" stroke-width="2"/><text x="${s.x + s.w / 2}" y="${b.y + 36}" font-size="14" font-weight="700" fill="${t.ink}">${esc(s.label)}</text>`);
  const chips = [];
  for (const e of doc.edges) {
    const { d, mid } = edgePath(at.get(e.from), at.get(e.to)), [c, dash] = EDGE[e.kind];
    o.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="${dash}" marker-end="url(#fa-${e.kind})"/>`);
    const s = [e.label, numbers && e.rate != null ? `${e.rate}%` : ''].filter(Boolean).join(' ');
    if (s) chips.push(chip(...mid, s, t.surface, c, c));
  }
  for (const x of doc.nodes) {
    const { h } = sizeOf(x.type), lines = wrap(x.label), p = f.nodes[x.id].people;
    o.push(`<g transform="translate(${x.x} ${x.y})">${nodeMarkup(x.type, { theme, color: x.data?.color, imageHref: x.data?.image })}` +
      `<text font-size="12" font-weight="600" fill="${t.ink}" stroke="${t.canvas}" stroke-width="4" paint-order="stroke">${lines.map((l, i) => `<tspan x="0" y="${h / 2 + 15 + i * 14}">${esc(l)}</tspan>`).join('')}</text>` +
      (numbers && p > 0 ? chip(0, -h / 2 - 12, formatPeople(p, locale), t.ink, '#fff', t.ink) : '') + '</g>');
  }
  for (const s of doc.notes || [])
    o.push(`<text text-anchor="start" font-size="12" fill="${t.muted}">${wrap(s.text, Math.floor((s.w || 160) / 6.3)).map((l, i) => `<tspan x="${s.x}" y="${s.y + 12 + i * 16}">${esc(l)}</tspan>`).join('')}</text>`);
  return o.concat(chips, '</svg>').join('');
}
