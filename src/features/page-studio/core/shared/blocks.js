// Original section library, used by "Recriar com IA" and by "Add section" in the editor.
// Every section is drawn from: a theme (colours, shapes, type) + a content object (the user's words).
// Anything the user has not supplied shows as [guidance]; preflight will not call a page ready while any remains.
// In titles, *words* between asterisks get the highlight style.
const D = {
  pt: {
    nav: { brand: '[A tua marca]', cta: '[Quero começar]' },
    hero: { eyebrow: '[Aviso curto]', title: '[Promessa principal:] *[o resultado que o cliente quer]*', sub: '[Explica em duas frases para quem é e como funciona.]', cta: '[Quero começar]', points: [] },
    strip: { items: ['[Tema]', '[Tema]', '[Tema]', '[Tema]'] },
    steps: { eyebrow: '', title: '[Como funciona]', sub: '', items: [{ title: '[Passo]', text: '[Explica com um exemplo concreto.]' }] },
    benefits: { eyebrow: '', title: '[O que o cliente ganha]', sub: '', items: [{ title: '[Benefício]', text: '[Explica com um exemplo concreto.]' }] },
    gallery: { eyebrow: '', title: '[Vê o produto]', sub: '', images: [] },
    video: { eyebrow: '', title: '[Título do vídeo]', sub: '' }, videos: { eyebrow: '', title: '[Título dos vídeos]', sub: '' },
    text: { eyebrow: '', title: '[Título da secção]', sub: '[Conta a história, o problema ou o método com as tuas palavras.]' },
    proof: { eyebrow: '', title: '[O que dizem os clientes]', items: [{ title: '[Nome e cidade]', text: '[Testemunho real, com autorização de quem o escreveu]' }] },
    offer: { eyebrow: '', title: '[Título da oferta]', sub: '', name: '[Nome da oferta]', price: '[Preço]', note: '', items: ['[O que está incluído]'], cta: '[Quero comprar]' },
    guarantee: { title: '[Garantia]', sub: '[Prazo e condições reais da garantia]' },
    faq: { eyebrow: '', title: 'Perguntas frequentes', items: [{ title: '[Pergunta que os clientes fazem]', text: '[Resposta direta]' }] },
    form: { title: '[Recebe mais informações]', sub: '', cta: 'Enviar' }, cta: { title: '[Último convite]', sub: '', cta: '[Quero começar]' },
    footer: { brand: '[A tua marca]', note: '' },
    ui: { name: 'Nome', phone: 'WhatsApp', privacy: 'Privacidade', contact: 'Contacto', photo: 'Imagem a substituir' },
  },
  en: {
    nav: { brand: '[Your brand]', cta: '[Get started]' },
    hero: { eyebrow: '[Short notice]', title: '[Main promise:] *[the result the customer wants]*', sub: '[Say in two sentences who it is for and how it works.]', cta: '[Get started]', points: [] },
    strip: { items: ['[Topic]', '[Topic]', '[Topic]', '[Topic]'] },
    steps: { eyebrow: '', title: '[How it works]', sub: '', items: [{ title: '[Step]', text: '[Explain with a concrete example.]' }] },
    benefits: { eyebrow: '', title: '[What the customer gains]', sub: '', items: [{ title: '[Benefit]', text: '[Explain with a concrete example.]' }] },
    gallery: { eyebrow: '', title: '[See the product]', sub: '', images: [] },
    video: { eyebrow: '', title: '[Video title]', sub: '' }, videos: { eyebrow: '', title: '[Title for the videos]', sub: '' },
    text: { eyebrow: '', title: '[Section title]', sub: '[Tell the story, the problem or the method in your own words.]' },
    proof: { eyebrow: '', title: '[What customers say]', items: [{ title: '[Name and city]', text: '[A real testimonial, used with permission]' }] },
    offer: { eyebrow: '', title: '[Offer title]', sub: '', name: '[Offer name]', price: '[Price]', note: '', items: ['[What is included]'], cta: '[Buy now]' },
    guarantee: { title: '[Guarantee]', sub: '[Real guarantee period and terms]' },
    faq: { eyebrow: '', title: 'Frequently asked questions', items: [{ title: '[A question customers ask]', text: '[Straight answer]' }] },
    form: { title: '[Get more information]', sub: '', cta: 'Send' }, cta: { title: '[Last invitation]', sub: '', cta: '[Get started]' },
    footer: { brand: '[Your brand]', note: '' },
    ui: { name: 'Name', phone: 'WhatsApp', privacy: 'Privacy', contact: 'Contact', photo: 'Image to replace' },
  },
};
export const BLOCK_KINDS = Object.keys(D.pt).filter((k) => k !== 'ui');
/** Field names per section: the contract for AI-written copy. */
export const COPY_FIELDS = Object.fromEntries(BLOCK_KINDS.map((k) => [k, Object.keys(D.pt[k])]));

