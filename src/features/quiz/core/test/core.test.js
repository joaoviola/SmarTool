import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, computeVars, resolveNext, goTo, goBack, calculate, testRule, interpolate, problems, buildUrl } from '../shared/engine.js';
import { newFunnel, newStep, newBlock, preflight, CATALOG } from '../shared/schema.js';
import { edges, progress, removeStep, duplicateStep, reachable, autoLayout, setTarget, ports } from '../shared/flow.js';
import { summarize, leadsFrom, toCsv, sessionsFrom } from '../shared/analytics.js';
import { translator, pickLanguage, DICTIONARIES } from '../shared/i18n.js';
import { fromTemplate, TEMPLATES, sampleEvents } from '../shared/templates.js';
import { parseVideo } from '../shared/video.js';
import { buildPage, publicFunnel } from '../shared/publish.js';
import { createCollector, memoryStore, cleanEvent, assertPublic, isPrivate } from '../server/collect.js';

const t = translator('pt');
const answer = (f, s, stepIndex, optionIndex) => { const b = f.steps[stepIndex].blocks.find((x) => x.type === 'choice'); const id = b.props.options[optionIndex].id; return { s: { ...s, answers: { ...s.answers, [b.id]: b.props.multiple ? [id] : id } }, at: { blockId: b.id, optionId: id } }; };

test('formulas: order, functions and no code execution', () => {
  assert.equal(calculate('2 + 3 * 4'), 14);
  assert.equal(calculate('round(weight / (height ^ 2), 1)', { weight: '70', height: '1,75' }), 22.9);
  assert.equal(calculate('if(score >= 20, 100, 0)', { score: 20 }), 100);
  assert.equal(calculate('-(2 - 5)'), 3);
  assert.equal(calculate('10 / 0'), 0);
  for (const bad of ['process.exit()', 'constructor(1)', '2 +', 'a b', 'alert`1`', '__proto__()']) assert.throws(() => calculate(bad));
});

test('rules compare numbers as numbers and texts without case', () => {
  assert.ok(testRule({ match: 'all', when: [{ var: 'score', op: 'gt', value: '9' }] }, { score: 10 }));
  assert.ok(testRule({ match: 'any', when: [{ var: 'a', op: 'eq', value: 'x' }, { var: 'b', op: 'contains', value: 'LUA' }] }, { b: 'Luanda' }));
  assert.ok(!testRule({ match: 'all', when: [{ var: 'score', op: 'gte', value: '' }] }, { score: 5 }));
  assert.ok(testRule(null, {}));
});

test('fallback words and unknown variables', () => {
  assert.equal(interpolate('Hi {{name|friend}}{{nothing}}!', { name: '' }), 'Hi friend!');
  assert.equal(interpolate('{{constructor}}', {}), '');
});

test('every template is complete, reachable and has no dead end', () => {
  for (const lang of ['pt', 'en']) for (const id of TEMPLATES) {
    const f = fromTemplate(id, translator(lang)); assert.equal(reachable(f).size, f.steps.length, id);
    const errors = preflight(f).filter((x) => x.level === 'error' && x.code !== 'bad-link'); assert.deepEqual(errors, [], id); // numbers and links are for the user to fill in
  }
});

test('answers branch, and an abandoned branch leaves no points', () => {
  const f = fromTemplate('diagnosis', t); let s = goTo(newState(f), f.steps[1].id);
  let r = answer(f, s, 1, 3); assert.equal(resolveNext(f, r.s, r.at).id, f.steps[2].id);
  r = answer(f, s, 1, 0); assert.equal(resolveNext(f, r.s, r.at).id, f.steps[3].id);
  s = goTo(r.s, f.steps[3].id); r = answer(f, s, 3, 1); s = r.s;
  assert.equal(computeVars(f, s).score, 20); assert.equal(computeVars(f, s).profile, f.profiles[1].name);
  assert.equal(computeVars(f, goBack(s)).score, 0);
});

