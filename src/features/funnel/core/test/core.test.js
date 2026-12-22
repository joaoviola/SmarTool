import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../index.js';
import { GLYPHS } from '../glyphs.js';

const N = (id, type, data = {}) => ({ id, type, label: id, x: 0, y: 0, data });
const E = (from, to, rate, kind = 'flow') => ({ id: `${from}-${to}`, from, to, rate, kind });
const doc = (nodes, edges) => ({ ...F.createFunnel(), nodes, edges });
const simple = () => doc(
  [N('t', 'traffic.facebookAds', { visitors: 5000, cost: 1000 }), N('s', 'page.sales'), N('c', 'page.checkout'), N('b', 'action.purchase', { price: 20 })],
  [E('t', 's', 100), E('s', 'c', 30), E('c', 'b', 10)]);

test('every element has both languages, a unique id, a drawable icon and a distinct look', () => {
  const seen = new Map();
  for (const e of F.ELEMENTS) {
    for (const l of ['pt', 'en']) assert.ok(e.name[l] && e.hint[l], e.id);
    if (e.glyph) assert.ok(GLYPHS[e.glyph], `missing glyph ${e.glyph}`);
    const m = F.nodeMarkup(e.id);
    assert.doesNotMatch(m, /undefined|NaN/, e.id);
    assert.ok(!seen.has(m), `${e.id} looks identical to ${seen.get(m)}`);
    seen.set(m, e.id);
  }
});
test('search ignores accents and works in both languages', () => {
  assert.ok(F.searchElements('transferencia').some((e) => e.id === 'payment.transfer'));
  assert.ok(F.searchElements('bank transfer').some((e) => e.id === 'payment.transfer'));
  assert.ok(F.searchElements('', 'page').every((e) => e.category === 'page'));
});
test('linear forecast', () => {
  const { summary: s, warnings } = F.forecast(simple());
  assert.equal(Math.round(s.sales), 150);
  assert.equal(Math.round(s.profit), 2000);
  assert.equal(Math.round(s.roas * 100), 300);
  assert.deepEqual(warnings, []);
});
test('loops converge to the exact answer and impossible loops warn', () => {
  const loop = (r) => doc([N('a', 'traffic.google', { visitors: 100 }), N('b', 'page.sales')], [E('a', 'b', 100), E('b', 'a', r, 'followup')]);
  assert.ok(Math.abs(F.forecast(loop(50)).nodes.b.people - 200) < 1e-4);
  assert.equal(F.forecast(loop(100)).warnings[0].code, 'loop-does-not-settle');
});
test('empty funnel and zero spend give null ratios, never NaN or Infinity', () => {
  const s = F.forecast(F.createFunnel()).summary;
  assert.equal(s.roas, null); assert.equal(s.costPerSale, null); assert.equal(s.profit, 0);
});
test('main branches over 100% warn; parallel follow-ups do not', () => {
  const d = doc([N('a', 'traffic.google', { visitors: 10 }), N('b', 'page.sales'), N('c', 'page.blog')], [E('a', 'b', 70), E('a', 'c', 40)]);
  assert.equal(F.forecast(d).warnings[0].code, 'rates-over-100');
  d.edges[1].kind = 'followup';
  assert.deepEqual(F.forecast(d).warnings, []);
});
test('visual-only links move nobody', () => {
  const d = simple(); d.nodes.push(N('p', 'payment.card')); d.edges.push(E('b', 'p', null, 'link'));
  assert.equal(F.forecast(d).nodes.p.people, 0);
});
test('goal seek', () => {
  assert.equal(F.trafficForGoal(simple(), 'sales', 300).visitors, 10000);
  assert.equal(F.trafficForGoal(simple(), 'profit', 4000).visitors, 10000);
  assert.equal(F.trafficForGoal(F.createFunnel(), 'sales', 5), null);
});
test('levers are ranked and respect the 100% ceiling', () => {
  const r = F.findLevers(simple());
  assert.ok(r.length === 2 && r.every((x) => Math.abs(x.gain - 300) < 1e-6));
});
test('actuals vs plan', () => {
  const d = simple(); d.nodes[3].data.actual = 90; d.nodes[1].data.actual = 5100;
  const r = F.compareActuals(d);
  assert.equal(r.b.status, 'below'); assert.equal(r.s.status, 'on-track'); assert.equal(r.c, undefined);
});
test('templates are valid, warning-free, independent and render in both languages', () => {
  assert.equal(F.TEMPLATES.length, 4);
  for (const t of F.TEMPLATES) for (const locale of ['pt', 'en']) {
    const a = F.instantiateTemplate(t.id, { locale }), b = F.instantiateTemplate(t.id, { locale });
    assert.deepEqual(F.validateFunnel(a), []);
    const f = F.forecast(a);
    assert.deepEqual(f.warnings, [], t.id);
    assert.ok(f.summary[t.metric] > 0, t.id);
    assert.ok(!a.nodes.some((x) => b.nodes.some((y) => y.id === x.id)));
    a.nodes[0].data.visitors = 1; assert.notEqual(b.nodes[0].data.visitors, 1);
    assert.doesNotMatch(F.renderFunnelSvg(b), /undefined|NaN/);
  }
});
test('validation catches broken imports; deleting a node removes its edges', () => {
  const d = simple(); d.edges.push(E('b', 'ghost', 10)); d.nodes.push(N('z', 'page.nope'));
  const e = F.validateFunnel(d);
  assert.ok(e.includes('dangling-edge:b-ghost') && e.includes('unknown-type:page.nope'));
  assert.deepEqual(F.validateFunnel(null), ['not-an-object']);
  assert.equal(F.removeNodes(simple(), ['s']).edges.length, 1);
});
test('user text and image links cannot inject markup', () => {
  const d = simple(); d.nodes[0].label = '<script>alert(1)</script>';
  assert.doesNotMatch(F.renderFunnelSvg(d), /<script/);
  assert.doesNotMatch(F.nodeMarkup('misc.custom', { imageHref: 'javascript:alert(1)' }), /javascript/);
});