export const DEFAULT_PAGE_THEME = { ink: '#1B2A41', paper: '#FFFFFF', tint: '#F1F5F4', accent: '#0F766E', onAccent: '#FFFFFF', font: 'system-ui, sans-serif', headFont: 'inherit', emFont: 'inherit', emItalic: false, headWeight: 750, track: '-0.02em', h1: '60px', radius: '12px', btnRadius: '12px' };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rich = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const fill = (list, n) => (list.length >= n || !list.length ? list : rep0(list, n));
const rep0 = (list, n) => Array.from({ length: n }, (_, i) => list[i] ?? list[list.length - 1]);
const PLACEHOLDER = (label, w = 4, h = 5) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w * 160} ${h * 160}"><path fill="#8b939c" d="M0 0h${w * 160}v${h * 160}H0z"/><text x="50%" y="51%" font-family="sans-serif" font-size="34" text-anchor="middle" fill="#14181d">${label}</text></svg>`)}`;

export const BLOCK_CSS = `.ps-s{--mut:color-mix(in srgb,var(--ps-ink) 72%,var(--ps-paper));--line:color-mix(in srgb,var(--ps-ink) 18%,transparent);padding:clamp(60px,8vw,112px) 24px;background:var(--ps-paper);color:var(--ps-ink);font-family:var(--ps-font);font-size:18px;line-height:1.6}.ps-s,.ps-s *{box-sizing:border-box}.ps-tint{background:var(--ps-tint)}.ps-in{max-width:1160px;margin:0 auto}.ps-narrow{max-width:780px}.ps-s :is(h1,h2,h3){font-family:var(--ps-head);font-weight:var(--ps-weight);letter-spacing:var(--ps-track);line-height:1.06;margin:0;text-wrap:balance}.ps-s h1{font-size:clamp(38px,5.4vw,var(--ps-h1))}.ps-s h2{font-size:clamp(31px,4.2vw,calc(var(--ps-h1)*.78))}.ps-s h3{font-size:25px;line-height:1.15}.ps-s em{font-family:var(--ps-em);font-style:var(--ps-emstyle);font-weight:var(--ps-emweight);color:var(--ps-accent);letter-spacing:-.01em}.ps-s p{margin:0;color:var(--mut);max-width:62ch;text-wrap:pretty}.ps-s img{display:block;width:100%;height:auto;border-radius:var(--ps-radius);object-fit:cover}.ps-eye{display:inline-block;margin-bottom:22px;padding:7px 15px;border:1px solid var(--line);border-radius:99px;font-size:14px;font-weight:600;color:var(--ps-ink)}.ps-top{display:grid;grid-template-columns:1.35fr 1fr;gap:20px 64px;align-items:end;margin-bottom:52px}.ps-top.ps-one{grid-template-columns:1fr}.ps-hero{display:grid;grid-template-columns:1.08fr .92fr;gap:64px;align-items:center}.ps-hero p{margin:26px 0 32px;font-size:20px}.ps-hero.ps-center{grid-template-columns:1fr;text-align:center;justify-items:center}.ps-hero img{aspect-ratio:5/6}.ps-points{display:flex;flex-wrap:wrap;gap:10px 26px;margin:28px 0 0;padding:0;list-style:none;font-size:16px;color:var(--mut)}.ps-points li::before,.ps-list li::before{content:"";display:inline-block;width:13px;height:7px;margin-right:12px;border:solid var(--tick,var(--ps-accent));border-width:0 0 2.5px 2.5px;transform:rotate(-45deg) translate(2px,-3px)}.ps-btn{display:inline-block;padding:17px 30px;border:0;border-radius:var(--ps-btn);background:var(--ps-accent);color:var(--ps-on-accent);font:inherit;font-weight:700;line-height:1.3;text-align:center;text-decoration:none;cursor:pointer;transition:filter .15s}.ps-btn:hover{filter:brightness(1.1)}.ps-btn:focus-visible,.ps-s :is(a,summary,input):focus-visible{outline:3px solid var(--ps-ink);outline-offset:3px}.ps-grid{display:grid;gap:22px;grid-template-columns:repeat(var(--c,3),minmax(0,1fr));list-style:none;margin:0;padding:0}.ps-card{display:flex;flex-direction:column;gap:14px;padding:32px;border:1px solid var(--line);border-radius:var(--ps-radius);background:var(--ps-tint)}.ps-tint .ps-card{background:var(--ps-paper)}.ps-steps .ps-card{min-height:330px}.ps-steps .ps-card>b{margin-bottom:auto;font-size:16px;font-variant-numeric:tabular-nums;color:var(--mut)}.ps-vivid>:nth-child(3n+2){background:var(--ps-accent)!important;color:var(--ps-on-accent);border-color:transparent}.ps-vivid>:nth-child(3n+2) :is(p,b){color:inherit!important}.ps-vivid>:nth-child(3n){background:var(--ps-ink)!important;color:var(--ps-paper);border-color:transparent}.ps-vivid>:nth-child(3n) :is(p,b){color:inherit!important}.ps-plain>li{padding-top:20px;border-top:1px solid var(--line)}.ps-plain h3{margin-bottom:10px}.ps-band{padding:22px 0;overflow:hidden;background:var(--ps-accent);color:var(--ps-on-accent)}.ps-run{display:flex;width:max-content;animation:ps-run 46s linear infinite}.ps-run>span{display:flex;flex:none}.ps-run b{padding:0 30px;white-space:nowrap;font-family:var(--ps-head);font-size:27px;font-weight:var(--ps-weight)}.ps-roll{overflow:hidden;margin:0 calc(50% - 50vw);width:100vw;max-width:none}.ps-roll+.ps-roll{margin-top:22px}.ps-roll+.ps-roll .ps-run{animation-direction:reverse}.ps-roll img{width:264px;aspect-ratio:4/5;margin-right:22px}:is(.ps-band,.ps-roll):hover .ps-run{animation-play-state:paused}@keyframes ps-run{to{transform:translateX(-50%)}}.ps-media{display:grid;grid-template-columns:1fr 1.15fr;gap:56px;align-items:center}.ps-offer{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center}.ps-deal{padding:40px;border-radius:var(--ps-radius);background:var(--ps-accent);color:var(--ps-on-accent);--tick:currentColor}.ps-deal p{color:inherit}.ps-price{font-family:var(--ps-head);font-size:clamp(44px,5.6vw,68px);font-weight:var(--ps-weight);letter-spacing:var(--ps-track);line-height:1.1;margin:10px 0 6px}.ps-list{list-style:none;margin:26px 0 30px;padding:24px 0 0;border-top:1px solid color-mix(in srgb,currentColor 30%,transparent);display:grid;gap:12px}.ps-deal .ps-btn{display:block;background:var(--ps-on-accent);color:var(--ps-accent)}.ps-faq{display:grid;grid-template-columns:.8fr 1.2fr;gap:56px}.ps-s details{border-bottom:1px solid var(--line)}.ps-s summary{display:flex;justify-content:space-between;gap:20px;padding:22px 0;font-size:20px;font-weight:650;cursor:pointer;list-style:none}.ps-s summary::-webkit-details-marker{display:none}.ps-s summary::after{content:"+";font-size:26px;line-height:1;color:var(--ps-accent)}.ps-s [open]>summary::after{content:"\\2013"}.ps-s details p{padding-bottom:24px}.ps-final{text-align:center}.ps-final p{margin:22px auto 32px}.ps-s label{display:block;font-weight:600;margin-bottom:16px}.ps-s input{display:block;width:100%;margin-top:7px;padding:14px;border:1px solid var(--mut);border-radius:10px;background:transparent;color:inherit;font:inherit}.ps-foot{display:flex;flex-wrap:wrap;gap:14px 28px;align-items:center;justify-content:space-between}.ps-foot a:not(.ps-btn){color:inherit}.ps-s.ps-nav{padding:16px 24px}.ps-nav strong{font-size:21px}.ps-nav .ps-btn{padding:12px 22px;font-size:16px}.ps-s.ps-end{padding:34px 24px;border-top:1px solid var(--line);font-size:15px}@media(prefers-reduced-motion:reduce){.ps-run{animation:none}.ps-band,.ps-roll{overflow-x:auto}}@media(max-width:820px){.ps-s{padding:60px 20px}.ps-hero,.ps-top,.ps-media,.ps-offer,.ps-faq{grid-template-columns:minmax(0,1fr);gap:30px}.ps-top{margin-bottom:34px}.ps-grid{grid-template-columns:minmax(0,1fr)}.ps-grid.ps-keep{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.ps-steps .ps-card{min-height:210px}.ps-hero img{aspect-ratio:1}.ps-deal{padding:28px 24px}.ps-roll img{width:190px;margin-right:14px}.ps-band{padding:18px 0}.ps-run b{font-size:22px;padding:0 20px}.ps-s.ps-nav{padding:12px 18px}}`;