test('order of destinations: button, answer, rule, default, next in list', () => {
  const f = newFunnel(t, 'x'), step = (id) => ({ type: 'step', id });
  f.steps.push(...['a', 'b', 'c', 'd'].map((n) => Object.assign(newStep(t, n, [newBlock('button', t)]), { id: n })));
  const first = f.steps[0], q = newBlock('choice', t), button = first.blocks[1]; first.blocks.unshift(q);
  const s = { ...newState(f), answers: { [q.id]: q.props.options[0].id } }, go = () => resolveNext(f, s, { blockId: button.id }).id;
  assert.equal(go(), 'a');
  first.next = step('b'); assert.equal(go(), 'b');
  first.routes = [{ id: 'r', rule: { when: [{ var: 'score', op: 'eq', value: '0' }] }, target: step('c') }]; assert.equal(go(), 'c');
  q.props.options[0].target = step('d'); assert.equal(go(), 'd');
  button.props.target = step('a'); assert.equal(go(), 'a');
  removeStep(f, 'a'); assert.equal(button.props.target, null); assert.equal(go(), 'd');
});

test('progress grows on every path, ends at 1 and survives loops', () => {
  const f = fromTemplate('diagnosis', t);
  for (const path of [[0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 3, 4, 5, 6, 7]]) { let s = newState(f), last = 0; for (const i of path) { s = goTo(s, f.steps[i].id); const p = progress(f, s); assert.ok(p > last && p <= 1); last = p; } assert.equal(last, 1); }
  setTarget(f, f.steps[6].id, 'next', { type: 'step', id: f.steps[1].id }); assert.ok(progress(f, newState(f)) < 1); autoLayout(f);
  assert.ok(f.steps.every((x) => Number.isFinite(x.x) && Number.isFinite(x.y)));
});

test('map: ports, copy with new ids, last step stays', () => {
  const f = fromTemplate('recommend', t), copy = duplicateStep(f, f.steps[0].id), ids = f.steps.flatMap((s) => [s.id, ...s.blocks.map((b) => b.id), ...s.blocks.flatMap((b) => (b.type === 'choice' ? b.props.options.map((o) => o.id) : []))]);
  assert.equal(new Set(ids).size, ids.length); assert.equal(ports(copy).length, 3); assert.ok(edges(f).length > 4);
  const one = newFunnel(t, 'x'); assert.equal(removeStep(one, one.steps[0].id), false);
});

test('required answers and form checks', () => {
  const f = fromTemplate('diagnosis', t); let s = goTo(newState(f), f.steps[6].id);
  assert.deepEqual(problems(f, s).map((p) => p.code), ['required', 'required', 'consent']);
  s = { ...s, fields: { name: 'Ana', phone: '12', consent: true } }; assert.deepEqual(problems(f, s).map((p) => p.code), ['phone']);
  s.fields.phone = '+244 923 000 000'; assert.deepEqual(problems(f, s), []);
});

test('links: dangerous ones refused, campaign kept, contact only where asked', () => {
  assert.equal(buildUrl({ type: 'url', url: 'javascript:alert(1)' }, {}), null);
  assert.equal(buildUrl({ type: 'url', url: 'data:text/html,x' }, {}), null);
  assert.equal(buildUrl({ type: 'url', url: 'pay.example.com/x?a=1', sidParam: 'sck' }, { email: 'a@b.co' }, { sid: 's1', pass: { utm_source: 'fb' } }), 'https://pay.example.com/x?a=1&utm_source=fb&sck=s1');
  assert.equal(buildUrl({ type: 'whatsapp', phone: '+244 923 000 000', message: 'Olá {{name}} & cia' }, { name: 'Zé' }), 'https://wa.me/244923000000?text=Ol%C3%A1%20Z%C3%A9%20%26%20cia');
});

test('videos: known players, own VSL player, nothing else', () => {
  assert.match(parseVideo('https://youtu.be/dQw4w9WgXcQ').src, /nocookie/);
  assert.equal(parseVideo('https://app.example.com/v/12', { ownHosts: ['app.example.com'] }).provider, 'own');
  assert.equal(parseVideo('https://evil.example.com/v/12'), null); assert.equal(parseVideo('javascript:1'), null);
});

test('languages have the same keys and every component is translated', () => {
  const keys = Object.keys(DICTIONARIES.pt).sort(); for (const d of Object.values(DICTIONARIES)) assert.deepEqual(Object.keys(d).sort(), keys);
  const need = (k) => assert.ok(k in DICTIONARIES.pt, k);
  for (const [type, d] of Object.entries(CATALOG)) { need('b.' + type); const visit = (f) => { need('f.' + f.key); if (f.kind === 'select' && f.key !== 'event') f.values.filter((v) => !/\d\/\d/.test(v)).forEach((v) => need('o.' + v)); f.item?.forEach(visit); }; d.fields.forEach(visit); }
  assert.equal(pickLanguage('pt-AO'), 'pt'); assert.equal(pickLanguage('en_US'), 'en'); assert.equal(translator('es', { es: { 'a.undo': 'Deshacer' } })('a.undo'), 'Deshacer');
});

