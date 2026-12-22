// Funnel document: versioned, plain JSON, independent of any canvas library.
//   { schemaVersion, id, name, currency, locale, nodes[], edges[], stages[], notes[] }
// node:  { id, type, label, x, y,                 x,y = CENTRE of the icon
//          data: { visitors, cost, costPerVisitor, price, url, note, color, image, actual, targetFunnelId } }
// edge:  { id, from, to, kind, rate, label }      rate 0..100, or null for a visual-only link
// stage: { id, label, x, w }                      note: { id, text, x, y, w }
import { getElement } from './catalog.js';

export const SCHEMA_VERSION = 1;
export const EDGE_KINDS = ['flow', 'followup', 'no', 'link'];

let n = 0;
export const newId = (p = 'n') => `${p}_${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const createFunnel = ({ name = 'Novo funil', currency = 'AOA', locale = 'pt' } = {}) =>
  ({ schemaVersion: SCHEMA_VERSION, id: newId('funnel'), name, currency, locale, nodes: [], edges: [], stages: [], notes: [] });

/** Errors make a document unusable; run this before replacing what is on screen with an import. */
export function validateFunnel(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') return ['not-an-object'];
  if (doc.schemaVersion > SCHEMA_VERSION) errors.push('newer-schema-version');
  if (!Array.isArray(doc.nodes) || !Array.isArray(doc.edges)) return [...errors, 'missing-nodes-or-edges'];
  const ids = new Set();
  for (const x of doc.nodes) {
    if (!x || typeof x.id !== 'string') { errors.push('node-without-id'); continue; }
    if (ids.has(x.id)) errors.push('duplicate-node:' + x.id);
    ids.add(x.id);
    if (!getElement(x.type)) errors.push('unknown-type:' + x.type);
    if (!Number.isFinite(x.x) || !Number.isFinite(x.y)) errors.push('bad-position:' + x.id);
  }
  const edgeIds = new Set();
  for (const e of doc.edges) {
    if (!e || typeof e.id !== 'string') { errors.push('edge-without-id'); continue; }
    if (edgeIds.has(e.id)) errors.push('duplicate-edge:' + e.id);
    edgeIds.add(e.id);
    if (!ids.has(e.from) || !ids.has(e.to)) errors.push('dangling-edge:' + e.id);
    if (!EDGE_KINDS.includes(e.kind)) errors.push('bad-edge-kind:' + e.id);
    if (e.rate != null && !(e.rate >= 0 && e.rate <= 100)) errors.push('bad-rate:' + e.id);
  }
  return errors;
}

/** Remove a node together with its edges, so no dangling edge is ever stored. */
export const removeNodes = (doc, ids) => {
  const gone = new Set(ids);
  return { ...doc, nodes: doc.nodes.filter((x) => !gone.has(x.id)), edges: doc.edges.filter((e) => !gone.has(e.from) && !gone.has(e.to)) };
};
