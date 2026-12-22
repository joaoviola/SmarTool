// PageEditor edits a page inside an <iframe>. It has no buttons of its own: the host app draws the
// panels and calls these methods, so the studio looks like the rest of the app.
//
//   const ed = new PageEditor(iframe, { baseHref: '/api/studio/pages/ID/files/' });
//   ed.on('select', info => ...); ed.on('change', () => save(ed.getHtml()));
//   await ed.load(html);
//
// Imported code never runs here: scripts are removed and a CSP blocks any that slip through.
import { blockHtml, BLOCK_CSS, themeCss } from '../shared/blocks.js';
import { parseVideo } from '../shared/video.js';

const CSP = "default-src 'none'; img-src * data: blob:; media-src * blob:; font-src * data:; style-src * 'unsafe-inline'; form-action 'none'; frame-src 'none'; script-src 'none'";
const SAFE_LINK = /^(https?:|mailto:|tel:|whatsapp:|#|\/(?!\/)|[\w.-]+(\/|\.html?|$|#|\?))/i;
const UI = `[data-ps-video]{background:#1B2A41!important;position:relative;min-height:60px}[data-ps-video]:not([style*="absolute"])::after,[data-ps-video]::after{content:attr(data-ps-ui);position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:12px;color:#fff;font:600 15px system-ui;white-space:pre-line}[data-ps-missing]{min-width:60px;min-height:60px;background:repeating-linear-gradient(45deg,#f3c9b2 0 14px,#f9e2d5 14px 28px)!important;outline:2px dashed #B45309;outline-offset:-2px}[data-ps-embed]{background:repeating-linear-gradient(45deg,#dfe5ea 0 12px,#eef1f4 12px 24px)}html.ps-open-all [data-ps-panel]{display:block!important;height:auto!important;max-height:none!important;opacity:1!important;visibility:visible!important;overflow:visible!important}html.ps-open-all :has(>[data-ps-panel]){grid-template-rows:auto!important;height:auto!important;max-height:none!important;overflow:visible!important}html.ps-open-all details::details-content{content-visibility:visible!important;height:auto!important}[data-ps-hidden]{display:none!important}.ps-show-hidden [data-ps-hidden]{display:revert!important;outline:2px dashed #B45309!important}[data-ps-on]{outline:2px solid #0F766E!important;outline-offset:2px}[data-ps-over]{outline:1px dashed #0F766E!important}[contenteditable]{cursor:text!important}*{scroll-behavior:auto!important}`;
const STYLE_PROPS = ['color', 'background-color', 'background-image', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align', 'text-transform', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'width', 'max-width', 'height', 'min-height', 'border-radius', 'border-width', 'border-color', 'border-style', 'box-shadow', 'opacity', 'display', 'flex-direction', 'justify-content', 'align-items', 'gap', 'fill', 'stroke', 'text-decoration', 'font-style', 'object-fit', 'object-position', 'background-size', 'background-position'];
const MEDIA = { all: '', tablet: '@media(max-width:1024px)', mobile: '@media(max-width:767px)' };
const IMAGE_SRC = /^(assets\/[\w.-]+|https:\/\/[^\s"'<>]+|data:image\/(png|jpeg|webp|gif);base64,[\w+/=]+)$/;
const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|hsla?\([^()]*\)/gi;

export function scrub(root) {
  root.querySelectorAll('script,noscript,object,embed,applet,base,meta[http-equiv]').forEach((e) => e.remove());
  root.querySelectorAll('iframe').forEach((f) => { const v = parseVideo(f.src); const d = f.ownerDocument.createElement('div'); d.style.cssText = 'width:100%;aspect-ratio:16/9'; if (v) { d.dataset.psVideo = ''; d.dataset.psProvider = v.provider; d.dataset.psSrc = v.src; } else d.dataset.psEmbed = f.src; f.replaceWith(d); });
  for (const e of root.querySelectorAll('*')) for (const a of [...e.attributes]) {
    if (/^on/i.test(a.name) || a.name === 'srcdoc') e.removeAttribute(a.name);
    else if (/^(href|src|action|formaction|xlink:href)$/i.test(a.name) && /^[\s\u0000-\u001f]*(javascript|vbscript|data:text\/html)/i.test(a.value)) e.removeAttribute(a.name);
  }
  return root;
}

export class PageEditor {
  #f; #o; #h = {}; #past = []; #next = []; #last = null; #sel = null; #rules = {}; #n = 0; #typing = null; #point = null;
  constructor(iframe, options = {}) { this.#f = iframe; this.#o = { locale: 'pt', historyLimit: 80, ...options }; }
  on(name, fn) { (this.#h[name] ||= new Set()).add(fn); return () => this.#h[name].delete(fn); }
  #emit(name, v) { this.#h[name]?.forEach((f) => f(v)); }
  get doc() { return this.#f.contentDocument; }
  get selected() { return this.#sel; }

  // ---------- load and save ----------
  async load(html) {
    const d = scrub(new DOMParser().parseFromString(html, 'text/html'));
    const csp = d.createElement('meta'); csp.httpEquiv = 'Content-Security-Policy'; csp.content = CSP; csp.dataset.psUi = '';
    const base = d.createElement('base'); base.href = new URL(this.#o.baseHref || './', location.href).href; base.dataset.psUi = '';
    const ui = d.createElement('style'); ui.dataset.psUi = ''; ui.textContent = UI;
    d.head.prepend(csp, base); d.head.append(ui);
    this.#f.setAttribute('sandbox', 'allow-same-origin allow-scripts'); // no popups, no top navigation, no form posts
    await new Promise((r) => { this.#f.addEventListener('load', r, { once: true }); this.#f.srcdoc = '<!doctype html>' + d.documentElement.outerHTML; });
    this.#past = []; this.#next = []; this.#sel = null;
    this.#adopt(); this.#listen(); this.#last = this.#snap();
    this.#emit('ready'); this.#emit('history', this.history);
  }
  #adopt() {
    const taken = new Set();
    this.#n = 0;
    for (const e of this.doc.body.querySelectorAll('[data-ps-id]')) { const k = e.dataset.psId; if (taken.has(k)) delete e.dataset.psId; else { taken.add(k); this.#n = Math.max(this.#n, +(k.match(/\d+$/) || [0])[0]); } }
    try { this.#rules = JSON.parse(this.doc.getElementById('ps-overrides')?.dataset.rules || '{}'); } catch { this.#rules = {}; }
    this.#labels();
  }
  #labels() { const pt = this.#o.locale === 'pt'; for (const v of this.doc.querySelectorAll('[data-ps-video]')) v.dataset.psUi = v.dataset.psSrc ? `▶ ${v.dataset.psProvider}` : pt ? '▶ Vídeo por substituir\nClica e cola o teu link' : '▶ Video to replace\nClick and paste your link'; }
  /** Clean HTML for storage. Pass { final: true } for export: also drops editor bookkeeping. */
  getHtml({ final = false } = {}) {
    const d = this.doc.documentElement.cloneNode(true);
    d.querySelectorAll('meta[data-ps-ui],base[data-ps-ui],style[data-ps-ui]').forEach((e) => e.remove());
    for (const a of ['data-ps-ui', 'data-ps-on', 'data-ps-over', 'contenteditable', 'spellcheck']) { d.querySelectorAll(`[${a}]`).forEach((e) => e.removeAttribute(a)); }
    d.classList.remove('ps-show-hidden', 'ps-open-all'); if (!d.className) d.removeAttribute('class');
    if (final) {
      const used = new Set(Object.keys(this.#rules));
      d.querySelectorAll('[data-ps-id]').forEach((e) => used.has(e.dataset.psId) || e.removeAttribute('data-ps-id'));
      for (const a of ['data-ps-original', 'data-ps-block', 'data-ps-css', 'data-rules']) d.querySelectorAll(`[${a}]`).forEach((e) => e.removeAttribute(a));
      d.querySelectorAll('[data-ps-hidden]:not([data-ps-delay])').forEach((e) => e.remove());
    }
    return '<!doctype html>\n' + d.outerHTML;
  }

  // ---------- history ----------
  #snap() { const d = new DOMParser().parseFromString(this.getHtml(), 'text/html'); return { head: d.head.innerHTML, body: d.body.outerHTML }; }
  #commit() { const s = this.#snap(); if (s.head === this.#last.head && s.body === this.#last.body) return; this.#past.push(this.#last); if (this.#past.length > this.#o.historyLimit) this.#past.shift(); this.#next = []; this.#last = s; this.#emit('change'); this.#emit('history', this.history); }
  get history() { return { canUndo: this.#past.length > 0, canRedo: this.#next.length > 0 }; }
  #restore(s) {
    const keep = [...this.doc.head.querySelectorAll('[data-ps-ui]')], id = this.#sel?.dataset.psId;
    const d = new DOMParser().parseFromString(`<html><head>${s.head}</head>${s.body}</html>`, 'text/html');
    this.doc.head.replaceChildren(...keep.slice(0, 2), ...[...d.head.childNodes].map((x) => this.doc.importNode(x, true)), ...keep.slice(2));
    const b = this.doc.body; for (const a of [...b.attributes]) b.removeAttribute(a.name); for (const a of d.body.attributes) b.setAttribute(a.name, a.value);
    b.replaceChildren(...[...d.body.childNodes].map((x) => this.doc.importNode(x, true)));
    this.#last = s; this.#sel = null; this.#adopt(); this.select(id ? this.byId(id) : null); this.#emit('change'); this.#emit('history', this.history);
  }
  undo() { this.stopTyping(); if (this.#past.length) { this.#next.push(this.#last); this.#restore(this.#past.pop()); } }
  redo() { this.stopTyping(); if (this.#next.length) { this.#past.push(this.#last); this.#restore(this.#next.pop()); } }
  /** Groups several calls into a single undo step. */
  #batch = 0;
  batch(fn) { this.#batch++; try { fn(); } finally { this.#batch--; } this.#done(); }
  #done() { if (!this.#batch) { this.#labels(); this.#commit(); if (this.#sel) this.#emit('select', this.describe()); } }

  // ---------- selection ----------
  byId(id) { return this.doc.querySelector(`[data-ps-id="${CSS.escape(id)}"]`); }
  #id(e) { return (e.dataset.psId ||= 'p' + ++this.#n); }
  select(e) {
    if (e !== this.#typing) this.stopTyping();
    this.doc.querySelectorAll('[data-ps-on]').forEach((x) => x.removeAttribute('data-ps-on'));
    this.#sel = e && e !== this.doc.body && e !== this.doc.documentElement ? e : null;
    if (this.#sel) { this.#id(this.#sel); this.#sel.setAttribute('data-ps-on', ''); }
    this.#emit('select', this.#sel ? this.describe() : null);
  }
  selectParent() { if (this.#sel?.parentElement && this.#sel.parentElement !== this.doc.body) this.select(this.#sel.parentElement); }
  kindOf(e) {
    if (e.matches('[data-ps-video]')) return 'video'; if (e.matches('[data-ps-embed]')) return 'embed';
    if (e.matches('img,picture')) return 'image'; if (e.matches('form')) return 'form'; if (e.matches('input,textarea,select')) return 'field';
    if (e.matches('a,button')) return 'button'; if (e.closest('svg')) return 'icon';
    const own = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    return own ? 'text' : e.matches('section,header,footer,main,[data-ps-block]') ? 'section' : 'box';
  }
  describe(e = this.#sel) {
    if (!e) return null; const cs = this.#f.contentWindow.getComputedStyle(e), path = [];
    for (let p = e; p && p !== this.doc.body; p = p.parentElement) path.unshift({ id: this.#id(p), tag: p.tagName.toLowerCase(), kind: this.kindOf(p) });
    const link = e.closest('a');
    return { id: this.#id(e), kind: this.kindOf(e), tag: e.tagName.toLowerCase(), text: e.textContent.trim().slice(0, 200), path, rect: e.getBoundingClientRect(),
      href: link?.getAttribute('href') ?? null, newTab: link?.target === '_blank', src: e.getAttribute('src') || e.dataset.psSrc || null, alt: e.getAttribute('alt'), event: e.dataset.psEvent || '', delay: +e.dataset.psDelay || 0, hidden: e.hasAttribute('data-ps-hidden'),
      style: Object.fromEntries(STYLE_PROPS.map((p) => [p, cs.getPropertyValue(p)])), overrides: this.#rules[e.dataset.psId] || {} };
  }
  #listen() {
    const d = this.doc, pick = (t) => { if (t.nodeType !== 1) t = t.parentElement; return t?.closest('[data-ps-video],[data-ps-embed],svg') || t; };
    d.addEventListener('click', (ev) => { ev.preventDefault(); this.#point = [ev.clientX, ev.clientY]; const t = pick(ev.target); if (!this.#typing?.contains(t)) this.select(t); }, true);
    d.addEventListener('dblclick', (ev) => { const t = pick(ev.target); if (t && !this.#typing) this.editText(t); }, true);
    d.addEventListener('submit', (ev) => ev.preventDefault(), true);
    d.addEventListener('mouseover', (ev) => { d.querySelectorAll('[data-ps-over]').forEach((x) => x.removeAttribute('data-ps-over')); const t = pick(ev.target); if (t && t !== d.body && t !== d.documentElement) t.setAttribute('data-ps-over', ''); });
    d.addEventListener('paste', (ev) => { if (!this.#typing) return; ev.preventDefault(); const s = d.getSelection(); if (!s.rangeCount) return; s.deleteFromDocument(); s.getRangeAt(0).insertNode(d.createTextNode(ev.clipboardData.getData('text/plain'))); s.collapseToEnd(); }, true);
    d.addEventListener('keydown', (ev) => {
      const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      if (mod && k === 'z') { ev.preventDefault(); ev.shiftKey ? this.redo() : this.undo(); } else if (mod && k === 'y') { ev.preventDefault(); this.redo(); }
      else if (ev.key === 'Escape') this.#typing ? this.stopTyping() : this.selectParent();
      else if (!this.#typing && this.#sel) { if (/^(Delete|Backspace)$/.test(ev.key)) { ev.preventDefault(); this.remove(); } else if (mod && k === 'd') { ev.preventDefault(); this.duplicate(); } else if (ev.key === 'Enter') { ev.preventDefault(); this.editText(this.#sel); } }
    }, true);
  }

  /** Everything under the last click, top to bottom. Reaches photos and backgrounds covered by another layer. */
  elementsHere() { return this.#point ? this.doc.elementsFromPoint(...this.#point).map((e) => e.closest('svg') || e).filter((e, i, l) => l.indexOf(e) === i && e !== this.doc.body && e !== this.doc.documentElement).map((e) => ({ id: this.#id(e), kind: this.kindOf(e), tag: e.tagName.toLowerCase(), text: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), background: this.#f.contentWindow.getComputedStyle(e).backgroundImage !== 'none' })) : []; }
  /** Shows the answers of every accordion at once, only while editing. */
  openPanels(on) { this.doc.documentElement.classList.toggle('ps-open-all', on); }
  /** Puts the user's image in place of an icon, a text logo or any other element, keeping its size. */
  replaceWithImage(src, { alt = '', id } = {}) {
    if (!IMAGE_SRC.test(src)) return false; const e = id ? this.byId(id) : this.#sel, r = e.getBoundingClientRect(), i = this.doc.createElement('img');
    i.src = src; i.alt = alt; i.dataset.psId = this.#id(e); if (e.getAttribute('class')) i.setAttribute('class', e.getAttribute('class')); i.style.cssText = `height:${Math.round(r.height)}px;width:auto;max-width:100%;object-fit:contain`;
    e.replaceWith(i); this.select(i); this.#done(); return true;
  }

  // ---------- text ----------
  /** Starts typing in place. Inner bold, links and colours stay intact. */
  editText(e = this.#sel) {
    if (!e || /video|embed|image|icon|field/.test(this.kindOf(e)) || !e.textContent.trim()) return false;
    while (/^(b|strong|i|em|span|u|font|small)$/i.test(e.tagName) && e.parentElement !== this.doc.body && e.parentElement.textContent.trim() === e.textContent.trim()) e = e.parentElement;
    this.select(e); this.#typing = e; e.contentEditable = 'true'; e.spellcheck = false; e.focus();
    e.addEventListener('blur', () => this.stopTyping(), { once: true }); return true;
  }
  stopTyping() { const e = this.#typing; if (!e) return; this.#typing = null; e.removeAttribute('contenteditable'); e.removeAttribute('spellcheck'); scrub(e); this.#commit(); }
  setText(text, e = this.#sel) { e.textContent = text; this.#done(); }
  /** Bold, italic, colour or link on the words selected while typing. */
  format(cmd, value = null) { if (this.#typing && ['bold', 'italic', 'underline', 'foreColor', 'createLink', 'unlink', 'removeFormat'].includes(cmd) && !(cmd === 'createLink' && !SAFE_LINK.test(value))) this.doc.execCommand(cmd, false, value); }
  /** Find and replace in all visible text. Returns the number of places changed. */
  replaceText(find, to) { if (!find) return 0; let c = 0; const w = this.doc.createTreeWalker(this.doc.body, 4); for (let x; (x = w.nextNode());) if (!/^(STYLE|TEXTAREA)$/.test(x.parentElement.tagName) && x.data.includes(find)) { c += x.data.split(find).length - 1; x.data = x.data.split(find).join(to); } this.#done(); return c; }

  // ---------- style ----------
  /** device: all | tablet | mobile. Pass null to go back to the original value. */
  setStyle(prop, value, device = 'all', e = this.#sel) {
    if (!STYLE_PROPS.includes(prop) || !MEDIA.hasOwnProperty(device) || /[{}<>]|url\(\s*["']?\s*(javascript|data:text)/i.test(value || '')) return false;
    const r = ((this.#rules[this.#id(e)] ||= {})[device] ||= {});
    if (value == null || value === '') delete r[prop]; else r[prop] = value;
    this.#writeRules(); this.#done(); return true;
  }
  resetStyle(e = this.#sel) { delete this.#rules[this.#id(e)]; this.#writeRules(); this.#done(); }
  #writeRules() {
    let s = this.doc.getElementById('ps-overrides'); if (!s) { s = this.doc.createElement('style'); s.id = 'ps-overrides'; }
    this.doc.head.append(s);
    s.textContent = Object.keys(MEDIA).map((m) => { const t = Object.entries(this.#rules).map(([id, d]) => { const p = Object.entries(d[m] || {}).map(([k, v]) => `${k}:${v}!important`).join(';'); return p && `[data-ps-id="${id}"]{${p}}`; }).filter(Boolean).join(''); return t && MEDIA[m] ? `${MEDIA[m]}{${t}}` : t; }).join('\n');
    s.dataset.rules = JSON.stringify(this.#rules);
  }
  #norm(c) { const x = (this.ctx ||= document.createElement('canvas').getContext('2d')); x.fillStyle = '#010203'; x.fillStyle = c; const a = x.fillStyle; if (a === '#010203') return null; return a; }
  /** Every colour written in the page, most used first. */
  colours() { const m = new Map(); for (const t of this.#cssTexts()) for (const c of t.get().match(COLOUR) || []) { const k = this.#norm(c); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).map(([colour, uses]) => ({ colour, uses })); }
  replaceColour(from, to) { const a = this.#norm(from), b = this.#norm(to); if (!a || !b) return 0; let c = 0; for (const t of this.#cssTexts()) { const old = t.get(), now = old.replace(COLOUR, (x) => (this.#norm(x) === a ? (c++, b) : x)); if (now !== old) t.set(now); } try { this.#rules = JSON.parse(this.doc.getElementById('ps-overrides')?.dataset.rules || '{}'); } catch { /* unchanged */ } this.#done(); return c; }
  #cssTexts() {
    const o = [...this.doc.querySelectorAll('style:not([data-ps-ui])')].map((s) => ({ get: () => s.textContent, set: (v) => { s.textContent = v; } }));
    const at = (e, n) => ({ get: () => e.getAttribute(n), set: (v) => e.setAttribute(n, v) });
    for (const e of this.doc.querySelectorAll('[style]')) o.push(at(e, 'style'));
    for (const n of ['fill', 'stroke', 'stop-color', 'data-rules']) for (const e of this.doc.querySelectorAll(`[${n}]`)) o.push(at(e, n));
    return o;
  }
  /** Page-wide font. importCss: @font-face text with files already in assets/. */
  setFont(family, { target = 'all', importCss = '' } = {}) {
    const sel = { all: 'body,body *:not(i):not([class*="icon"]):not([class*="fa-"])', headings: 'h1,h2,h3,h4,h5,h6,h1 *,h2 *,h3 *', body: 'p,li,a,button,input,label' }[target]; if (!sel || /[{}<>;]/.test(family)) return;
    const id = 'ps-font-' + target; let s = this.doc.getElementById(id); if (!s) { s = this.doc.createElement('style'); s.id = id; this.doc.head.append(s); }
    s.textContent = `${importCss.replace(/<\/?style/gi, '')}\n${sel}{font-family:${family}!important}`; this.#done();
  }

  // ---------- images, video, links, forms ----------
  images() { const l = [...this.doc.images].map((e) => ({ id: this.#id(e), type: 'image', src: e.getAttribute('src'), url: e.currentSrc || e.src, alt: e.alt, width: e.naturalWidth, height: e.naturalHeight })); for (const e of this.doc.body.querySelectorAll('*')) { const b = this.#f.contentWindow.getComputedStyle(e).backgroundImage; const m = b.match(/url\("([^"]+)"\)/); if (m && !m[1].startsWith('data:')) l.push({ id: this.#id(e), type: 'background', url: m[1] }); } return l; }
  /** src: "assets/…" after upload, or https. Works for <img>, <picture> and backgrounds. */
  replaceImage(src, { alt, everywhere = false, id } = {}) {
    if (!IMAGE_SRC.test(src)) return false;
    const e = id ? this.byId(id) : this.#sel, img = e.matches('img') ? e : e.matches('picture') ? e.querySelector('img') : null;
    this.batch(() => {
      if (!img) return void this.setStyle('background-image', `url("${src}")`, 'all', e);
      const old = img.getAttribute('src');
      const gap = img.dataset.psMissing;
      for (const i of everywhere ? [...this.doc.images].filter((x) => (gap ? x.dataset.psMissing === gap : x.getAttribute('src') === old)) : [img]) {
        i.closest('picture')?.querySelectorAll('source').forEach((s) => s.remove()); i.removeAttribute('srcset'); i.removeAttribute('sizes'); i.setAttribute('src', src); delete i.dataset.psMissing; if (alt != null) i.alt = alt;
      }
    }); return true;
  }
  /** Places waiting for the user's picture, grouped by original file name. */
  missingImages() { const m = new Map(); for (const e of this.doc.querySelectorAll('[data-ps-missing]')) { const k = e.dataset.psMissing, r = e.getBoundingClientRect(); m.has(k) ? m.get(k).count++ : m.set(k, { id: this.#id(e), name: k, alt: e.alt, width: Math.round(r.width), height: Math.round(r.height), count: 1 }); } return [...m.values()]; }
  /** Give many files at once; each goes to every place that had the same file name. files: [{ name, src }] */
  fillMissing(files) { let n = 0; const key = (s) => s.toLowerCase().replace(/\.\w+$/, ''); this.batch(() => { for (const f of files) if (IMAGE_SRC.test(f.src)) for (const e of [...this.doc.querySelectorAll('[data-ps-missing]')]) if (key(e.dataset.psMissing) === key(f.name)) { e.src = f.src; delete e.dataset.psMissing; n++; } }); return n; }
  videos() { return [...this.doc.querySelectorAll('[data-ps-video]')].map((e) => ({ id: this.#id(e), provider: e.dataset.psProvider, src: e.dataset.psSrc || '', original: e.dataset.psOriginal || '', protected: !e.dataset.psOriginal })); }
  /** Accepts a link, an embed code or an uploaded assets/ file. */
  replaceVideo(input, { id, ratio, poster } = {}) {
    const v = parseVideo(input), e = id ? this.byId(id) : this.#sel; if (!v || !e?.matches('[data-ps-video]')) return false;
    e.dataset.psProvider = v.provider; e.dataset.psSrc = v.src; if (ratio) e.style.aspectRatio = ratio; if (poster) e.dataset.psPoster = poster; this.#done(); return true;
  }
  links() { return [...this.doc.querySelectorAll('a')].map((e) => ({ id: this.#id(e), url: e.getAttribute('href') || '', text: e.textContent.trim().slice(0, 80), event: e.dataset.psEvent || '' })); }
  setLink(href, { newTab = false, event, id } = {}) {
    let e = id ? this.byId(id) : this.#sel; if (!SAFE_LINK.test(href)) return false;
    let a = e.closest('a');
    if (!a && e.tagName === 'BUTTON' && !e.closest('form')) { a = this.doc.createElement('a'); for (const x of e.attributes) a.setAttribute(x.name, x.value); a.removeAttribute('type'); a.style.textDecoration = 'none'; a.style.display = this.#f.contentWindow.getComputedStyle(e).display; a.append(...e.childNodes); e.replaceWith(a); if (this.#sel === e) this.#sel = a; }
    if (!a) return false; a.setAttribute('href', href);
    if (newTab) { a.target = '_blank'; a.rel = 'noopener'; } else a.removeAttribute('target');
    if (event != null) this.#event(a, event); this.#done(); return true;
  }
  /** Changes every link to one address at once, for example all checkout buttons. */
  replaceLink(from, to, { event } = {}) { if (!SAFE_LINK.test(to)) return 0; const l = [...this.doc.querySelectorAll('a')].filter((a) => a.getAttribute('href') === from); l.forEach((a) => { a.setAttribute('href', to); if (event != null) this.#event(a, event); }); this.#done(); return l.length; }
  #event(e, v) { if (v) e.dataset.psEvent = v; else delete e.dataset.psEvent; }
  /** What conversion a click or form submission reports: Lead, Contact, InitiateCheckout... */
  setEvent(name, { value, currency } = {}, e = this.#sel) { this.#event(e, name); if (value) { e.dataset.psValue = value; e.dataset.psCurrency = currency; } else { delete e.dataset.psValue; delete e.dataset.psCurrency; } this.#done(); }
  /** mode: whatsapp (number) | webhook (https address) | netlify. redirect: optional thank-you page. */
  setForm({ mode, target = '', redirect = '' }, e = this.#sel) {
    if (!e.matches('form') || !['whatsapp', 'webhook', 'netlify'].includes(mode) || (mode === 'webhook' && !/^https:\/\//.test(target)) || (mode === 'whatsapp' && !/^\d{8,15}$/.test(target)) || (redirect && !SAFE_LINK.test(redirect))) return false;
    Object.assign(e.dataset, { psForm: mode, psTarget: target, psRedirect: redirect });
    if (mode === 'netlify') { e.setAttribute('data-netlify', 'true'); e.method = 'POST'; e.setAttribute('name', e.getAttribute('name') || 'contact'); } else { e.removeAttribute('data-netlify'); e.removeAttribute('method'); }
    this.#done(); return true;
  }

  // ---------- structure ----------
  remove(e = this.#sel) { const p = e.parentElement; e.remove(); this.#sel = null; this.select(p && p !== this.doc.body ? p : null); this.#done(); }
  duplicate(e = this.#sel) {
    const c = e.cloneNode(true), map = [];
    for (const x of [c, ...c.querySelectorAll('*')]) { if (x.dataset?.psId) { const old = x.dataset.psId; delete x.dataset.psId; map.push([old, this.#id(x)]); } if (x.id) x.id += '-' + ++this.#n; if (x.dataset?.psToggle) x.dataset.psToggle += ''; }
    for (const [o, n] of map) if (this.#rules[o]) this.#rules[n] = structuredClone(this.#rules[o]);
    for (const t of c.querySelectorAll('[data-ps-toggle]')) { const p = [...c.querySelectorAll('[id]')].find((x) => x.id.startsWith(t.dataset.psToggle + '-')); if (p) { t.dataset.psToggle = p.id; if (t.hasAttribute('aria-controls')) t.setAttribute('aria-controls', p.id); } }
    e.after(c); if (map.length) this.#writeRules(); this.select(c); this.#done();
  }
  move(dir, e = this.#sel) { const s = dir < 0 ? e.previousElementSibling : e.nextElementSibling; if (!s || /^(STYLE|SCRIPT)$/.test(s.tagName)) return false; dir < 0 ? s.before(e) : s.after(e); e.scrollIntoView({ block: 'nearest' }); this.#done(); return true; }
  /** Page outline for a layers panel. */
  layers(depth = 4) { const walk = (e, d) => [...e.children].filter((c) => !/^(STYLE|LINK|META|BR)$/.test(c.tagName)).map((c) => ({ id: this.#id(c), kind: this.kindOf(c), tag: c.tagName.toLowerCase(), text: c.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), hidden: c.hasAttribute('data-ps-hidden'), children: d > 1 && !c.matches('svg') ? walk(c, d - 1) : [] })); return walk(this.doc.body, depth); }
  insertBlock(kind, { columns, theme } = {}) {
    if (!this.doc.getElementById('ps-blocks') && !/\.ps-s\{/.test([...this.doc.querySelectorAll('style')].map((s) => s.textContent).join(''))) { const s = this.doc.createElement('style'); s.id = 'ps-blocks'; s.textContent = themeCss(theme) + BLOCK_CSS; this.doc.head.append(s); }
    this.insertHtml(blockHtml(kind, { locale: this.#o.locale, columns }));
  }
  insertHtml(html) {
    const t = this.doc.createElement('template'); t.innerHTML = html; scrub(t.content); const n = [...t.content.children]; if (!n.length) return;
    let top = this.#sel; while (top && top.parentElement !== this.doc.body && !top.matches('section,[data-ps-block]')) top = top.parentElement;
    top ? top.after(...n) : this.doc.body.append(...n); this.select(n[0]); n[0].scrollIntoView({ block: 'center' }); this.#done();
  }
  /** Code view for one element. */
  getElementHtml(e = this.#sel) { const c = e.cloneNode(true); for (const x of [c, ...c.querySelectorAll('*')]) for (const a of ['data-ps-on', 'data-ps-over', 'data-ps-ui']) x.removeAttribute(a); return c.outerHTML; }
  setElementHtml(html, e = this.#sel) { const t = this.doc.createElement('template'); t.innerHTML = html; scrub(t.content); const n = t.content.firstElementChild; if (!n) return false; e.replaceWith(...t.content.childNodes); this.#adopt(); this.select(n); this.#done(); return true; }
  getCustomCss() { return this.doc.getElementById('ps-custom')?.textContent || ''; }
  setCustomCss(css) { let s = this.doc.getElementById('ps-custom'); if (!s) { s = this.doc.createElement('style'); s.id = 'ps-custom'; } this.doc.head.append(s); s.textContent = css.replace(/<\/?style/gi, ''); this.#done(); }
  hiddenItems() { return [...this.doc.querySelectorAll('[data-ps-hidden]')].map((e) => ({ id: this.#id(e), text: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 80), delay: +e.dataset.psDelay || 0 })); }
  showHidden(on) { this.doc.documentElement.classList.toggle('ps-show-hidden', on); }
  /** seconds > 0: appears after that time on the published page. 0: always visible. null: stays hidden. */
  setReveal(seconds, e = this.#sel) {
    if (seconds > 0) { e.dataset.psHidden = ''; e.dataset.psDelay = seconds; } else if (seconds === 0) { delete e.dataset.psHidden; delete e.dataset.psDelay; if (this.#f.contentWindow.getComputedStyle(e).display === 'none') this.setStyle('display', 'block', 'all', e); } else { delete e.dataset.psDelay; e.dataset.psHidden = ''; } this.#done();
  }
  /** Real deadline (ISO date) shown in the element as days, hours, minutes and seconds. */
  setCountdown(iso, e = this.#sel) { if (iso) e.dataset.psDeadline = iso; else delete e.dataset.psDeadline; this.#done(); }

  // ---------- page settings ----------
  getSeo() { const d = this.doc, m = (s) => d.querySelector(s)?.content || ''; return { title: d.title, description: m('meta[name=description]'), image: m('meta[property="og:image"]'), lang: d.documentElement.lang, favicon: d.querySelector('link[rel~=icon]')?.getAttribute('href') || '' }; }
  setSeo(v) {
    const d = this.doc, meta = (k, n, c) => { let e = d.querySelector(`meta[${k}="${n}"]`); if (!e) { e = d.createElement('meta'); e.setAttribute(k, n); d.head.append(e); } e.content = c; };
    if (v.title != null) { d.title = v.title; meta('property', 'og:title', v.title); } if (v.description != null) { meta('name', 'description', v.description); meta('property', 'og:description', v.description); }
    if (v.image != null) meta('property', 'og:image', v.image); if (v.lang) d.documentElement.lang = v.lang;
    if (v.favicon != null) { d.querySelectorAll('link[rel~=icon],link[rel~=apple-touch-icon]').forEach((e) => e.remove()); const l = d.createElement('link'); l.rel = 'icon'; l.href = v.favicon; d.head.append(l); } this.#done();
  }
}
