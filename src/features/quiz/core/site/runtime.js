// Plays a quiz. The builder uses the same renderers, so what is edited is what gets published.
import { newState, computeVars, interpolate, visibleBlocks, resolveNext, goTo, goBack, problems, buildUrl, stepById, isChoice, uid, testRule } from '../shared/engine.js';
import { progress } from '../shared/flow.js';
import { parseVideo } from '../shared/video.js';
import { FONTS } from '../shared/schema.js';
import { translator } from '../shared/i18n.js';
import { QUIZ_CSS } from './style.js';
export { QUIZ_CSS };

const SVG = 'http://www.w3.org/2000/svg';
export function h(tag, attrs, ...kids) {
  const svg = ['svg', 'path', 'circle', 'line', 'text', 'g', 'defs', 'linearGradient', 'stop', 'rect'].includes(tag);
  const el = svg ? document.createElementNS(SVG, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // only ever receives rich() output or fixed icons
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (['value', 'checked', 'muted'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLORS = { green: '#14854a', verde: '#14854a', red: '#cc2b2b', vermelho: '#cc2b2b', blue: '#1f5fd6', azul: '#1f5fd6', orange: '#c65a00', laranja: '#c65a00', pink: '#c4267a', rosa: '#c4267a' };
// Everything is escaped first; only these marks become tags.
export const rich = (text, vars = {}) => esc(interpolate(text, vars))
  .replace(/\[\[([\p{L}]+|#[0-9a-f]{3,6}):([^\]]+)\]\]/giu, (m, c, x) => { const k = c[0] === '#' ? c : COLORS[c.toLowerCase()]; return k ? `<span style="color:${k}">${x}</span>` : x; })
  .replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>').replace(/__(.+?)__/gs, '<u>$1</u>').replace(/==(.+?)==/gs, '<mark>$1</mark>').replace(/\n/g, '<br>');

export function applyTheme(el, theme) {
  const set = (k, v) => el.style.setProperty('--qz-' + k, v);
  set('primary', theme.primary); set('on', theme.onPrimary); set('bg', theme.bg); set('text', theme.text); set('surface', theme.surface);
  set('radius', theme.radius); set('width', theme.width); set('font', FONTS[theme.font] || FONTS.system);
}

const safeImage = (src) => (/^(https?:|data:image\/|blob:|\/|assets\/)/i.test(src || '') ? src : '');
const percent = (v) => Math.max(0, Math.min(100, Number(String(v).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0));

// ctx: { t, vars, state, edit, answer(id, value), field(name, value), press(block), choose(block, option), watch(seconds, percent, ended), storageKey, later(fn, ms), resolveVideo }
const pic = (ctx, src, alt, cls) => (safeImage(src) ? h('img', { src, alt: alt || '', class: cls, loading: ctx.edit ? null : 'lazy' }) : null);
const hole = (ctx, words) => (ctx.edit ? h('div', { class: 'qz-ph' }, words) : null);

function videoEl(ctx, p, tall) {
  if (!p.src) return hole(ctx, ctx.t('q.video'));
  const v = ctx.resolveVideo(p.src);
  if (!v) return hole(ctx, ctx.t('p.badVideo'));
  const box = h('div', { class: 'qz-v' + (tall ? ' tall' : '') });
  if (v.kind === 'file') {
    const el = h('video', { src: v.src, controls: true, playsinline: true, preload: 'metadata', poster: safeImage(p.poster || v.poster) || null });
    el.addEventListener('timeupdate', () => ctx.watch(el.currentTime, el.duration ? (el.currentTime / el.duration) * 100 : 0, false));
    el.addEventListener('ended', () => ctx.watch(el.duration, 100, true));
    box.append(el);
  } else {
    const frame = h('iframe', { src: ctx.edit ? null : v.src, title: ctx.t('b.video'), allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
    box.append(frame);
    if (ctx.edit) box.append(h('div', { class: 'qz-ph', style: { position: 'absolute', inset: 0, color: '#fff' } }, v.provider));
    // The app's own VSL player reports its position: postMessage({ type: 'vsl:time', seconds, percent, ended }, '*')
    if (v.origin) ctx.listen((e) => { if (ctx.ownFrame(e.source) && e.origin === v.origin && e.data?.type === 'vsl:time') ctx.watch(Number(e.data.seconds) || 0, percent(e.data.percent), !!e.data.ended); });
    else if (!ctx.edit) ctx.clock(); // other players: count the time the step has been open
  }
  return box;
}

function options(ctx, b) {
  const p = b.props, chosen = [].concat(ctx.state.answers[b.id] ?? []);
  return h('div', { class: 'qz-opts', 'data-l': p.layout, role: p.multiple ? 'group' : 'radiogroup', 'aria-label': interpolate(p.question || p.name || ctx.t('b.choice'), ctx.vars) }, p.options.map((o) => {
    const on = chosen.includes(o.id);
    const media = p.layout === 'cards' ? pic(ctx, o.image, '', 'qz-pic') || h('div', { class: 'qz-pic no', 'aria-hidden': 'true' }, o.emoji || '') : o.image ? pic(ctx, o.image, '') : o.emoji ? h('em', { 'aria-hidden': 'true' }, o.emoji) : null;
    return h('button', { type: 'button', class: 'qz-o', role: p.multiple ? 'checkbox' : 'radio', 'aria-checked': String(on), 'data-o': o.id, onclick: () => ctx.choose(b, o) }, media, p.marker ? h('i', { 'aria-hidden': 'true' }, '✓') : null, h('span', { html: rich(o.label, ctx.vars) }));
  }));
}
const ask = (ctx, p) => [p.question ? h('h2', { class: 'qz-q', html: rich(p.question, ctx.vars) }) : null, p.help ? h('p', { class: 'qz-help', html: rich(p.help, ctx.vars) }) : null];

export const RENDER = {
  choice: (ctx, b) => [ask(ctx, b.props), options(ctx, b)],
  videoChoice(ctx, b) {
    const box = h('div', { hidden: !ctx.edit && Number(b.props.showAt) > 0 }, ask(ctx, b.props), options(ctx, b));
    ctx.onWatch((s, _p, ended) => { if (s >= Number(b.props.showAt) || ended) box.hidden = false; if (ended && b.props.fallback && ctx.state.answers[b.id] === undefined) ctx.leave(b.props.fallback, b); });
    return [videoEl(ctx, b.props, b.props.vertical), box];
  },
  scale(ctx, b) {
    const p = b.props, lo = Number(p.min), hi = Math.min(Number(p.max), lo + 10), now = ctx.state.answers[b.id], stars = p.style === 'stars';
    const row = h('div', { class: 'qz-sc' + (stars ? ' stars' : ''), role: 'radiogroup', 'aria-label': p.question });
    for (let n = lo; n <= hi; n++) row.append(h('button', { type: 'button', role: 'radio', 'aria-checked': String(now === n), 'aria-label': String(n), class: stars && now >= n ? 'on' : null, onclick: () => ctx.answer(b, n) }, stars ? '★' : String(n)));
    return [ask(ctx, p), row, p.low || p.high ? h('div', { class: 'qz-ends' }, h('span', null, p.low), h('span', null, p.high)) : null];
  },
  slider(ctx, b) {
    const p = b.props, v = ctx.state.answers[b.id] ?? p.start, out = h('output', null, `${v} ${p.unit}`);
    return [ask(ctx, p), h('div', { class: 'qz-r' }, out, h('input', { type: 'range', min: p.min, max: p.max, step: p.step || 1, value: v, 'aria-label': p.question, oninput: (e) => { out.textContent = `${e.target.value} ${p.unit}`; }, onchange: (e) => ctx.answer(b, Number(e.target.value), true) }))];
  },
  form(ctx, b) {
    const type = { email: 'email', phone: 'tel', number: 'number', date: 'date' }, auto = { email: 'email', phone: 'tel', text: 'on' };
    return h('div', { class: 'qz-f' }, b.props.fields.map((f) => h('label', null, h('span', null, f.label + (f.required ? ' *' : '')),
      h(f.kind === 'textarea' ? 'textarea' : 'input', { type: f.kind === 'textarea' ? null : type[f.kind] || 'text', name: f.name, autocomplete: f.name === 'name' ? 'name' : auto[f.kind] || 'off', placeholder: f.kind === 'phone' ? '+244 …' : null, value: ctx.state.fields[f.name] ?? '', 'aria-required': String(!!f.required), oninput: (e) => ctx.field(f.name, e.target.value) }),
      h('p', { class: 'qz-err', 'data-f': f.name, role: 'alert' }))),
    b.props.consentText ? h('div', null, h('label', { class: 'qz-c' }, h('input', { type: 'checkbox', checked: !!ctx.state.fields.consent, onchange: (e) => ctx.field('consent', e.target.checked) }), h('span', { html: rich(b.props.consentText, ctx.vars) })), h('p', { class: 'qz-err', 'data-f': 'consent', role: 'alert' })) : null);
  },
  heading: (ctx, b) => h('h1', { class: 'qz-h', 'data-s': b.props.size, style: { 'text-align': b.props.align }, html: rich(b.props.text, ctx.vars) }),
  text: (ctx, b) => h('p', { class: 'qz-t', 'data-s': b.props.size, style: { 'text-align': b.props.align }, html: rich(b.props.text, ctx.vars) }),
  image: (ctx, b) => { const i = pic(ctx, b.props.src, b.props.alt, 'qz-m'); if (i && b.props.ratio !== 'auto') i.style.aspectRatio = b.props.ratio; return i || hole(ctx, ctx.t('q.image')); },
  video: (ctx, b) => videoEl(ctx, b.props, b.props.vertical),
  audio: (ctx, b) => h('div', { class: 'qz-card' }, h('p', null, h('strong', null, b.props.title)), /^https:\/\//.test(b.props.src) ? h('audio', { src: b.props.src, controls: true, preload: 'none', style: { width: '100%', 'margin-top': '8px' } }) : hole(ctx, ctx.t('f.src'))),
  alert: (ctx, b) => h('div', { class: 'qz-a', style: { '--k': { info: '#1f5fd6', success: '#14854a', warning: '#d18a00', danger: '#cc2b2b' }[b.props.tone] } }, h('p', { html: rich(b.props.text, ctx.vars) })),
  carousel(ctx, b) {
    const row = h('div', { class: 'qz-car', tabindex: 0, role: 'group', 'aria-label': ctx.t('b.carousel') }, b.props.slides.map((s) => h('figure', null, pic(ctx, s.image, s.text, 'qz-m') || hole(ctx, ctx.t('q.image')), s.text ? h('figcaption', null, interpolate(s.text, ctx.vars)) : null)));
    const every = Number(b.props.auto) * 1000;
    if (every && !ctx.edit && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      let held = false;
      for (const e of ['pointerdown', 'focusin', 'mouseenter']) row.addEventListener(e, () => { held = true; });
      const move = () => { if (!held) { const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 8; row.scrollTo({ left: end ? 0 : row.scrollLeft + row.clientWidth * 0.88, behavior: 'smooth' }); } ctx.later(move, every); };
      ctx.later(move, every);
    }
    return row;
  },
  space: (ctx, b) => h('div', { style: { height: b.props.height + 'px', ...(b.props.line ? { background: 'linear-gradient(color-mix(in srgb,var(--qz-text) 18%,transparent),color-mix(in srgb,var(--qz-text) 18%,transparent)) center/100% 1px no-repeat' } : {}) } }),
  benefits: (ctx, b) => h('ul', { class: 'qz-li' }, b.props.items.map((i) => h('li', null, h('b', { 'aria-hidden': 'true' }, b.props.icon), h('span', { html: rich(i.text, ctx.vars) })))),
  testimonials: (ctx, b) => b.props.items.filter((i) => i.text || ctx.edit).map((i) => h('div', { class: 'qz-card' }, h('div', { class: 'qz-who' }, pic(ctx, i.photo, i.name), h('div', null, i.name || '…', Number(i.stars) ? h('small', { 'aria-label': i.stars + '/5' }, '★'.repeat(Math.min(5, Number(i.stars)))) : null)), h('p', null, i.text || '…'))),
  beforeAfter(ctx, b) {
    if (!safeImage(b.props.before) || !safeImage(b.props.after)) return hole(ctx, ctx.t('b.beforeAfter'));
    const box = h('div', { class: 'qz-ba' }, pic(ctx, b.props.before, b.props.labelBefore), pic(ctx, b.props.after, b.props.labelAfter), h('span', null, b.props.labelBefore), h('span', null, b.props.labelAfter));
    box.append(h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': ctx.t('b.beforeAfter'), oninput: (e) => box.style.setProperty('--x', e.target.value + '%') }));
    return box;
  },
  price: (ctx, b) => { const p = b.props, x = (s) => interpolate(s, ctx.vars); return h('div', { class: 'qz-card qz-price' + (p.highlight ? ' hi' : '') }, p.ribbon ? h('header', null, x(p.ribbon)) : null, h('div', null, h('p', null, h('b', null, x(p.title))), p.old ? h('s', null, `${x(p.old)} ${p.currency}`) : null, h('strong', null, x(p.price), ' ', h('small', null, p.currency)), p.note ? h('p', null, x(p.note)) : null)); },
  timer(ctx, b) {
    const p = b.props, box = h('div', { class: 'qz-tm', role: 'timer' });
    // The visitor's deadline is kept, so reloading the page does not start it again.
    const end = p.mode === 'date' ? Date.parse(p.until) || 0 : ctx.deadline(b.id, Number(p.minutes) * 60_000);
    const draw = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      if (!s) { box.replaceChildren(h('p', null, h('strong', null, p.expired))); return; }
      const parts = [[Math.floor(s / 86400), 'q.day'], [Math.floor(s / 3600) % 24, 'q.hour'], [Math.floor(s / 60) % 60, 'q.min'], [s % 60, 'q.sec']].filter(([n, k], i) => i > 1 || n || (k === 'q.hour' && s > 86400));
      box.replaceChildren(h('p', null, p.text), h('div', null, parts.map(([n, k]) => h('b', null, String(n).padStart(2, '0'), h('small', null, ctx.t(k))))));
      if (!ctx.edit) ctx.later(draw, 1000);
    };
    draw();
    return box;
  },
  faq: (ctx, b) => b.props.items.map((i) => h('details', { class: 'qz-faq' }, h('summary', null, i.q), h('p', { html: rich(i.a, ctx.vars) }))),
  loading(ctx, b) {
    const p = b.props, fill = h('i', { style: { width: ctx.edit ? '60%' : '0%' } }), num = h('span', null, ctx.edit ? '60%' : '0%'), list = p.items.map((i) => h('li', null, h('b', { 'aria-hidden': 'true' }, '✓'), h('span', { html: rich(i.text, ctx.vars) })));
    if (!ctx.edit) {
      const start = Date.now(), ms = Math.max(300, Number(p.seconds) * 1000);
      const tick = () => { const k = Math.min(1, (Date.now() - start) / ms); fill.style.width = k * 100 + '%'; num.textContent = Math.round(k * 100) + '%'; list.forEach((li, i) => li.classList.toggle('ok', k >= (i + 1) / list.length)); if (k < 1) ctx.later(tick, 80); else if (p.advance) ctx.leave(null, b); };
      ctx.later(tick, 80);
    }
    return h('div', { class: 'qz-ld', role: 'status' }, h('header', null, h('span', { html: rich(p.text, ctx.vars) }), num), h('div', { class: 'qz-bar' }, fill), list.length ? h('ul', { class: 'qz-li' }, list) : null);
  },
  chart(ctx, b) {
    const p = b.props, val = (s) => percent(interpolate(s, ctx.vars));
    if (p.style === 'bars') return h('div', { class: 'qz-br' }, p.items.map((i) => h('div', null, h('span', null, interpolate(i.label, ctx.vars)), h('b', null, val(i.value) + '%'), h('div', { class: 'qz-bar', style: { 'grid-column': '1/-1' } }, h('i', { style: { width: val(i.value) + '%' } })))));
    if (p.style === 'donut') {
      const total = p.items.reduce((a, i) => a + val(i.value), 0) || 1, tints = [100, 62, 38, 22]; let at = 0;
      return h('div', { class: 'qz-ch', style: { display: 'grid', 'grid-template-columns': '40% 1fr', gap: '18px', 'align-items': 'center' } }, h('svg', { viewBox: '0 0 42 42', 'aria-hidden': 'true' }, p.items.map((i, n) => { const s = (val(i.value) / total) * 100, c = h('circle', { cx: 21, cy: 21, r: 15.9, fill: 'none', 'stroke-width': 8, 'stroke-dasharray': `${s} ${100 - s}`, 'stroke-dashoffset': 25 - at, style: { stroke: `color-mix(in srgb,var(--qz-primary) ${tints[n % 4]}%,var(--qz-bg))` } }); at += s; return c; })),
        h('ul', { class: 'qz-li' }, p.items.map((i, n) => h('li', null, h('b', { style: { color: `color-mix(in srgb,var(--qz-primary) ${tints[n % 4]}%,var(--qz-bg))` } }, '●'), h('span', null, interpolate(i.label, ctx.vars) + ' ', h('strong', null, Math.round((val(i.value) / total) * 100) + '%'))))));
    }
    const v = ctx.edit && /\{\{/.test(p.value) ? 45 : val(p.value), X = (n) => 14 + n * 3.32, Y = (n) => 150 - 118 * (n / 100) ** 1.6, id = 'g' + b.id;
    const pts = Array.from({ length: 41 }, (_, i) => `${X(i * 2.5).toFixed(1)} ${Y(i * 2.5).toFixed(1)}`).join('L'), lx = Math.max(34, Math.min(326, X(v)));
    return h('div', { class: 'qz-ch' }, h('svg', { viewBox: '0 0 360 178', role: 'img', 'aria-label': `${p.you}: ${v}%` }, h('defs', null, h('linearGradient', { id }, h('stop', { offset: 0, 'stop-color': '#d43a2f' }), h('stop', { offset: 0.5, 'stop-color': '#e8b100' }), h('stop', { offset: 1, 'stop-color': '#1f9d55' }))),
      h('path', { d: `M${pts}L346 154L14 154Z`, fill: `url(#${id})`, opacity: 0.22 }), h('path', { d: 'M' + pts, fill: 'none', stroke: `url(#${id})`, 'stroke-width': 5, 'stroke-linecap': 'round' }),
      h('circle', { cx: X(v), cy: Y(v), r: 9, fill: '#fff', stroke: '#14161c', 'stroke-width': 5 }), h('rect', { x: lx - 32, y: Y(v) - 42, width: 64, height: 24, rx: 7, fill: '#14161c' }), h('text', { x: lx, y: Y(v) - 25, 'text-anchor': 'middle', style: { fill: '#fff' } }, p.you),
      h('text', { x: 14, y: 174 }, p.left), h('text', { x: 346, y: 174, 'text-anchor': 'end' }, p.right)));
  },
  level: (ctx, b) => { const v = ctx.edit && /\{\{/.test(b.props.value) ? 60 : percent(interpolate(b.props.value, ctx.vars)); return h('div', { class: 'qz-lv' }, h('p', null, h('strong', null, interpolate(b.props.title, ctx.vars) + ' '), v + '%'), h('div', { class: 'qz-track', role: 'img', 'aria-label': v + '%' }, h('i', { style: { left: `clamp(13px,${v}%,calc(100% - 13px))` } })), h('div', { class: 'qz-ends' }, h('span', null, b.props.low), h('span', null, b.props.high))); },
  metrics: (ctx, b) => h('div', { class: 'qz-mt' }, b.props.items.map((i) => h('div', null, h('b', null, interpolate(i.value, ctx.vars)), interpolate(i.label, ctx.vars)))),
  button: (ctx, b) => h('button', { type: 'button', class: 'qz-btn' + (b.props.pulse ? ' pulse' : ''), 'data-go': '', onclick: () => ctx.press(b), html: rich(b.props.text, ctx.vars) }),
  // The owner's own code runs in a frame without access to the quiz, its answers or its cookies.
  code: (ctx, b) => (b.props.html && !ctx.edit ? h('iframe', { sandbox: 'allow-scripts allow-popups allow-forms', srcdoc: b.props.html, title: ctx.t('b.code'), style: { width: '100%', height: (Number(b.props.height) || 200) + 'px', border: 0 } }) : hole(ctx, '</>')),
};

export function renderBlock(ctx, b) {
  return h('section', { class: 'qz-b' + (b.type === 'button' && b.props.sticky ? ' sticky' : ''), 'data-b': b.id, 'data-w': b.width || 100 }, RENDER[b.type](ctx, b), isChoice(b) || b.type === 'scale' ? h('p', { class: 'qz-err', role: 'alert' }) : null);
}

export function topBar(funnel, step, { value, canBack, onBack, t }) {
  const H = { ...funnel.header, ...(step?.header || {}) }, logo = H.logo && safeImage(funnel.theme.logo);
  if (!logo && !H.progress && !(H.back && canBack)) return null;
  return h('header', { class: 'qz-top' }, H.back && canBack ? h('button', { type: 'button', class: 'qz-back', 'aria-label': t('q.back'), onclick: onBack, html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5m7 7-7-7 7-7"/></svg>' }) : null,
    logo ? h('img', { class: 'qz-logo', src: logo, alt: funnel.name, style: { height: funnel.theme.logoHeight + 'px' } }) : null,
    H.progress ? h('div', { class: 'qz-bar', role: 'progressbar', 'aria-label': t('q.progress'), 'aria-valuenow': Math.round(value * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: value * 100 + '%' } })) : null);
}

const PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck', 'fbclid', 'gclid', 'ttclid'];
export const readParams = (search) => Object.fromEntries([...new URLSearchParams(search)].filter(([k]) => PARAMS.includes(k)).map(([k, v]) => [k, v.slice(0, 300)]));

/**
 * mountQuiz(element, funnel, options)
 *  mode        'live' | 'preview'. Preview never opens links and never loads pixels.
 *  onEvent     (event) => void. See references/tracking-analytics.md for the list.
 *  pixels      object from site/pixels.js: { ask, accept(), track(name, data, id) }
 *  resolveVideo(link) => { kind, src, origin? }  lets the host open links from its own VSL builder
 *  navigate(url, newTab)
 */
export function mountQuiz(root, funnel, o = {}) {
  const live = o.mode !== 'preview', t = translator(o.lang || funnel.locale), store = safeStorage(o.storage), key = `qz:${funnel.id}`;
  const params = o.params || (live ? readParams(location.search) : {});
  let state = newState(funnel, params), ended = false, bag = null;
  if (o.startAt && stepById(funnel, o.startAt)) state = { ...state, stepId: o.startAt, history: [o.startAt] };
  let visitor = store.get(key + ':v'); if (!visitor) store.set(key + ':v', (visitor = uid('v') + uid()));
  const sid = uid('s') + uid();
  let started = false, videoMark = 0, leadSent = '';
  const send = (type, extra = {}) => {
    if (!started && ['answer', 'lead', 'click'].includes(type)) { started = true; send('start'); }
    const e = { id: uid('e') + uid(), sid, vid: visitor, type, at: Date.now(), stepId: state.stepId, ...extra };
    o.onEvent?.(e);
    return e;
  };

  const app = h('div', { class: 'qz' + (live ? ' qz-live' : '') });
  root.replaceChildren(h('style', null, QUIZ_CSS), app);
  applyTheme(app, funnel.theme);

  function clean() { bag?.timers.forEach(clearTimeout); bag?.listeners.forEach((f) => removeEventListener('message', f)); bag = { timers: [], listeners: [], watchers: [], waiting: [] }; }
  const later = (fn, ms) => bag.timers.push(setTimeout(fn, ms));

  function leave(target, block, optionId) {
    const own = block?.props.target; // in the test window, say when the link is still to be filled in
    if (!live && !target && ((own?.type === 'url' && !own.url) || (own?.type === 'whatsapp' && !own.phone))) { toast(t('e.bad-link')); return; }
    const next = target || resolveNext(funnel, state, { blockId: block?.id, optionId });
    if (next.type === 'step') { state = goTo(state, next.id); draw(); return; }
    if (next.type === 'end') { finish(); return; }
    const vars = computeVars(funnel, state), url = buildUrl(next, vars, { sid, pass: params });
    if (!url) return;
    const e = send('click', { blockId: block?.id, data: { kind: next.type } });
    if (live) {
      if (block?.props.event) o.pixels?.track(block.props.event, {}, e.id);
      complete();
      (o.navigate || ((u, tab) => (tab ? window.open(u, '_blank', 'noopener') : location.assign(u))))(url, next.newTab);
    } else { complete(); toast(`${t('q.demo')}: ${url}`); }
  }
  let completed = false;
  const complete = () => { if (!completed) { completed = true; send('complete', { data: resultData() }); } };
  const resultData = () => { const v = computeVars(funnel, state); return { score: v.score, profile: v.profileId }; };
  function finish() {
    complete(); ended = true;
    if (!stepById(funnel, state.stepId)?.blocks.some((b) => b.type === 'button' && ['url', 'whatsapp'].includes(b.props.target?.type))) { clean(); app.replaceChildren(h('main', { class: 'qz-main' }, h('div', { class: 'qz-b' }, h('p', { class: 'qz-q' }, t('q.end'))))); }
  }
  function toast(text) { app.querySelector('.qz-toast')?.remove(); const el = h('div', { class: 'qz-toast', role: 'status' }, text); app.append(el); setTimeout(() => el.remove(), 6000); }

  function check() {
    const list = problems(funnel, state);
    app.querySelectorAll('.qz-err').forEach((el) => { el.textContent = ''; });
    for (const p of list) { const el = app.querySelector(`[data-b="${p.blockId}"] ${p.field ? `.qz-err[data-f="${CSS.escape(p.field)}"]` : '.qz-err'}`); if (el) el.textContent = t('q.' + p.code); }
    const first = list[0] && app.querySelector(`[data-b="${list[0].blockId}"]`);
    if (first) { (list[0].field && first.querySelector(`[name="${CSS.escape(list[0].field)}"]`))?.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return !list.length;
  }
  function lead(step) {
    const form = visibleBlocks(step, computeVars(funnel, state)).filter((b) => b.type === 'form');
    if (!form.length) return;
    const fields = Object.fromEntries(form.flatMap((b) => b.props.fields).map((f) => [f.name, String(state.fields[f.name] ?? '').trim()]).filter(([, v]) => v));
    if (state.fields.consent) fields.consent = true;
    const mark = JSON.stringify(fields);
    if (!Object.keys(fields).length || mark === leadSent) return;
    leadSent = mark;
    const e = send('lead', { data: { fields, ...resultData() } });
    if (live) o.pixels?.track('Lead', {}, e.id);
  }

  function draw() {
    clean();
    const step = stepById(funnel, state.stepId), vars = computeVars(funnel, state), openedAt = Date.now();
    const redrawIfNeeded = (before) => { const now = visibleBlocks(step, computeVars(funnel, state)).map((b) => b.id).join(); if (now !== before) body(); };
    let last = null;
    const ctx = {
      t, edit: false, get vars() { return computeVars(funnel, state); }, get state() { return state; }, later,
      resolveVideo: o.resolveVideo || ((s) => parseVideo(s)),
      listen: (f) => { addEventListener('message', f); bag.listeners.push(f); },
      ownFrame: (w) => [...main.querySelectorAll('iframe')].some((x) => x.contentWindow === w),
      onWatch: (f) => bag.watchers.push(f),
      watch(seconds, pc, done) {
        last = [seconds, pc, done];
        for (const f of bag.watchers) f(seconds, pc, done);
        for (const w of bag.waiting) if (w.from === 'video' && (seconds >= w.at || done)) w.el.hidden = false;
        const q = Math.floor(pc / 25) * 25; if (q > videoMark) { videoMark = q; send('video', { data: { percent: q } }); }
      },
      clock() { const f = () => { const s = (Date.now() - openedAt) / 1000; for (const w of bag.watchers) w(s, 0, false); for (const w of bag.waiting) if (w.from === 'video' && s >= w.at) w.el.hidden = false; later(f, 500); }; later(f, 500); },
      deadline(id, ms) { const k = `${key}:t:${id}`; let end = Number(store.get(k)); if (!end) store.set(k, (end = Date.now() + ms)); return end; },
      field(name, value) { state = { ...state, fields: { ...state.fields, [name]: value } }; refresh(); },
      answer(b, value, quiet) { state = { ...state, answers: { ...state.answers, [b.id]: value } }; send('answer', { blockId: b.id, data: { value } }); if (!quiet) body(b.id); refresh(); },
      choose(b, opt) {
        const before = visibleBlocks(step, computeVars(funnel, state)).map((x) => x.id).join();
        if (b.props.multiple) {
          let list = [].concat(state.answers[b.id] ?? []); const max = Number(b.props.max) || 0;
          list = list.includes(opt.id) ? list.filter((x) => x !== opt.id) : max && list.length >= max ? list : [...list, opt.id];
          state = { ...state, answers: { ...state.answers, [b.id]: list } };
          send('answer', { blockId: b.id, data: { value: list } });
          paint(b, list); redrawIfNeeded(before); refresh();
        } else {
          state = { ...state, answers: { ...state.answers, [b.id]: opt.id } };
          send('answer', { blockId: b.id, data: { value: opt.id } });
          paint(b, [opt.id]); redrawIfNeeded(before); refresh();
          const waits = visibleBlocks(step, computeVars(funnel, state)).some((x) => x.id !== b.id && (x.type === 'button' || x.type === 'form' || isChoice(x) || x.type === 'scale' || x.type === 'slider'));
          if (!waits) later(() => leave(null, b, opt.id), 260); // long enough to see the choice
        }
      },
      press(b) {
        if (!check()) return;
        lead(step);
        if (b.props.event && live && !['url', 'whatsapp'].includes(b.props.target?.type)) o.pixels?.track(b.props.event, {}, uid('e') + uid());
        leave(null, b);
      },
      leave,
    };
    const paint = (b, ids) => app.querySelectorAll(`[data-b="${b.id}"] .qz-o`).forEach((el) => el.setAttribute('aria-checked', String(ids.includes(el.dataset.o))));
    const main = h('main', { class: 'qz-main qz-in', tabindex: -1 });
    const shown = new Set();
    function body(focusId) {
      bag.timers.splice(0).forEach(clearTimeout); // a redraw starts its own timers
      bag.listeners.splice(0).forEach((f) => removeEventListener('message', f));
      bag.waiting = []; bag.watchers = [];
      const keepMedia = new Map([...main.querySelectorAll('.qz-v')].map((v) => [v.closest('.qz-b').dataset.b, v]));
      main.replaceChildren(...step.blocks.filter((b) => testRule(b.showIf, ctx.vars)).map((b) => {
        const el = renderBlock(ctx, b), wait = Number(b.delay) || 0;
        const old = keepMedia.get(b.id), fresh = old && el.querySelector('.qz-v'); if (fresh) fresh.replaceWith(old);
        if (wait && !shown.has(b.id)) {
          el.hidden = true;
          if (b.delayFrom === 'video') bag.waiting.push({ el, at: wait, from: 'video' });
          else later(() => { el.hidden = false; shown.add(b.id); }, Math.max(0, wait * 1000 - (Date.now() - openedAt)));
        }
        return el;
      }));
      if (last) { for (const f of bag.watchers) f(...last); for (const w of bag.waiting) if (last[0] >= w.at || last[2]) w.el.hidden = false; }
      if (focusId) main.querySelector(`[data-b="${focusId}"] [aria-checked=true]`)?.focus({ preventScroll: true });
    }
    const refresh = () => { const ok = !problems(funnel, state).length; main.querySelectorAll('[data-go]').forEach((el) => el.setAttribute('aria-disabled', String(!ok))); };
    body();
    const bar = topBar(funnel, step, { value: progress(funnel, state), canBack: state.history.length > 1, onBack: () => { state = goBack(state); draw(); }, t });
    const legal = funnel.settings.privacyUrl && /^https?:\/\//.test(funnel.settings.privacyUrl) ? h('a', { href: funnel.settings.privacyUrl, target: '_blank', rel: 'noopener' }, t('q.privacy')) : null;
    const foot = legal || funnel.theme.credit ? h('footer', { class: 'qz-foot' }, funnel.theme.credit, legal && funnel.theme.credit ? ' · ' : null, legal) : null;
    const cookies = app.querySelector('.qz-ck');
    app.replaceChildren(...[bar, main, foot, cookies].filter(Boolean));
    refresh();
    send('step', { data: { history: state.history } });
    if (state.history.length > 1) { main.focus({ preventScroll: true }); if (live) scrollTo({ top: 0 }); root.scrollTop = 0; }
    // Reaching the end of the map counts as finishing, unless a form is still waiting there.
    if (funnel.steps.length > 1 && progress(funnel, state) === 1 && !step.blocks.some((b) => b.type === 'form')) complete();
  }

  send('view', { data: { params, device: innerWidth < 640 ? 'mobile' : innerWidth < 1024 ? 'tablet' : 'desktop' } });
  draw();
  if (live && o.pixels?.ask) {
    const box = h('div', { class: 'qz-ck', role: 'region', 'aria-label': t('q.cookies') }, h('span', null, t('q.cookies')), h('button', { type: 'button', onclick: () => { o.pixels.accept(); box.remove(); } }, t('q.accept')), h('button', { type: 'button', onclick: () => { o.pixels.refuse(); box.remove(); } }, t('q.refuse')));
    app.append(box);
  }
  return { get state() { return state; }, get ended() { return ended; }, sid, destroy() { clean(); root.replaceChildren(); } };
}

export function safeStorage(s) {
  const mem = new Map(); let real = s;
  try { real ??= localStorage; real.setItem('qz:test', '1'); real.removeItem('qz:test'); } catch { real = null; }
  return { get: (k) => { try { return real ? real.getItem(k) : mem.get(k); } catch { return mem.get(k); } }, set: (k, v) => { mem.set(k, String(v)); try { real?.setItem(k, v); } catch { /* full or blocked */ } } };
}
