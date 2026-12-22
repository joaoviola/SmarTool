// Three ways in: importPage (proof of permission), importFiles (the user's own files), outlinePage (structure only).
import { createHash } from 'node:crypto';
import { assertPublicUrl, safeFetch, ImportError } from './safe-url.js';
import { verifyPermission } from './permission.js';
import { buildFromOutline, makeTheme } from '../shared/blocks.js';
import { writeCopy } from '../shared/copywriter.js';
import { parseVideo } from '../shared/video.js';
import { wakeLazyContent, serialisePage, findSensitiveFields, dropExtensionLeftovers, learnScroll, learnToggles, noteMotion, notePhoneSizes, outlineSections, readDesign } from './in-page.js';

export { ImportError };
const DESKTOP = { width: 1366, height: 900 }, MOBILE = { width: 390, height: 844 };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'font/woff2': 'woff2', 'font/woff': 'woff', 'font/ttf': 'ttf', 'font/otf': 'otf', 'application/font-woff2': 'woff2', 'application/font-woff': 'woff', 'application/vnd.ms-fontobject': 'eot', 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/mpeg': 'mp3' };
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const noHash = (u) => u.split('#')[0];
const decode = (s) => s.replace(/&quot;|&#34;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const encode = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// The only addresses an uploaded page may still use: Google's open font library.
const OPEN_FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

async function openPage(browser, opts, virtual) {
  const context = await browser.newContext({ viewport: DESKTOP, serviceWorkers: 'block', acceptDownloads: false, locale: opts.locale || 'pt-PT' });
  const seen = new Map(); const checked = new Map();
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    if (virtual && OPEN_FONTS.test(url)) return route.continue();
    if (virtual) { const f = virtual.get(decodeURI(noHash(url).split('?')[0])); return f ? route.fulfill({ body: f.body, contentType: f.type }) : route.abort(); }
    if (/^(data|blob):/.test(url)) return route.continue();
    const { host } = new URL(url);
    if (!checked.has(host)) checked.set(host, assertPublicUrl(url, opts).then(() => true, () => false));
    return (await checked.get(host)) ? route.continue() : route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  const pending = new Set();
  page.on('response', (r) => {
    const p = (async () => {
      const type = (r.headers()['content-type'] || '').split(';')[0];
      if (r.status() !== 200 || !/^(image|font|text\/css|application\/(font|x-font|vnd.ms-font|octet))/.test(type) || +r.headers()['content-length'] > 25e6) return;
      const item = { type, body: await r.body() };
      for (let q = r.request(); q; q = q.redirectedFrom()) seen.set(noHash(q.url()), item);
    })().catch(() => {}).finally(() => pending.delete(p));
    pending.add(p);
  });
  return { context, page, seen, settle: () => Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 8000))]) };
}

