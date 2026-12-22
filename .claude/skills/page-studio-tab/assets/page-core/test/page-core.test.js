import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { unzipSync } from 'fflate';
import { startFixture, png } from './fixture.js';
import { importPage, importFiles, outlinePage, importLink, recreatePage, readPage } from '../server/importer.js';
import { assertPublicUrl, isPrivateAddress } from '../server/safe-url.js';
import { permissionCode } from '../server/permission.js';
import { buildFromOutline, BLOCK_KINDS, blockHtml, contrast, makeTheme } from '../shared/blocks.js';
import { parseVideo } from '../shared/video.js';
import { buildSite, zipSite, preflight, checkTracking } from '../shared/exporter.js';
import { handleEvent } from '../site/conversions.mjs';

let browser, fx, opts, page, host, files;
const served = new Map();
before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  fx = await startFixture(); fx.state.code = permissionCode('secret', 'user1', fx.host);
  opts = { browser, code: fx.state.code, allowHosts: [fx.host] };
  files = { runtime: await readFile(new URL('../site/runtime.js', import.meta.url), 'utf8'), conversions: await readFile(new URL('../site/conversions.mjs', import.meta.url), 'utf8') };
  const root = new URL('../', import.meta.url);
  host = createServer(async (q, r) => {
    const p = q.url.split('?')[0]; const type = { js: 'text/javascript', mjs: 'text/javascript', png: 'image/png', html: 'text/html' }[p.split('.').pop()] || 'text/html';
    r.setHeader('content-type', type + '; charset=utf-8');
    if (served.has(p)) return r.end(served.get(p));
    if (p === '/host.html') return r.end('<!doctype html><iframe id="f" style="width:1200px;height:800px"></iframe><script type="module">import {PageEditor} from "/client/editor.js";window.PageEditor=PageEditor;window.ready=1</script>');
    try { r.end(await readFile(new URL('.' + p, root))); } catch { r.statusCode = 404; r.end(); }
  });
  await new Promise((r) => host.listen(0, '127.0.0.1', r)); host.base = `http://127.0.0.1:${host.address().port}`;
  const steps = []; page = await importPage(fx.url, { ...opts, onStep: (s) => steps.push(s) }); assert.deepEqual(steps, ['opening', 'reading', 'saving', 'comparing']);
});
after(async () => { await browser.close(); fx.close(); host.closeAllConnections(); host.close(); });

