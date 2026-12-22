// Real clicks and drags in Chrome. Run "npm run demo" first. CHROME_PATH points to an installed Chrome.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { fromTemplate } from '../shared/templates.js';
import { translator } from '../shared/i18n.js';
import { buildPage } from '../shared/publish.js';
import { newBlock } from '../shared/schema.js';

let browser, server, base, page, got = [], shots = process.env.SHOTS;
const errors = [], quiz = fromTemplate('diagnosis', translator('pt'));
quiz.steps.at(-1).blocks.at(-1).props.target.phone = '244923000000';
quiz.settings.tracking.meta = [{ id: '123456789012345' }];
before(async () => {
  server = createServer(async (q, r) => {
    if (q.url === '/collect') { let b = ''; for await (const c of q) b += c; got.push(...JSON.parse(b).events); r.writeHead(204).end(); return; }
    if (q.url === '/vsl/1') { r.setHeader('content-type', 'text/html'); r.end('<script>let s=0;setInterval(()=>parent.postMessage({type:"vsl:time",seconds:s+=5,percent:s*2,ended:s>=50},"*"),150)</script>'); return; }
    if (q.url === '/q/video') { const f = fromTemplate('blank', translator('pt')), v = newBlock('video', translator('pt')); v.props.src = base + '/vsl/1'; f.steps[0].blocks.unshift(v); Object.assign(f.steps[0].blocks.at(-1), { delay: 20, delayFrom: 'video' }); r.setHeader('content-type', 'text/html'); r.end(buildPage(f, { runtimeUrl: '/quiz.js', collectUrl: '/collect', ownHosts: [new URL(base).host] })); return; }
    if (q.url.startsWith('/q/')) { r.setHeader('content-type', 'text/html'); r.end(buildPage(quiz, { runtimeUrl: '/quiz.js', collectUrl: '/collect' })); return; }
    try { r.setHeader('content-type', q.url.endsWith('.js') ? 'text/javascript' : 'text/html'); r.end(await readFile('demo/' + (q.url === '/' ? 'index.html' : q.url.slice(1)))); } catch { r.writeHead(404).end(); }
  }).listen(0); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
});
after(async () => { await browser.close(); server.close(); });
const open = async (w = 1360, height = 860, path = '/') => { const c = await browser.newContext({ viewport: { width: w, height } }); page = await c.newPage(); page.on('pageerror', (e) => errors.push(e.message)); await page.route(/facebook\.net/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.__fb=1' })); await page.route(/wa\.me/, (r) => r.fulfill({ body: 'whatsapp' })); await page.goto(base + path); return page; };
const shot = async (n) => { if (shots) { await page.waitForTimeout(350); await page.screenshot({ path: `${shots}/${n}.png` }); } };
const drag = async (from, to) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x + 12, from.y + 8, { steps: 3 }); await page.mouse.move(to.x, to.y, { steps: 10 }); await page.mouse.up(); };
const mid = async (l) => { await l.evaluate((e) => { if (e.closest('.dock.pl,.side')) e.scrollIntoView({ block: 'center' }); }); const b = await l.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const funnel = () => page.evaluate(() => window.__builder.getFunnel());

test('flow: connect to empty space, to a step, drop a component, undo', async () => {
  await open(); await shot('flow');
  await page.getByRole('button', { name: 'Ver tudo' }).click(); let f = await funnel(); const n = f.steps.length;
  const flow = await page.locator('.flow').boundingBox();
  await drag(await mid(page.locator('.node').nth(3).locator('.pt').first()), { x: flow.x + 420, y: flow.y + flow.height - 70 });
  f = await funnel(); assert.equal(f.steps.length, n + 1); assert.equal(f.steps[3].blocks[0].props.options[0].target.id, f.steps.at(-1).id);
  await drag(await mid(page.locator('[data-type=text]')), await mid(page.locator('.node').last()));
  f = await funnel(); assert.equal(f.steps.at(-1).blocks[0].type, 'text');
  await drag(await mid(page.locator('.node').nth(3).locator('.pt').nth(1)), await mid(page.locator('.node').nth(6)));
  f = await funnel(); assert.equal(f.steps[3].blocks[0].props.options[1].target.id, f.steps[6].id);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Desfazer' }).click();
  assert.equal((await funnel()).steps.length, n);
});

test('phone editor: drag in, reorder, edit text without losing the cursor, delete', async () => {
  await open(); await page.getByRole('tab', { name: 'Construtor' }).click(); await shot('build');
  await drag(await mid(page.locator('[data-type=image]')), await mid(page.locator('.ed').first()));
  let f = await funnel(); assert.ok(f.steps[0].blocks.slice(0, 2).some((b) => b.type === 'image'));
  await page.locator('.ed').filter({ hasText: 'travar' }).click(); const area = page.locator('.side.r textarea').first(); await area.fill(''); await area.pressSequentially('Novo **título**');
  assert.equal(await page.locator('.ed.on strong').textContent(), 'título'); assert.equal((await funnel()).steps[0].blocks.find((b) => b.type === 'heading').props.text, 'Novo **título**');
  await drag(await mid(page.locator('.tools .gr')), await mid(page.locator('.ed').last())); f = await funnel(); assert.ok(f.steps[0].blocks.findIndex((b) => b.type === 'heading') >= 2);
  await page.locator('.ed.on').press('Delete'); assert.ok(!(await funnel()).steps[0].blocks.some((b) => b.type === 'heading'));
  await page.locator('.steps .s').nth(1).click(); await page.locator('.ed').first().click(); await shot('build-choice');
});

test('the other views open with real numbers, in both languages', async () => {
  await open();
  await page.getByRole('tab', { name: 'Resultados' }).click(); assert.match(await page.locator('.kp').textContent(), /240/); await page.locator('.fn summary').nth(1).click(); await shot('results');
  await page.getByRole('tab', { name: 'Contactos' }).click(); await page.locator('tbody tr').first().click(); await shot('leads');
  await page.getByRole('tab', { name: 'Design' }).click(); await shot('design'); await page.getByRole('tab', { name: 'Definições' }).click(); await shot('settings');
  await page.selectOption('#lang', 'en'); await page.getByRole('tab', { name: 'Builder' }).click(); assert.ok(await page.getByText('Components').first().isVisible());
  await page.getByRole('button', { name: 'Publish' }).click(); assert.ok(await page.getByText('Fix this first').isVisible()); await shot('publish');
});

test('no sideways overflow and usable on a phone', async () => {
  await open(390, 800);
  for (const v of ['Fluxo', 'Construtor', 'Design', 'Contactos', 'Resultados', 'Definições']) { await page.getByRole('tab', { name: v }).click(); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v); await shot('m-' + v); }
  await page.getByRole('tab', { name: 'Construtor' }).click(); await page.getByRole('button', { name: 'Componentes' }).click(); await page.locator('[data-type=faq]').click(); assert.ok((await funnel()).steps[0].blocks.some((b) => b.type === 'faq'));
});