async function load(page, url) {
  const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((e) => { throw new ImportError('page-did-not-open', e.message.split('\n')[0]); });
  if (res && res.status() >= 400) throw new ImportError('http-' + res.status());
  await page.waitForLoadState('load', { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.evaluate(wakeLazyContent);
}

// Same conditions for original and copy: animations at their start, players covered by a plain box of the same size.
const PLAYERS = '[data-ps-video],[data-ps-embed],iframe,video,vturb-smartplayer,wistia-player,[id^="vid_"],[class*="smartplayer"],[class*="wistia_embed"]';
const shoot = async (page) => page.screenshot({ fullPage: true, animations: 'disabled', style: '[data-ps-marquee]{transform:none!important}', mask: [page.locator(PLAYERS)], maskColor: '#808080' });

async function capture(browser, url, opts, virtual) {
  const { context, page, seen, settle } = await openPage(browser, opts, virtual);
  try {
    opts.onStep?.('opening'); await load(page, url); opts.onStep?.('reading');
    if (await page.evaluate(findSensitiveFields)) throw new ImportError('login-or-payment-page');
    if (virtual) await page.evaluate(dropExtensionLeftovers); await page.evaluate(noteMotion);
    const before = { desktop: await shoot(page), height: await page.evaluate(() => document.documentElement.scrollHeight) };
    await page.setViewportSize(MOBILE); await page.evaluate(wakeLazyContent); // fetches mobile-only images
    before.mobile = await shoot(page); await page.evaluate(notePhoneSizes);
    await page.setViewportSize(DESKTOP); await page.waitForTimeout(400); await page.evaluate(learnScroll); await page.evaluate(learnToggles);
    const { html, report, text, baseUrl } = await page.evaluate(serialisePage);
    opts.onStep?.('saving'); await settle();
    const result = await localise(html, baseUrl, seen, opts, virtual); result.html = keepVideos(result.html);
    return { ...result, screenshots: before, report: { ...report, missing: result.missing, removed: 'scripts', original: { height: before.height, words: words(text) } }, text };
  } finally { await context.close(); }
}

/** Puts every stylesheet inline and every file in assets/, following @import and url() to the end. */
async function localise(html, baseUrl, seen, opts, virtual) {
  const assets = new Map(), missing = [], done = new Map();
  const get = async (url) => {
    if (seen.has(noHash(url))) return seen.get(noHash(url));
    if (virtual && !OPEN_FONTS.test(url)) return virtual.get(decodeURI(noHash(url).split('?')[0]));
    const r = await safeFetch(url, opts); return { type: r.type, body: r.body };
  };
  const asset = (url) => {
    if (!/^https?:/.test(url)) return Promise.resolve(url);
    const key = noHash(url), hash = url.slice(key.length);
    if (!done.has(key)) done.set(key, (async () => {
      try {
        const f = await get(key); if (!f || /^text\/html/.test(f.type)) throw new Error('not found');
        const ext = EXT[f.type] || (new URL(key).pathname.match(/\.([a-z0-9]{2,5})$/i) || [])[1]?.toLowerCase() || 'bin';
        let body = f.body;
        if (ext === 'svg') body = Buffer.from(body.toString().replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, ''));
        const path = `assets/${createHash('sha256').update(body).digest('hex').slice(0, 16)}.${ext}`;
        assets.set(path, { type: f.type, body }); return path;
      } catch (e) { missing.push({ url: key, reason: e.code || e.message }); return key; }
    })());
    return done.get(key).then((p) => p + hash);
  };
  const replaceAsync = async (s, re, fn) => { const parts = []; let at = 0; for (const m of s.matchAll(re)) { parts.push(s.slice(at, m.index), fn(...m)); at = m.index + m[0].length; } parts.push(s.slice(at)); return (await Promise.all(parts)).join(''); };
  const css = async (text, base, depth = 0) => {
    const abs = (u) => { try { return new URL(u, base).href; } catch { return u; } };
    if (depth < 6) text = await replaceAsync(text, /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?([^;]*);/g, async (all, u, media) => {
      try { const f = await get(abs(u)); if (!f) throw 0; const c = await css(f.body.toString(), abs(u), depth + 1); return media.trim() ? `@media ${media.trim()}{${c}}` : c; } catch { missing.push({ url: abs(u), reason: 'stylesheet' }); return ''; }
    });
    text = text.replace(/@charset[^;]+;/g, '');
    return replaceAsync(text, /url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/g, async (all, a, b, c) => { const u = a ?? b ?? c; return !u || /^(data:|blob:|#|assets\/)/.test(u) ? all : `url("${await asset(abs(u))}")`; });
  };
  html = await replaceAsync(html, /<link\b[^>]*>/gi, async (tag) => {
    const at = (n) => decode((tag.match(new RegExp(`\\s${n}="([^"]*)"`, 'i')) || [])[1] || ''), href = at('href');
    if (/stylesheet/i.test(at('rel'))) {
      if (/\sdisabled/i.test(tag)) return '';
      try { const f = await get(href); if (!f) throw 0; const media = at('media'); return `<style data-ps-css${media && media !== 'all' ? ` media="${encode(media)}"` : ''}>${(await css(f.body.toString(), href)).replace(/<\/style/gi, '<\\/style')}</style>`; } catch { missing.push({ url: href, reason: 'stylesheet' }); return ''; }
    }
    return /icon/i.test(at('rel')) ? tag.replace(/(\shref=")[^"]*/i, '$1' + encode(await asset(href))) : '';
  });
  html = await replaceAsync(html, /(<style\b(?![^>]*data-ps-css)[^>]*>)([\s\S]*?)(<\/style>)/gi, async (all, open, body, close) => open + (await css(body, baseUrl)) + close);
  html = await replaceAsync(html, /(\sstyle=")([^"]*url\([^"]*)(")/gi, async (all, a, body, z) => a + encode(await css(decode(body), baseUrl)) + z);
  html = await replaceAsync(html, /<(img|source|input|image|use|audio|track|meta)\b[^>]*>/gi, async (tag, name) => {
    if (/^meta$/i.test(name)) return /og:image"|twitter:image"/.test(tag) ? replaceAsync(tag, /(\scontent=")([^"]*)/gi, async (x, a, u) => a + encode(await asset(decode(u)))) : tag;
    tag = await replaceAsync(tag, /(\s(?:src|href)=")([^"]*)/gi, async (x, a, u) => a + encode(await asset(decode(u))));
    return replaceAsync(tag, /(\ssrcset=")([^"]*)/gi, async (x, a, s) => a + encode((await Promise.all(decode(s).split(/,\s+(?=\S)/).map(async (p) => { const [u, ...d] = p.trim().split(/\s+/); return [await asset(u), ...d].join(' '); }))).join(', ')));
  });
  html = await replaceAsync(html, /(data-ps-poster=")([^"]*)/g, async (x, a, u) => a + encode(await asset(decode(u))));
  // A plain video file on the authorised site can come along. Player streams cannot.
  html = await replaceAsync(html, /<div\b[^>]*data-ps-provider="file"[^>]*>/g, (tag) => replaceAsync(tag, /data-ps-original="([^"]*)"/g, async (x, u) => `data-ps-original="${u}" data-ps-src="${encode(await asset(decode(u)))}"`));
  // Every picture that did not come along keeps its place and size, marked for the editor.
  const gone = new Set(missing.map((m) => m.url)); let places = 0;
  html = html.replace(/<img\b[^>]*>/g, (tag) => { const u = decode((tag.match(/\ssrc="([^"]*)"/) || [])[1] || ''); if (!gone.has(noHash(u))) return tag; places++; return tag.replace(/\ssrcset="[^"]*"/, '').replace(/\ssrc="[^"]*"/, ` src="${BLANK}" data-ps-missing="${encode(u.split('/').pop().split('?')[0])}"`); });
  return { html, assets, missing, places };
}

const words = (t) => (t.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).length;
const bag = (t) => { const m = new Map(); for (const w of t.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []) m.set(w, (m.get(w) || 0) + 1); return m; };

// Runs inside Chromium: share of pixels that match, and the bands of the page that do not.
async function comparePictures([a, b]) {
  const load = async (x) => createImageBitmap(await (await fetch('data:image/png;base64,' + x)).blob());
  const [p, q] = [await load(a), await load(b)], w = Math.min(p.width, q.width), h = Math.max(p.height, q.height), band = 100, off = [];
  const draw = (i, y) => { const c = new OffscreenCanvas(w, band).getContext('2d', { willReadFrequently: true }); c.fillStyle = '#f0f'; if (y < i.height) c.drawImage(i, 0, -y); else c.fillRect(0, 0, w, band); return c.getImageData(0, 0, w, band).data; };
  let same = 0, all = 0;
  for (let y = 0; y < h; y += band) { const m = draw(p, y), n = draw(q, y); let ok = 0; const rows = Math.min(band, h - y), t = w * rows; for (let k = 0; k < t * 4; k += 4) if (Math.abs(m[k] - n[k]) < 20 && Math.abs(m[k + 1] - n[k + 1]) < 20 && Math.abs(m[k + 2] - n[k + 2]) < 20) ok++; same += ok; all += t; if (ok / t < 0.97) off.push({ y, match: +(ok / t).toFixed(3) }); }
  return { match: same / all, off };
}

/**
 * Opens the saved copy with the internet blocked and measures it against the original.
 * score: 0 to 10, from the weaker of desktop and phone. differences: where to look, in page pixels.
 */
export async function checkFidelity(browser, { html, assets, text, report, screenshots }) {
  const files = new Map([['https://studio.invalid/', { type: 'text/html; charset=utf-8', body: Buffer.from(html) }]]);
  for (const [p, f] of assets) files.set('https://studio.invalid/' + p, f);
  const context = await browser.newContext({ viewport: DESKTOP, javaScriptEnabled: true }); const blocked = [];
  try {
    await context.route('**/*', (r) => { const u = r.request().url(), f = files.get(noHash(u)); if (f) return r.fulfill({ body: f.body, contentType: f.type }); if (/^(data|blob):/.test(u)) return r.continue(); if (!/favicon/.test(u)) blocked.push(u); return r.abort(); });
    const page = await context.newPage(); await page.goto('https://studio.invalid/', { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
    const got = await page.evaluate(() => ({ text: document.body.innerText, height: document.documentElement.scrollHeight, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).length, images: document.images.length }));
    const desktop = await shoot(page); await page.setViewportSize(MOBILE); await page.waitForTimeout(700); const mobile = await shoot(page);
    const lab = await context.newPage(); const look = (a, b) => lab.evaluate(comparePictures, [a.toString('base64'), b.toString('base64')]), d = await look(screenshots.desktop, desktop), m = await look(screenshots.mobile, mobile);
    const a = bag(text), b = bag(got.text); let hit = 0, all = 0; for (const [w, c] of a) { all += c; hit += Math.min(c, b.get(w) || 0); }
    return { score: Math.floor(Math.min(d.match, m.match) * 1000) / 100, match: { desktop: d.match, mobile: m.match }, differences: { desktop: d.off, mobile: m.off }, textKept: all ? hit / all : 1, heightRatio: got.height / report.original.height, images: got.images, brokenImages: got.broken, stillRemote: blocked, desktop, mobile };
  } finally { await context.close(); }
}

// An exact copy starts with everything in place: videos that can be embedded keep playing until the user changes them.
const keepVideos = (html) => html.replace(/<div\b[^>]*data-ps-video[^>]*>/g, (tag) => { if (/data-ps-src=/.test(tag)) return tag; const v = parseVideo(decode((tag.match(/data-ps-original="([^"]*)"/) || [])[1] || '')); return v ? tag.replace(/>$/, ` data-ps-src="${encode(v.src)}">`) : tag; });

// Open fonts (npm @fontsource) that give each type style a similar feel. The host stores them in assets/.
export const FONT_SUGGESTIONS = { sans: ['Figtree', 'Manrope', 'Albert Sans'], serif: ['Newsreader', 'Source Serif 4', 'Lora'] };
const STACK = { sans: 'system-ui, sans-serif', serif: 'Georgia, serif' };

/** Reads order, layout and style of any public page. */
export async function readPage(url, { browser, ...opts }) {
  await assertPublicUrl(url, opts);
  const { context, page } = await openPage(browser, opts);
  try {
    await load(page, url); if (await page.evaluate(findSensitiveFields)) throw new ImportError('login-or-payment-page');
    return { outline: await page.evaluate(outlineSections), design: await page.evaluate(readDesign) };
  } finally { await context.close(); }
}

/**
 * "Recriar com IA": any public link -> a new editable page with that layout, colours and style.
 * brief + complete: texts written for the user's product. Without them, guidance text to fill in.
 * brand: { accent, paper, ink ... } replaces the colours that were read.
 */
export async function recreatePage(url, { brief, brand, complete, lang = 'pt', ...opts }) {
  const { outline, design } = await readPage(url, opts);
  const theme = makeTheme({ ...design, font: STACK[design.type.body], headFont: STACK[design.type.head], emFont: STACK[design.type.highlight] || 'inherit' }, brand);
  const text = brief && complete ? await writeCopy(outline, brief, { complete, locale: lang }) : { copy: [], title: '', description: '' };
  return { mode: 'recreated', outline, design, theme, html: buildFromOutline(outline, { locale: lang, theme, ...text }), assets: new Map(), source: { mode: 'recreated', url } };
}

/** The one-field flow: paste a link. Sites that publish allow-all give an exact copy; every other public page is recreated. */
export async function importLink(url, opts) {
  const permission = await verifyPermission(url, opts.code, opts);
  return permission.ok ? { mode: 'full', ...(await importPage(url, opts)) } : recreatePage(url, opts);
}

/** Faithful import of a page whose site allows it (see permission.js). */
export async function importPage(url, { browser, code, ...opts }) {
  const permission = await verifyPermission(url, code, opts);
  if (!permission.ok) throw new ImportError('permission-not-found', permission.host);
  const page = await capture(browser, url, opts);
  opts.onStep?.('comparing');
  return { ...page, source: { mode: 'verified', url, permission }, fidelity: await checkFidelity(browser, page) };
}

/** Faithful import of files the user holds: Map of "index.html", "img/a.png" -> { type, body }. Nothing is fetched online. */
export async function importFiles(files, { browser, declaration, ...opts }) {
  if (!declaration?.ownsRights) throw new ImportError('declaration-required');
  const entry = [...files.keys()].filter((k) => /(^|\/)index\.html?$/i.test(k)).sort((a, b) => a.length - b.length)[0] || [...files.keys()].find((k) => /\.html?$/i.test(k));
  if (!entry) throw new ImportError('no-html-file');
  const virtual = new Map([...files].map(([k, f]) => ['https://upload.invalid/' + k.replace(/^\/+/, ''), f]));
  const page = await capture(browser, 'https://upload.invalid/' + entry.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/'), opts, virtual);
  return { ...page, source: { mode: 'files', declaration: { ...declaration, at: new Date().toISOString() } }, fidelity: await checkFidelity(browser, page) };
}

/** Any public page: returns only the order and kind of sections. Feed it to buildFromOutline. */
export async function outlinePage(url, { browser, ...opts }) {
  await assertPublicUrl(url, opts);
  const { context, page } = await openPage(browser, opts);
  try { await load(page, url); if (await page.evaluate(findSensitiveFields)) throw new ImportError('login-or-payment-page'); return await page.evaluate(outlineSections); } finally { await context.close(); }
}