export const VIDEO_SLOT = '<div data-ps-video data-ps-provider="" style="width:100%;aspect-ratio:16/9"></div>';
const slot = (v) => `<div data-ps-video data-ps-provider="" style="width:100%;aspect-ratio:${v ? '9/16' : '16/9'};border-radius:var(--ps-radius);overflow:hidden"></div>`;
const btn = (c, ev = 'Contact') => `<a class="ps-btn" href="${esc(c.href || '#')}" data-ps-event="${ev}">${esc(c.cta)}</a>`;
const eye = (c) => (c.eyebrow ? `<span class="ps-eye">${esc(c.eyebrow)}</span>` : '');
const top = (c) => `<div class="ps-top${c.sub ? '' : ' ps-one'}"><div>${eye(c)}<h2>${rich(c.title)}</h2></div>${c.sub ? `<p>${esc(c.sub)}</p>` : ''}</div>`;
const pic = (i, ui, w, h) => `<img src="${esc(i?.src || PLACEHOLDER(ui.photo, w, h))}" alt="${esc(i ? i.alt : ui.photo)}">`;
const items = (c, o, f) => fill(c.items, c.items.length > 1 ? 0 : o.columns).map(f).join('');

const B = {
  nav: (c) => `<div class="ps-in ps-foot"><strong>${esc(c.brand)}</strong>${btn(c)}</div>`,
  hero: (c, o, ui) => `<div class="ps-in ps-hero${o.centered ? ' ps-center' : ''}"><div>${eye(c)}<h1>${rich(c.title)}</h1><p>${esc(c.sub)}</p>${btn(c)}${c.points?.length ? `<ul class="ps-points">${c.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>${o.video ? slot(o.vertical) : o.centered && !o.images ? '' : pic(c.image, ui, 5, 6)}</div>`,
  strip: (c) => `<div class="ps-run">${rep(2, (k) => `<span${k ? ' aria-hidden="true"' : ''}>${rep(Math.ceil(10 / c.items.length), () => c.items.map((x) => `<b>${esc(x)}</b>`).join(''))}</span>`)}</div>`,
  steps: (c, o) => `<div class="ps-in">${top(c)}<ol class="ps-grid ps-steps${o.vivid ? ' ps-vivid' : ''}" style="--c:${o.columns}">${items(c, o, (x, i) => `<li class="ps-card"><b>${i + 1}</b><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></li>`)}</ol></div>`,
  benefits: (c, o) => `<div class="ps-in">${top(c)}<ul class="ps-grid ps-plain" style="--c:${o.columns}">${items(c, o, (x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></li>`)}</ul></div>`,
  gallery: (c, o, ui) => { const l = c.images?.length ? c.images : Array(o.columns * 2).fill(null); if (!o.rolling) return `<div class="ps-in">${top(c)}<div class="ps-grid ps-keep" style="--c:${o.columns}">${l.map((i) => pic(i, ui, 4, 5)).join('')}</div></div>`; const row = (a) => `<div class="ps-roll"><div class="ps-run">${rep(2, (k) => `<span${k ? ' aria-hidden="true"' : ''}>${rep(Math.ceil(8 / a.length), () => a.map((i) => pic(i, ui, 4, 5)).join(''))}</span>`)}</div></div>`; return `<div class="ps-in">${top(c)}${row(l)}${o.rolling > 1 ? row([...l].reverse()) : ''}</div>`; },
  video: (c) => `<div class="ps-in ps-narrow">${top(c)}${slot()}</div>`,
  videos: (c, o) => `<div class="ps-in ps-media"><div>${eye(c)}<h2>${rich(c.title)}</h2>${c.sub ? `<p style="margin-top:22px">${esc(c.sub)}</p>` : ''}</div><div class="ps-grid ps-keep" style="--c:${o.videos}">${rep(o.videos, () => slot(o.vertical))}</div></div>`,
  text: (c) => `<div class="ps-in ps-narrow">${eye(c)}<h2>${rich(c.title)}</h2><p style="margin-top:22px">${esc(c.sub)}</p></div>`,
  proof: (c, o) => `<div class="ps-in">${top(c)}<div class="ps-grid" style="--c:${o.columns}">${items(c, o, (x) => `<figure class="ps-card" style="margin:0"><blockquote style="margin:0">${esc(x.text)}</blockquote><figcaption><b>${esc(x.title)}</b></figcaption></figure>`)}</div></div>`,
  offer: (c) => `<div class="ps-in ps-offer"><div>${eye(c)}<h2>${rich(c.title)}</h2>${c.sub ? `<p style="margin-top:22px">${esc(c.sub)}</p>` : ''}</div><div class="ps-deal"><strong>${esc(c.name)}</strong><div class="ps-price">${esc(c.price)}</div>${c.note ? `<p>${esc(c.note)}</p>` : ''}<ul class="ps-list">${c.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${btn(c, 'InitiateCheckout')}</div></div>`,
  faq: (c) => `<div class="ps-in ps-faq"><div>${eye(c)}<h2>${rich(c.title)}</h2></div><div>${fill(c.items, c.items.length > 1 ? 0 : 4).map((x, i) => `<details${i ? '' : ' open'}><summary>${esc(x.title)}</summary><p>${esc(x.text)}</p></details>`).join('')}</div></div>`,
  form: (c, o, ui) => `<div class="ps-in ps-narrow">${top(c)}<form data-ps-form data-ps-event="Lead"><label>${ui.name}<input name="name" autocomplete="name" required></label><label>${ui.phone}<input name="phone" type="tel" autocomplete="tel" required></label><button class="ps-btn">${esc(c.cta)}</button></form></div>`,
  cta: (c) => `<div class="ps-in ps-narrow ps-final"><h2>${rich(c.title)}</h2><p>${esc(c.sub)}</p>${btn(c)}</div>`,
  footer: (c, o, ui) => `<div class="ps-in ps-foot"><span><strong>${esc(c.brand)}</strong>${c.note ? ' · ' + esc(c.note) : ''}</span><span><a href="#">${ui.privacy}</a> · <a href="${esc(c.href || '#')}">${ui.contact}</a></span></div>`,
};
B.guarantee = B.text;

/** One section. `content` is merged over the guidance text. */
export function blockHtml(kind, o = {}) {
  if (kind === 'videoHero') { kind = 'hero'; o = { ...o, video: true }; }
  if (!B[kind]) kind = 'text';
  const d = D[o.locale] || D.pt, clamp = (v, a, b, x) => Math.min(b, Math.max(a, v || x)), opt = { ...o, columns: clamp(o.columns, 2, 4, 3), videos: clamp(o.videos, 2, 4, 2) };
  const c = { ...d[kind], ...Object.fromEntries(Object.entries(o.content || {}).filter(([, v]) => v != null && (!Array.isArray(v) || v.length))) };
  const tag = kind === 'footer' ? 'footer' : kind === 'nav' ? 'header' : 'section', extra = { nav: ' ps-nav', strip: ' ps-band', footer: ' ps-end' }[kind] || '';
  return `<${tag} class="ps-s${o.tint && !extra ? ' ps-tint' : ''}${extra}" data-ps-block="${kind}">${B[kind](c, opt, d.ui)}</${tag}>`;
}

// ---------- theme ----------
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => rgb(h).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const readable = (bg, want) => (want && contrast(want, bg) >= 4.5 ? want : contrast('#FFFFFF', bg) > contrast('#14110F', bg) ? '#FFFFFF' : '#14110F');
const HEX = /^#[0-9a-f]{6}$/i;

/** Turns what readDesign measured (plus any brand colours) into a complete, readable theme. */
export function makeTheme(found = {}, brand = {}) {
  const t = { ...DEFAULT_PAGE_THEME }; for (const src of [found, brand]) for (const [k, v] of Object.entries(src)) if (k in t && v != null && v !== '' && (!['ink', 'paper', 'tint', 'accent', 'onAccent'].includes(k) || HEX.test(v))) t[k] = v;
  t.ink = readable(t.paper, t.ink); if (contrast(t.ink, t.tint) < 4.5) t.tint = t.paper; t.onAccent = readable(t.accent, t.onAccent);
  return t;
}
export function themeCss(theme = {}) {
  const t = { ...DEFAULT_PAGE_THEME, ...theme }, safe = (v) => String(v).replace(/[<>{};]/g, '');
  return `:root{--ps-ink:${safe(t.ink)};--ps-paper:${safe(t.paper)};--ps-tint:${safe(t.tint)};--ps-accent:${safe(t.accent)};--ps-on-accent:${safe(t.onAccent)};--ps-font:${safe(t.font)};--ps-head:${safe(t.headFont)};--ps-em:${safe(t.emFont)};--ps-emstyle:${t.emItalic ? 'italic' : 'normal'};--ps-emweight:${t.emItalic ? 400 : 'inherit'};--ps-weight:${safe(t.headWeight)};--ps-track:${safe(t.track)};--ps-h1:${safe(t.h1)};--ps-radius:${safe(t.radius)};--ps-btn:${safe(t.btnRadius)}}`;
}
/** A new page with the order, layout and style that was read, and the user's own words. copy[i] belongs to outline[i]. */
export function buildFromOutline(outline, { locale = 'pt', theme, copy = [], title = '', description = '', fontCss = '' } = {}) {
  let plain = 0;
  const body = outline.map((s, i) => blockHtml(s.kind, { ...s, locale, content: copy[i], tint: !['nav', 'strip', 'footer'].includes(s.kind) && plain++ % 2 === 1 })).join('\n');
  return `<!doctype html>\n<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${description ? `<meta name="description" content="${esc(description)}">` : ''}<style data-ps-css>${fontCss.replace(/<\/?style/gi, '')}${themeCss(theme)}${BLOCK_CSS}body{margin:0;overflow-x:hidden;background:var(--ps-paper)}</style></head><body>\n${body}\n</body></html>`;
}