test('test window plays the quiz and feeds the results', async () => {
  await open(); await page.getByRole('button', { name: 'Testar' }).click(); const s = page.locator('.scr');
  await s.getByRole('button', { name: 'Começar o diagnóstico' }).click(); await shot('play-cards'); await s.getByRole('radio', { name: 'Ainda nada' }).click(); await s.getByText('Boa altura').waitFor(); await s.getByRole('button', { name: 'Continuar' }).click();
  await s.getByRole('radio', { name: /Perguntam/ }).click(); await s.getByRole('button', { name: 'Continuar' }).click({ force: true }); assert.ok(await s.getByText('Escolhe uma resposta').isVisible());
  await s.getByRole('checkbox', { name: /Anúncios/ }).click(); await s.getByRole('button', { name: 'Continuar' }).click(); await shot('play-loading');
  await s.locator('[name=name]').fill('<b>Rita</b>', { timeout: 9000 }); await s.locator('[name=phone]').fill('+244 923 111 222'); await s.locator('[type=checkbox]').check(); await s.getByRole('button', { name: 'Ver o meu resultado' }).click();
  await s.getByText('Conversas que não fecham').first().waitFor(); assert.ok(await s.getByText('<b>Rita</b>').first().isVisible()); await shot('play-result');
  await s.getByRole('button', { name: 'Quero o meu plano' }).click(); assert.match(await s.locator('.qz-toast').textContent(), /número não está correto/);
  await page.keyboard.press('Escape'); await page.getByRole('tab', { name: 'Contactos' }).click(); await page.getByText('<b>Rita</b>').first().waitFor();
});