test('private and odd addresses are refused', async () => {
  for (const ip of ['127.0.0.1', '10.1.1.1', '169.254.169.254', '192.168.0.1', '100.64.0.1', '::1', 'fd00::1', '::ffff:127.0.0.1', '2002:7f00:1::']) assert.ok(isPrivateAddress(ip), ip);
  assert.ok(!isPrivateAddress('8.8.8.8') && !isPrivateAddress('2606:4700::1'));
  for (const u of ['file:///etc/passwd', 'http://127.0.0.1/', 'http://[::1]/', 'http://2130706433/', 'http://u:p@example.com/', 'http://8.8.8.8:22/', 'nope']) await assert.rejects(assertPublicUrl(u), undefined, u);
});
test('full import needs the owner code; the code differs per account and host', async () => {
  await assert.rejects(importPage(fx.url, { ...opts, code: permissionCode('secret', 'user2', fx.host) }), /permission-not-found/);
  assert.equal(page.source.permission.method, 'meta');
});
test('one permission for the whole site: people paste a link and nothing else', async () => {
  const { verifyPermission } = await import('../server/permission.js'), bare = { browser, allowHosts: [fx.host], resolveTxt: async () => [] }, code = fx.state.code; fx.state.code = 'none';
  try {
    const s = await importLink(fx.url, bare); assert.equal(s.mode, 'recreated'); assert.ok(!s.html.includes('horta'));
    fx.state.rule = 'allow-all\n'; const full = await importLink(fx.url, bare); assert.equal(full.mode, 'full'); assert.match(full.html, /horta/);
    fx.state.rule = 'allow-all /afiliados/\n'; const can = async (p) => (await verifyPermission(fx.url + p, undefined, bare)).ok;
    assert.deepEqual([await can('afiliados/oferta'), await can('afiliados'), await can('afiliados-2'), await can('')], [true, true, false, false]);
    fx.state.rule = '# allow-all is not set here'; assert.equal(await can(''), false);
  } finally { fx.state.rule = ''; fx.state.code = code; }
});
test('living effects: entrances, scroll effects and hidden answers keep working after the old script is gone', async () => {
  const site = buildSite({ html: page.html.replace(/<form[\s\S]*?<\/form>/, ''), assets: page.assets, files }); for (const [k, v] of Object.entries(site)) if (k.startsWith('public/')) served.set('/fx/' + k.slice(7), Buffer.from(v)); served.set('/fx/', Buffer.from(site['public/index.html']));
  const p = await browser.newPage(); await p.route((u) => u.host !== new URL(host.base).host, (r) => r.fulfill({ body: '' })); await p.goto(host.base + '/fx/'); await p.waitForTimeout(300);
  assert.equal(await p.locator('#fx').getAttribute('data-in'), null); await p.locator('#fx').scrollIntoViewIfNeeded(); await p.mouse.wheel(0, 300); await p.waitForTimeout(900); assert.equal(await p.locator('#fx').getAttribute('data-in'), ''); assert.equal(await p.locator('#fx h2').evaluate((e) => getComputedStyle(e).opacity), '1');
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(200); const s = await p.evaluate(() => [new DOMMatrix(getComputedStyle(document.getElementById('prog')).transform).a, parseFloat(document.body.style.getPropertyValue('--sy')), scrollY, document.querySelector('.hero').classList.contains('past')]);
  assert.ok(Math.abs(s[0] - 1) < 0.02 && Math.abs(s[1] - s[2]) < 3 && s[3], JSON.stringify(s));
  await p.evaluate(() => [...document.querySelectorAll('.hq button')].forEach((b) => b.click())); assert.deepEqual(await p.evaluate(() => [h1.hidden, h2.hidden]), [true, false]); await p.close();
});
test('a page saved with inspect element: extension leftovers go, missing pictures keep a marked place', async () => {
  const html = '<!doctype html><html><head><script src="chrome-extension://abc/x.js"></script></head><body bis_register="1"><h1>Oficina</h1><img src="assets/peca.webp" width="300" height="200" alt="Peça"><img src="assets/peca.webp" width="90" height="60" alt=""><deepl-input-controller>DEEPL</deepl-input-controller></body></html>';
  const r = await importFiles(new Map([['index.html', { type: 'text/html', body: Buffer.from(html) }]]), { browser, declaration: { ownsRights: true } });
  assert.doesNotMatch(r.html, /chrome-extension|deepl|bis_/i); assert.equal(r.places, 2); assert.match(r.html, /data-ps-missing="peca\.webp"/); assert.ok(preflight(r.html).some((x) => x.code === 'image-missing'));
  const t = await browser.newPage(); await t.goto(host.base + '/host.html'); await t.waitForFunction('window.ready');
  assert.deepEqual(await t.evaluate(async (h) => { const e = new PageEditor(document.querySelector('iframe'), { baseHref: '/files/' }); await e.load(h); const m = e.missingImages(); return [m.length, m[0].count, m[0].width, e.fillMissing([{ name: 'Peca.PNG', src: 'assets/new.png' }]), e.missingImages().length]; }, r.html), [1, 2, 300, 2, 0]); await t.close();
});
test('carousels are rebuilt without their script', () => {
  assert.match(page.html, /data-ps-carousel/); assert.doesNotMatch(page.html, />Clone</); assert.ok(page.report.behaviours.some((b) => b.type === 'carousel' && b.rebuilt));
});
test('login and payment pages are refused in every mode', async () => {
  fx.state.extra = '<input type="password">';
  try { await assert.rejects(importPage(fx.url, opts), /login-or-payment/); await assert.rejects(outlinePage(fx.url, opts), /login-or-payment/); } finally { fx.state.extra = ''; }
});
test('the copy is complete without internet', () => {
  assert.deepEqual(page.missing, []); const f = page.fidelity;
  assert.deepEqual(f.stillRemote, []); assert.equal(f.brokenImages, 0);
  assert.ok(f.textKept > 0.99, 'text ' + f.textKept); assert.ok(Math.abs(f.heightRatio - 1) < 0.05, 'height ' + f.heightRatio); assert.ok(f.score >= 9, 'score ' + f.score + JSON.stringify(f.differences));
  assert.equal([...page.assets.keys()].length, 7); // hero, one, two, two-big, mobile, wide, icon
});
test('old code, trackers and destinations are gone and reported', () => {
  assert.doesNotMatch(page.html, /<script|onclick|fbq|facebook\.com|crm\.example/i);
  assert.equal(page.report.trackers[0].id, '123456789012345');
  assert.equal(page.report.forms[0].action, 'https://crm.example.com/send');
  assert.equal(page.report.links.filter((l) => l.url.includes('pay.example.com')).length, 2);
});
test('in-memory CSS, animations, hidden button and FAQ are recovered', () => {
  assert.match(page.html, /\.inject\s*\{[^}]*rgb\(1, 99, 50\)/); assert.doesNotMatch(page.html, /data-aos/);
  assert.match(page.report.hidden[0].text, /Comprar agora/); assert.match(page.html, /data-ps-toggle="ps-panel-/);
});
test('protected and public videos become slots with the right size', () => {
  const [a, b] = page.report.videos; assert.equal(page.report.videos.length, 2);
  assert.equal(a.provider, 'youtube'); assert.equal(a.protected, false); assert.equal(b.provider, 'vturb'); assert.equal(b.protected, true);
  assert.ok(Math.abs(b.width / b.height - 16 / 9) < 0.02); assert.doesNotMatch(page.html, /blob:/);
});
test('own files can be imported without internet, after a declaration', async () => {
  const up = new Map([['site/index.html', { type: 'text/html', body: Buffer.from('<!doctype html><title>x</title><link rel=stylesheet href="a.css"><h1>Olá</h1><img src="i/p 1.png">') }], ['site/a.css', { type: 'text/css', body: Buffer.from('h1{color:red}') }], ['site/i/p 1.png', { type: 'image/png', body: png(20, 20, [1, 1, 1]) }]]);
  await assert.rejects(importFiles(up, { browser }), /declaration-required/);
  const r = await importFiles(up, { browser, declaration: { ownsRights: true } });
  assert.deepEqual(r.missing, []); assert.equal(r.fidelity.brokenImages, 0); assert.match(r.html, /h1\{color:red\}/);
});
test('structure mode keeps no text, image or address of the original', async () => {
  const o = await outlinePage(fx.url, opts); assert.ok(o.length >= 5); assert.ok(o.some((s) => /video/i.test(s.kind)) && o.some((s) => s.kind === 'form') && o.some((s) => s.kind === 'guarantee'));
  const raw = JSON.stringify(o) + buildFromOutline(o); for (const w of ['horta', 'varanda', 'checkout/1', '127.0.0.1', '#E2571B', 'Solo']) assert.ok(!raw.toLowerCase().includes(w.toLowerCase()), w);
  for (const k of BLOCK_KINDS) for (const locale of ['pt', 'en']) assert.doesNotMatch(blockHtml(k, { locale }), /undefined/);
  assert.ok(preflight(buildFromOutline(o)).some((x) => x.code === 'placeholder-text'));
});
test('recreate: layout, colours and style of a dark premium page, with new words', async () => {
  const kinds = ['nav', 'hero', 'strip', 'steps', 'gallery', 'videos', 'benefits', 'offer', 'faq', 'cta', 'footer'];
  const shape = kinds.map((kind) => ({ kind, columns: kind === 'benefits' ? 4 : 3, vivid: kind === 'steps', rolling: kind === 'gallery' ? 2 : 0, vertical: true, videos: 2 }));
  const theme = makeTheme({ paper: '#0c0805', ink: '#f5ece3', accent: '#ff6b2c', onAccent: '#140a05', tint: '#17110d', radius: '28px', btnRadius: '999px', emItalic: true, emFont: 'Georgia, serif', headWeight: 600, h1: '76px' });
  const secret = Object.fromEntries(kinds.map((k) => [k, { title: 'Segredo *original*', brand: 'MarcaAlheia', cta: 'FraseAlheia', price: '29,90 Kz' }]));
  fx.files['/dark'] = ['text/html; charset=utf-8', buildFromOutline(shape, { theme, copy: kinds.map((k) => secret[k]) })];
  const { outline, design } = await readPage(fx.url + 'dark', opts);
  assert.deepEqual(outline.map((s) => s.kind), kinds); assert.equal(outline[3].vivid, true); assert.equal(outline[4].rolling, 2); assert.equal(outline[5].vertical, true); assert.equal(outline[6].columns, 4);
  assert.equal(design.paper, '#0c0805'); assert.equal(design.accent, '#ff6b2c'); assert.equal(design.ink, '#f5ece3'); assert.equal(design.btnRadius, '999px'); assert.equal(design.radius, '28px'); assert.equal(design.emItalic, true); assert.equal(design.type.highlight, 'serif');
  let prompt = ''; const brief = { product: 'Curso de cerâmica', brand: 'Barro Vivo', price: '15.000 Kz', contact: '+244 900 000 000' };
  const complete = async (p) => { prompt = p; return 'Aqui: ' + JSON.stringify({ title: 'Barro Vivo', description: 'd', sections: kinds.map((k, index) => ({ index, brand: 'Barro Vivo', title: 'Faz a tua *primeira peça*', sub: '<img src=x onerror=1>Aulas', cta: 'Quero', price: '15.000 Kz', evil: 1, items: ['offer', 'strip'].includes(k) ? ['Forno'] : [{ title: 'Amassar', text: 'Com as mãos' }, { title: 'Cozer', text: 'No forno' }] })) }); };
  const r = await importLink(fx.url + 'dark', { ...opts, code: undefined, brief, complete });
  assert.equal(r.mode, 'recreated'); for (const w of ['Segredo', 'MarcaAlheia', 'FraseAlheia', '29,90']) assert.ok(!(r.html + prompt).includes(w), w);
  assert.match(r.html, /<em>primeira peça<\/em>/); assert.match(r.html, /--ps-accent:#ff6b2c/); assert.match(r.html, /wa\.me\/244900000000/); assert.doesNotMatch(r.html, /<[^>]*onerror|<img src=x/);
  assert.ok((await recreatePage(fx.url + 'dark', { ...opts, brand: { accent: '#1166cc' } })).html.includes('--ps-accent:#1166cc'));
});
test('themes stay readable whatever was found', () => {
  for (const f of [{ paper: '#ffff00', ink: '#ffffff' }, { paper: '#222222', ink: '#333333', accent: '#f0f0f0', onAccent: '#ffffff' }, {}]) { const t = makeTheme(f); assert.ok(contrast(t.ink, t.paper) >= 4.5 && contrast(t.onAccent, t.accent) >= 4.5); }
});
test('video links, embed codes and bad input', () => {
  assert.equal(parseVideo('https://youtu.be/abcdefghijk?t=3').src, 'https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0');
  assert.equal(parseVideo('https://www.youtube.com/watch?app=desktop&v=abcdefghijk').provider, 'youtube');
  assert.equal(parseVideo('<iframe width="1" src="https://player.vimeo.com/video/123456789?h=abcdef12"></iframe>').src, 'https://player.vimeo.com/video/123456789?h=abcdef12');
  assert.equal(parseVideo('assets/abc.mp4').kind, 'file');
  for (const x of ['', 'javascript:alert(1)', 'https://evil.example/embed', 'http://a.com/v.mp4', 'https://evilyoutube.com.example/x']) assert.equal(parseVideo(x), null, x);
});

let edited;
test('editor: text, styles, images, video, links, forms, sections, history', async () => {
  for (const [p, f] of page.assets) served.set('/files/' + p, f.body); served.set('/files/assets/new.png', png(50, 50, [5, 200, 5]));
  const tab = await browser.newPage(); const errors = []; tab.on('pageerror', (e) => errors.push(e.message));
  await tab.goto(host.base + '/host.html'); await tab.waitForFunction('window.ready');
  const r = await tab.evaluate(async (html) => {
    const ed = (window.ed = new PageEditor(document.querySelector('iframe'), { baseHref: '/files/' })); await ed.load(html.replace('</body>', '<script>parent.HACKED=1</script><img src=x onerror="parent.HACKED=1"></body>'));
    const o = {}, q = (s) => ed.doc.querySelector(s), css = (s, p) => ed.doc.defaultView.getComputedStyle(q(s))[p]; await new Promise((r) => setTimeout(r, 400));
    o.hacked = !!window.HACKED; q('img[src=x]')?.remove();
    o.start = ed.getHtml().length;
    ed.select(q('h1')); ed.setStyle('color', 'rgb(255, 200, 0)'); ed.setStyle('font-size', '30px', 'mobile'); o.h1 = css('h1', 'color'); o.h1size = css('h1', 'fontSize');
    ed.undo(); ed.undo(); o.undone = css('h1', 'color'); ed.redo(); ed.redo(); o.redone = css('h1', 'color');
    o.bad = [ed.setStyle('color', 'red}body{display:none'), ed.setStyle('position', 'fixed'), ed.setLink('javascript:alert(1)', { id: ed.links()[0].id }), ed.replaceImage('javascript:1', { id: ed.images()[0].id })];
    const pic = ed.images().find((i) => i.alt === 'Larga'); ed.replaceImage('assets/new.png', { id: pic.id, alt: 'Nova' }); o.pic = [q('picture source'), q('picture img').getAttribute('src'), q('picture img').alt];
    ed.select(q('.hero')); ed.replaceImage('assets/new.png'); o.bg = css('.hero', 'backgroundImage');
    for (const v of ed.videos()) ed.replaceVideo('https://youtu.be/ZZZZZZZZZZZ', { id: v.id }); o.videos = ed.videos().map((v) => v.src);
    o.links = ed.replaceLink('https://pay.example.com/checkout/1', 'https://minha.example/pagar', { event: 'InitiateCheckout' });
    o.colours = ed.colours().map((c) => c.colour); o.swap = ed.replaceColour('#E2571B', '#0000ff'); o.btn = css('.btn:not(#late .btn)', 'backgroundColor');
    ed.select(q('form')); o.form = ed.setForm({ mode: 'whatsapp', target: '244900000000' }); ed.setEvent('Lead');
    o.found = ed.replaceText('Horta em Casa', 'Jardim Vivo');
    ed.select(q('#late')); ed.setReveal(1); ed.select(q('.cards > div')); ed.duplicate(); o.cards = ed.doc.querySelectorAll('.cards > div').length; ed.move(1); ed.remove(); o.cards2 = ed.doc.querySelectorAll('.cards > div').length;
    ed.select(q('.hero')); ed.insertBlock('benefits', { columns: 3 }); o.block = q('.hero').nextElementSibling.dataset.psBlock; ed.undo(); o.noBlock = !q('[data-ps-block]');
    ed.setFont('Georgia, serif', { target: 'headings' }); o.font = css('h1', 'fontFamily'); ed.setSeo({ title: 'Jardim Vivo', description: 'Novo' }); ed.setCustomCss('footer{letter-spacing:1px}');
    const again = ed.getHtml(); await ed.load(again); o.reload = css('h1', 'color'); o.stable = ed.getHtml() === again; return o;
  }, page.html);
  assert.equal(r.hacked, false); assert.equal(r.h1, 'rgb(255, 200, 0)'); assert.equal(r.h1size, '52px'); assert.equal(r.undone, 'rgb(255, 255, 255)'); assert.equal(r.redone, r.h1);
  assert.deepEqual(r.bad, [false, false, false, false]); assert.deepEqual(r.pic, [null, 'assets/new.png', 'Nova']); assert.match(r.bg, /files\/assets\/new\.png/);
  assert.equal(r.videos.length, 2); assert.ok(r.videos.every((v) => v.includes('ZZZZZZZZZZZ'))); assert.equal(r.links, 2);
  assert.ok(r.colours.includes('#e2571b')); assert.equal(r.swap, 1); assert.equal(r.btn, 'rgb(0, 0, 255)'); assert.equal(r.form, true); assert.ok(r.found >= 1);
  assert.equal(r.cards, 3); assert.equal(r.cards2, 2); assert.equal(r.block, 'benefits'); assert.ok(r.noBlock); assert.match(r.font, /Georgia/); assert.equal(r.reload, r.h1); assert.ok(r.stable, 'save/load is stable');
  // typing with the real mouse and keyboard
  const h2 = tab.frameLocator('iframe').locator('h2', { hasText: 'Módulos' }); await h2.dblclick(); await tab.keyboard.press('ControlOrMeta+a'); await tab.keyboard.type('O que vais aprender'); await tab.keyboard.press('Escape');
  edited = await tab.evaluate(() => ed.getHtml({ final: true })); assert.match(edited, /O que vais aprender/); assert.doesNotMatch(edited, /contenteditable|data-ps-ui|data-ps-on|Content-Security|<base|youtube\.com\/embed\/abc/);
  assert.deepEqual(errors, []); await tab.close();
});

const tracking = { meta: [{ id: '555555555555555', server: true }, { id: '666666666666666', server: true }, { id: '777777777777777' }], gtm: ['GTM-TEST123', 'GTM-TEST456'], ga4: ['G-TEST12345'], googleAds: [{ id: 'AW-123456789', label: 'AbCdEfGhIjK', event: 'InitiateCheckout' }], tiktok: [{ id: 'CABCDEFGHIJ123456789', server: true }], verification: { meta: '<meta name="facebook-domain-verification" content="abc123">' }, privacyUrl: '/privacidade', customHead: '<script>window.CUSTOM=1</script>' };
test('export: preflight, files, no secrets', () => {
  assert.deepEqual(preflight(edited, { tracking }).filter((x) => x.level === 'error'), []);
  assert.deepEqual(checkTracking({ metaPixel: "1');alert(1)//" }), ["bad-id:meta:1');alert(1)//"]);
  const assets = new Map([...page.assets, ['assets/new.png', { body: png(50, 50, [5, 200, 5]) }]]), z = unzipSync(zipSite(buildSite({ html: edited, assets, tracking, files, name: 'Jardim Vivo' })));
  for (const f of ['public/index.html', 'public/runtime.js', 'public/config.js', 'public/assets/new.png', 'vercel.json', 'netlify.toml', 'api/events.js', 'netlify/functions/events.mjs', 'lib/conversions.mjs', '.env.example', 'LEIA-ME.md']) assert.ok(z[f], f);
  assert.equal(JSON.parse(Buffer.from(z['vercel.json'])).outputDirectory, 'public'); assert.equal(Object.keys(buildSite({ html: edited, files })).some((k) => k.startsWith('api/')), false);
  for (const [k, v] of Object.entries(z)) if (k.startsWith('public/')) served.set('/live/' + k.slice(7), Buffer.from(v)); served.set('/live/', Buffer.from(z['public/index.html']));
});
test('published page: consent first, then pixels, events, delay, FAQ, video and form', async () => {
  const ctx = await browser.newContext(); const hits = [], sent = [];
  await ctx.route((u) => u.host !== new URL(host.base).host, (r) => { hits.push(r.request().url()); return r.fulfill({ body: '' }); });
  await ctx.route('**/api/events', (r) => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: {} }); });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); await p.goto(host.base + '/live/');
  const third = () => hits.filter((h) => /facebook|googletagmanager|tiktok/.test(h)); await p.waitForTimeout(300);
  assert.deepEqual(third(), []); assert.equal(sent.length, 0); assert.equal(await p.locator('iframe[src*="ZZZZZZZZZZZ"]').count(), 2);
  await p.getByRole('button', { name: 'Aceitar' }).click(); await p.waitForTimeout(300);
  assert.equal(third().length, 5); /* Meta 1, GTM 2, gtag 1, TikTok 1 */ assert.equal(await p.evaluate(() => fbq.queue.filter((x) => x[0] === 'init').length), 3); assert.equal(sent[0].name, 'PageView'); assert.equal(await p.evaluate('window.CUSTOM'), 1);
  await p.waitForTimeout(900); assert.ok(await p.getByText('Comprar agora').isVisible());
  const a = p.getByText('Não, basta uma varanda.'); assert.ok(!(await a.isVisible())); const faq = p.getByText('Preciso de jardim?'); await faq.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); /* let the compositor settle around cross-origin iframes */ await faq.click(); assert.ok(await a.isVisible());
  const track = p.locator('[data-ps-carousel]'); await p.getByRole('button', { name: 'Seguinte' }).click(); await p.waitForTimeout(700); assert.ok((await track.evaluate((t) => t.scrollLeft)) > 100, 'carousel moves');
  await p.evaluate(() => addEventListener('click', (e) => e.target.closest('a') && e.preventDefault())); await p.getByText('Quero a minha vaga').click(); assert.equal(sent.at(-1).name, 'InitiateCheckout');
  const q = await p.evaluate(() => fbq.queue.map((x) => [...x]).filter((x) => x[0] === 'track')); assert.equal(q.at(-1)[3].eventID, sent.at(-1).id, 'same id in browser and server'); assert.ok(await p.evaluate(() => dataLayer.some((x) => x[1] === 'conversion' && x[2].send_to === 'AW-123456789/AbCdEfGhIjK')), 'Google Ads conversion');
  await p.fill('input[name=email]', 'a@b.co'); const [pop] = await Promise.all([ctx.waitForEvent('page'), p.getByRole('button', { name: 'Enviar' }).click()]); await pop.waitForLoadState().catch(() => {});
  assert.ok(hits.some((h) => h.startsWith('https://wa.me/244900000000'))); assert.equal(sent.at(-1).user.email, 'a@b.co');
  assert.deepEqual(errors, []); await ctx.close();
});
test('the exported server functions run on both hosts', async () => {
  const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises'), { join, dirname } = await import('node:path'), { tmpdir } = await import('node:os'), { pathToFileURL } = await import('node:url');
  const dir = await mkdtemp(join(tmpdir(), 'ps-'));
  for (const [k, v] of Object.entries(buildSite({ html: edited, tracking, files }))) { await mkdir(dirname(join(dir, k)), { recursive: true }); await writeFile(join(dir, k), v); }
  const body = { name: 'Lead', id: 'abcdefgh1', url: 'https://x.co/' }, vercel = (await import(pathToFileURL(join(dir, 'api/events.js')))).default, netlify = (await import(pathToFileURL(join(dir, 'netlify/functions/events.mjs')))).default;
  const res = { status(c) { this.code = c; return this; }, json(j) { this.body = j; }, end() {} };
  await vercel({ method: 'POST', headers: { origin: 'https://x.co', host: 'x.co' }, body }, res); assert.equal(res.code, 200);
  await vercel({ method: 'GET', headers: {} }, res); assert.equal(res.code, 405);
  assert.equal((await netlify(new Request('https://x.co/api/events', { method: 'POST', headers: { origin: 'https://x.co' }, body: JSON.stringify(body) }), {})).status, 200);
  await rm(dir, { recursive: true });
});
test('conversion APIs: hashed data, right endpoints, junk refused', async () => {
  const calls = [], fake = async (u, o) => { calls.push([u, o, JSON.parse(o.body)]); return { ok: true, json: async () => ({ code: 0 }) }; };
  const env = { META_CAPI_TOKEN_11111111: 'tok', META_CAPI_TOKEN_22222222: 'tok2', TIKTOK_ACCESS_TOKEN_TTTTTTTTTT: 'tt' }, base = { origin: 'https://x.co', host: 'x.co', ip: '1.2.3.4', userAgent: 'UA' }, body = { name: 'Lead', id: 'abcdefgh1', url: 'https://x.co/', user: { email: ' A@B.co ', phone: '+244 900 000 000' } };
  assert.equal((await handleEvent({ ...base, body }, env, fake)).status, 200);
  const two = calls.splice(1, 1)[0]; assert.match(two[0], /22222222\/events/); assert.equal(two[2].access_token, 'tok2');
  assert.equal(calls[0][0], 'https://graph.facebook.com/v26.0/11111111/events'); assert.equal(calls[1][0], 'https://business-api.tiktok.com/open_api/v1.3/event/track/');
  assert.match(calls[0][2].data[0].user_data.em[0], /^[0-9a-f]{64}$/); assert.doesNotMatch(calls[0][1].body + calls[1][1].body, /A@B|a@b\.co|900 000/); assert.equal(calls[1][1].headers['Access-Token'], 'tt');
  assert.equal((await handleEvent({ ...base, body: { ...body, name: 'Purchase' } }, env, fake)).status, 400);
  assert.equal((await handleEvent({ ...base, origin: 'https://evil.co', body }, env, fake)).status, 403); assert.equal((await handleEvent({ ...base, body: null }, env, fake)).status, 400);
});
