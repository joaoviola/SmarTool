// Receives events from published quizzes and forwards contacts. Framework free: wire handle() to a route.
import { createHmac, randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { EVENT_TYPES, answersText } from '../shared/analytics.js';
import { computeVars, stepById } from '../shared/engine.js';

const MAX_BODY = 64_000, short = (v, n) => String(v ?? '').slice(0, n);

// Keeps only what the published quiz can really produce. Anything else is dropped.
export function cleanEvent(funnel, e, now = Date.now()) {
  if (!e || !EVENT_TYPES.includes(e.type) || ![e.id, e.sid, e.vid].every((x) => /^[\w-]{6,64}$/.test(x || ''))) return null;
  const blocks = funnel.steps.flatMap((s) => s.blocks), block = blocks.find((b) => b.id === e.blockId), d = e.data || {}, data = {};
  if (e.type === 'answer') {
    if (!block) return null;
    if (block.props.options) { const ids = [].concat(d.value ?? []).filter((id) => block.props.options.some((o) => o.id === id)); data.value = block.props.multiple ? ids : ids[0]; if (data.value === undefined) return null; }
    else { data.value = Number(d.value); if (!Number.isFinite(data.value)) return null; }
  }
  if (e.type === 'step') { if (!stepById(funnel, e.stepId)) return null; data.history = (Array.isArray(d.history) ? d.history : []).filter((id) => stepById(funnel, id)).slice(0, 200); }
  if (e.type === 'lead') {
    const allowed = new Set(blocks.filter((b) => b.type === 'form').flatMap((b) => b.props.fields.map((f) => f.name)));
    data.fields = Object.fromEntries(Object.entries(d.fields || {}).filter(([k]) => allowed.has(k)).map(([k, v]) => [k, short(v, 1000)]));
    if (d.fields?.consent) data.fields.consent = true;
    if (!Object.keys(data.fields).length) return null;
  }
  if (e.type === 'view') { data.params = Object.fromEntries(Object.entries(d.params || {}).filter(([k]) => /^(utm_\w+|src|sck|fbclid|gclid|ttclid)$/.test(k)).map(([k, v]) => [k, short(v, 300)])); data.device = ['mobile', 'tablet', 'desktop'].includes(d.device) ? d.device : ''; }
  if (e.type === 'video') data.percent = Math.max(0, Math.min(100, Number(d.percent) || 0));
  const at = Number(e.at);
  return { id: e.id, sid: e.sid, vid: e.vid, type: e.type, at: Math.abs(now - at) < 86_400_000 ? Math.min(at, now) : now, stepId: stepById(funnel, e.stepId) ? e.stepId : undefined, blockId: block?.id, data };
}

/**
 * store: { getPublished(slug) => funnel | null, addEvents(funnelId, events) => ids that were new, sessionEvents(funnelId, sid) => events }
 * allow(ip, slug) => boolean   rate limit from the host
 * defer(promise)               e.g. waitUntil on serverless hosts. Use a queue if the host has one.
 */
export function createCollector({ store, secret, allow = () => true, defer = (p) => p, send = fetch, resolve = lookup, log = () => {} }) {
  async function handle({ slug, body, ip }) {
    if (typeof body !== 'string' || body.length > MAX_BODY) return { status: 413 };
    if (!(await allow(ip, slug))) return { status: 429 };
    const funnel = await store.getPublished(slug);
    if (!funnel) return { status: 404 };
    let list; try { list = JSON.parse(body).events; } catch { return { status: 400 }; }
    if (!Array.isArray(list) || list.length > 50) return { status: 400 };
    const events = list.map((e) => cleanEvent(funnel, e)).filter(Boolean);
    const fresh = new Set(await store.addEvents(funnel.id, events));
    for (const e of events.filter((x) => fresh.has(x.id))) {
      const hooks = (funnel.settings.webhooks || []).filter((h) => h.when === e.type);
      if (hooks.length) defer(forward(funnel, e, hooks).catch((err) => log('webhook', err)));
    }
    return { status: 204 };
  }

  async function forward(funnel, event, hooks) {
    const events = await store.sessionEvents(funnel.id, event.sid), payload = webhookPayload(funnel, event, events), text = JSON.stringify(payload);
    for (const hook of hooks) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await assertPublic(hook.url, resolve);
          const r = await send(hook.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), body: text, headers: { 'content-type': 'application/json', 'x-quiz-event': payload.id, 'x-quiz-signature': 'sha256=' + createHmac('sha256', secret).update(text).digest('hex') } });
          if (r.status < 500) break;
        } catch (err) { if (err.message === 'blocked-address') { log('webhook', err); break; } }
        await new Promise((r) => setTimeout(r, 400 * 4 ** attempt));
      }
    }
  }
  return { handle, forward };
}

// The score is worked out again here, so a visitor cannot invent one.
export function webhookPayload(funnel, event, events) {
  const s = { answers: {}, fields: {}, params: {}, history: [] };
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.type === 'answer') s.answers[e.blockId] = e.data.value;
    if (e.type === 'lead') Object.assign(s.fields, e.data.fields);
    if (e.type === 'view') s.params = e.data.params;
    if (e.type === 'step') s.history = e.data.history;
  }
  const v = computeVars(funnel, s);
  return { id: event.id || randomUUID(), event: event.type, at: new Date(event.at).toISOString(), quiz: { id: funnel.id, name: funnel.name, slug: funnel.slug }, visit: event.sid, contact: s.fields, score: v.score, scorePercent: v.scorePercent, profile: v.profile, answers: answersText(funnel, s.answers), campaign: s.params };
}

// Webhook addresses are typed by users: never let them reach the internal network.
export async function assertPublic(address, resolve = lookup) {
  const u = new URL(address), bad = () => { throw new Error('blocked-address'); };
  if (u.protocol !== 'https:' || u.username || (u.port && u.port !== '443')) bad();
  const host = u.hostname.replace(/^\[|\]$/g, ''), found = isIP(host) ? [{ address: host }] : await resolve(host, { all: true });
  if (!found.length || found.some((x) => isPrivate(x.address))) bad();
}
export function isPrivate(ip) {
  const v4 = ip.match(/^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.(\d+)$/i);
  if (v4) { const [a, b] = v4.slice(1).map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 100 && b >= 64 && b < 128) || (a === 198 && (b === 18 || b === 19)); }
  return !/^[23]/.test(ip); // only global IPv6
}

// For tests and local trials. Use the database in production.
export function memoryStore(funnels = []) {
  const events = new Map();
  return {
    getPublished: async (slug) => funnels.find((f) => f.slug === slug) || null,
    async addEvents(id, list) { const m = events.get(id) || events.set(id, new Map()).get(id), out = []; for (const e of list) if (!m.has(e.id)) { m.set(e.id, e); out.push(e.id); } return out; },
    sessionEvents: async (id, sid) => [...(events.get(id)?.values() || [])].filter((e) => e.sid === sid),
    all: (id) => [...(events.get(id)?.values() || [])],
  };
}
