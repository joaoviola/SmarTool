// Forecast: people flow along edges by percentage. Pure; safe to run on every edit.
import { getElement } from './catalog.js';

const num = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
const ROUNDS = 500;
const ratio = (a, b) => (b > 0 ? a / b : null);

/**
 * Node `people` counts passages through a step, not unique people: someone who returns through
 * remarketing is counted again. Loops are followed until what is left is negligible.
 */
export function forecast(doc) {
  const people = Object.fromEntries(doc.nodes.map((x) => [x.id, num(x.data?.visitors)]));
  const out = {};
  for (const e of doc.edges) if (e.rate != null && e.from in people && e.to in people) (out[e.from] ||= []).push(e);

  let wave = { ...people }, round = 0, left = Infinity;
  const total = Object.values(people).reduce((a, b) => a + b, 0);
  for (; round < ROUNDS && left > total * 1e-9; round++) {
    const next = {};
    left = 0;
    for (const id in wave) for (const e of out[id] || []) {
      const moved = (wave[id] * num(e.rate)) / 100;
      if (!moved) continue;
      next[e.to] = (next[e.to] || 0) + moved;
      left += moved;
    }
    for (const id in next) people[id] += next[id];
    wave = next;
    if (!left) break;
  }
  const warnings = [];
  if (left > total * 1e-6) warnings.push({ code: 'loop-does-not-settle' });

  const nodes = {}, sum = { cost: 0, revenue: 0, leads: 0, sales: 0, extras: 0, engagements: 0, visitors: 0 };
  for (const x of doc.nodes) {
    const el = getElement(x.type), d = x.data || {}, p = people[x.id];
    const cost = num(d.cost) + num(d.costPerVisitor) * num(d.visitors);
    const revenue = el?.metric === 'sale' || el?.metric === 'extra' ? p * num(d.price) : 0;
    nodes[x.id] = { people: p, cost, revenue };
    sum.cost += cost; sum.revenue += revenue; sum.visitors += num(d.visitors);
    if (el?.metric === 'lead') sum.leads += p;
    if (el?.metric === 'sale') sum.sales += p;
    if (el?.metric === 'extra') sum.extras += p;
    if (el?.metric === 'engage') sum.engagements += p;
    if ((el?.metric === 'sale' || el?.metric === 'extra') && p > 0 && !num(d.price)) warnings.push({ code: 'sale-without-price', id: x.id });
    // People can only take one main path; follow-ups run in parallel, so they are not counted here.
    const main = (out[x.id] || []).filter((e) => e.kind === 'flow' || e.kind === 'no').reduce((a, e) => a + num(e.rate), 0);
    if (main > 100.0001) warnings.push({ code: 'rates-over-100', id: x.id, total: main });
    if (el?.source && num(d.visitors) && !(out[x.id] || []).length) warnings.push({ code: 'traffic-goes-nowhere', id: x.id });
  }
  const edges = Object.fromEntries(doc.edges.map((e) => [e.id, e.rate == null ? null : (people[e.from] * num(e.rate)) / 100]));
  const summary = {
    ...sum, profit: sum.revenue - sum.cost,
    roas: ratio(sum.revenue, sum.cost), costPerLead: ratio(sum.cost, sum.leads),
    costPerSale: ratio(sum.cost, sum.sales), averageOrder: ratio(sum.revenue, sum.sales),
  };
  return { nodes, edges, summary, warnings };
}

/** Which rate pays off most? Raises each one by 10% of itself and ranks the extra result. */
export function findLevers(doc, { metric = 'profit', lift = 0.1, top = 3 } = {}) {
  const base = forecast(doc).summary[metric];
  return doc.edges.filter((e) => e.rate > 0 && e.rate < 100 && e.kind !== 'no').map((e) => {
    const rate = Math.min(100, e.rate * (1 + lift));
    // Keep the branches of the same step realistic: whoever says yes no longer says no.
    const edges = doc.edges.map((o) => (o.id === e.id ? { ...o, rate }
      : o.kind === 'no' && o.from === e.from && o.rate != null ? { ...o, rate: Math.max(0, o.rate - (rate - e.rate)) } : o));
    return { edgeId: e.id, from: e.rate, to: rate, gain: forecast({ ...doc, edges }).summary[metric] - base };
  }).filter((r) => r.gain > 1e-9).sort((a, b) => b.gain - a.gain).slice(0, top);
}

/**
 * Goal seek: how much traffic is needed to reach `target` of sales, leads, revenue or profit?
 * Scales every source; cost per visitor scales too, a fixed cost only if it belongs to a source.
 */
export function trafficForGoal(doc, metric, target) {
  const { summary, nodes } = forecast(doc);
  const now = summary[metric];
  let k;
  if (metric === 'profit') {
    let scaling = 0, fixed = 0;
    for (const x of doc.nodes) num(x.data?.visitors) ? (scaling += nodes[x.id].cost) : (fixed += nodes[x.id].cost);
    const margin = summary.revenue - scaling;
    k = margin > 0 ? (target + fixed) / margin : null;
  } else k = now > 0 ? target / now : null;
  return k == null || k < 0 ? null : { multiplier: k, visitors: Math.ceil(summary.visitors * k - 1e-9) };
}

/** Planned vs actual, from numbers typed by the user in node.data.actual. */
export function compareActuals(doc, tolerance = 0.1) {
  const { nodes } = forecast(doc);
  return Object.fromEntries(doc.nodes.filter((x) => x.data?.actual != null && x.data.actual !== '').map((x) => {
    const plan = nodes[x.id].people, actual = Number(x.data.actual);
    const diff = plan > 0 ? (actual - plan) / plan : null;
    return [x.id, { plan, actual, diff, status: diff == null ? 'none' : diff < -tolerance ? 'below' : diff > tolerance ? 'above' : 'on-track' }];
  }));
}