test('numbers: repeated events count once, one row per contact', () => {
  const f = fromTemplate('diagnosis', t), ev = sampleEvents(f, 200), r = summarize(f, [...ev, ...ev.slice(0, 300)]);
  assert.equal(r.visits, 200); assert.ok(r.started <= r.visits && r.leads <= r.started && r.completed <= r.leads);
  assert.ok(r.steps[0].share === 1 && r.steps.every((s) => s.dropped <= s.views));
  const lead = ev.find((e) => e.type === 'lead'), again = { ...lead, id: 'again1', sid: 'other-1', at: lead.at + 9 };
  assert.equal(leadsFrom(f, [...ev, again]).length, leadsFrom(f, ev).length);
  assert.equal(sessionsFrom(ev).length, 200);
});

test('CSV: visitors cannot plant spreadsheet formulas', () => {
  const csv = toCsv([{ at: 0, fields: { name: '=HYPERLINK("x")', phone: '+244 923' }, score: 1, profile: '', source: '', campaign: '', device: '', answers: [] }]);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/); assert.match(csv, /"\+244 923"/);
});

test('published page: no webhook address, no way out of the script tag', () => {
  const f = fromTemplate('diagnosis', t); f.settings.webhooks = [{ url: 'https://hook.example.com/secret', when: 'lead' }]; f.name = '</script><script>x'; f.settings.title = '';
  const html = buildPage(f, { runtimeUrl: '/quiz.js' }); assert.ok(!html.includes('hook.example.com')); assert.equal(html.match(/<script/g).length, 2); assert.equal(publicFunnel(f).settings.webhooks, undefined);
});

test('collector: cleans, deduplicates, signs the webhook and recomputes the score', async () => {
  const f = fromTemplate('diagnosis', t); f.slug = 'demo'; f.settings.webhooks = [{ url: 'https://hook.example.com/x', when: 'lead' }];
  const store = memoryStore([f]), sent = [], jobs = [], b = f.steps[3].blocks[0];
  const c = createCollector({ store, secret: 'k', defer: (p) => jobs.push(p), resolve: async () => [{ address: '93.184.216.34' }], send: async (u, q) => { sent.push(q); return { status: 200 }; } });
  const base = { sid: 'session1', vid: 'visitor1', at: Date.now() }, events = [
    { ...base, id: 'event-1', type: 'step', stepId: f.steps[3].id, data: { history: [f.steps[0].id, f.steps[3].id] } },
    { ...base, id: 'event-2', type: 'answer', blockId: b.id, data: { value: b.props.options[1].id } },
    { ...base, id: 'event-3', type: 'answer', blockId: b.id, data: { value: 'invented' } },
    { ...base, id: 'event-4', type: 'lead', data: { score: 9999, fields: { name: 'Ana', phone: '+244923000000', role: 'admin' } } }, { ...base, id: 'event-5', type: 'hack' }];
  const body = JSON.stringify({ events });
  assert.equal((await c.handle({ slug: 'demo', body })).status, 204); await c.handle({ slug: 'demo', body }); await Promise.all(jobs);
  assert.equal(store.all(f.id).length, 3); assert.equal(sent.length, 1);
  const p = JSON.parse(sent[0].body); assert.equal(p.score, 20); assert.deepEqual(p.contact, { name: 'Ana', phone: '+244923000000' }); assert.match(sent[0].headers['x-quiz-signature'], /^sha256=[0-9a-f]{64}$/);
  assert.equal((await c.handle({ slug: 'nope', body })).status, 404); assert.equal((await c.handle({ slug: 'demo', body: 'x'.repeat(70_000) })).status, 413); assert.equal((await c.handle({ slug: 'demo', body: '{' })).status, 400);
  assert.equal(cleanEvent(f, null), null);
});

test('webhooks cannot reach the internal network', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.1', '172.20.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '100.64.0.1']) assert.ok(isPrivate(ip), ip);
  assert.ok(!isPrivate('93.184.216.34') && !isPrivate('2606:4700::1'));
  for (const u of ['http://example.com', 'https://127.0.0.1/x', 'https://a:b@example.com', 'https://example.com:8080', 'https://[::1]/']) await assert.rejects(assertPublic(u, async () => [{ address: '93.184.216.34' }]), u);
  await assert.rejects(assertPublic('https://rebind.example.com', async () => [{ address: '10.0.0.1' }]));
});