test('published page: consent before pixels, events reach the server, WhatsApp opens', async () => {
  await open(390, 800, '/q/x?utm_source=fb&secret=1'); assert.equal(await page.evaluate(() => window.__fb), undefined); await shot('live');
  await page.getByRole('button', { name: 'Aceitar' }).click(); await page.waitForFunction(() => window.__fb === 1);
  await page.getByRole('button', { name: 'Começar o diagnóstico' }).click(); await page.getByRole('radio', { name: 'Produtos' }).click(); await page.getByRole('radio', { name: /Compram uma/ }).click();
  await page.getByRole('checkbox', { name: /Listas/ }).click(); await page.getByRole('button', { name: 'Continuar' }).click(); await page.locator('[name=name]').fill('Ana', { timeout: 9000 }); await page.locator('[name=phone]').fill('+244923000000'); await page.locator('[type=checkbox]').check(); await page.getByRole('button', { name: 'Ver o meu resultado' }).click();
  const calls = await page.evaluate(() => JSON.stringify(window.fbq.queue.map((a) => [...a]))); assert.match(calls, /"Lead"/); assert.ok(!/Ana|24492|repeat/.test(calls));
  await page.getByRole('button', { name: 'Quero o meu plano' }).click(); await page.waitForURL(/wa\.me\/244923000000/); await new Promise((r) => setTimeout(r, 500));
  const types = got.map((e) => e.type); for (const k of ['view', 'start', 'step', 'answer', 'lead', 'complete', 'click']) assert.ok(types.includes(k), k);
  assert.deepEqual(got.find((e) => e.type === 'view').data.params, { utm_source: 'fb' });
});

test('every component draws in the editor and in the quiz', async () => {
  const { CATALOG } = await import('../shared/schema.js'); const f = fromTemplate('blank', translator('pt')); f.steps[0].blocks = Object.keys(CATALOG).map((k) => newBlock(k, translator('pt')));
  await open(1360, shots ? 6200 : 860); await page.evaluate((x) => localStorage.setItem('qf-demo', JSON.stringify(x)), f); await page.reload(); await page.getByRole('tab', { name: 'Construtor' }).click(); assert.equal(await page.locator('.ed').count(), Object.keys(CATALOG).length);
  for (const el of await page.locator('.ed').all()) { await el.click({ position: { x: 5, y: 5 } }); assert.ok(await page.locator('.side.r h2').isVisible()); }
  if (shots) await page.locator('.phone').screenshot({ path: shots + '/all.png' });
  await page.getByRole('button', { name: 'Testar' }).click(); assert.ok(await page.locator('.scr .qz-b').count() > 20);
});
test('the app\'s own VSL player reveals the button at the chosen second', async () => {
  got = []; await open(390, 800, '/q/video'); const b = page.getByRole('button', { name: 'Continuar' }); assert.ok(!(await b.isVisible())); await b.waitFor({ timeout: 5000 });
  await page.waitForTimeout(1800); await page.evaluate(() => dispatchEvent(new Event('pagehide'))); await page.waitForTimeout(200); assert.ok(got.some((e) => e.type === 'video' && e.data.percent === 100));
});
test('no script errors anywhere', () => assert.deepEqual(errors, []));
