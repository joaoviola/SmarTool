// Pure quiz logic. No DOM and no network, so the browser, the server and the tests share it.

import { stripMarks } from "./format.js";
import { shopVars, cleanCart, splitList } from "./shop.js";

export const uid = (prefix = "") => prefix + Math.random().toString(36).slice(2, 10);
export const isChoice = (b) => b.type === "choice" || b.type === "videoChoice";
export const isNumber = (b) => b.type === "scale" || b.type === "slider";
export const isQuestion = (b) => isChoice(b) || isNumber(b);
export const stepById = (funnel, id) => funnel.steps.find((s) => s.id === id);
export const firstStep = (funnel) => stepById(funnel, funnel.startId) || funnel.steps[0];

export const newState = (funnel, params = {}) => ({
  stepId: firstStep(funnel)?.id,
  history: [firstStep(funnel)?.id],
  answers: {},
  fields: {},
  params,
});

// ---------------------------------------------------------------- formulas
// A tiny calculator (never eval): + - * / ^ ( ) comparisons, round, min, max, abs, if(cond, a, b).
export function calculate(formula, vars = {}) {
  const tokens = [];
  const re = /\s*(?:(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}_]*)|(<=|>=|==|!=|[-+*/^(),<>]))/uy;
  const text = String(formula ?? "")
    .replace(/\{\{\s*([^}|]+?)\s*(?:\|[^}]*)?\}\}/g, "$1")
    .trim();
  while (re.lastIndex < text.length) {
    const m = re.exec(text);
    if (!m) throw new Error("formula");
    tokens.push(m[1] !== undefined ? { n: Number(m[1]) } : m[2] ? { id: m[2] } : { op: m[3] });
  }
  let i = 0;
  const peek = (op) => tokens[i]?.op === op;
  const take = (op) => {
    if (!peek(op)) throw new Error("formula");
    i++;
  };
  const num = (v) => {
    const n = Number(String(v ?? 0).replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  };
  const fns = {
    round: (a, d = 0) => Math.round(a * 10 ** d) / 10 ** d,
    min: Math.min,
    max: Math.max,
    abs: Math.abs,
    if: (c, a, b) => (c ? a : b),
  };
  function atom() {
    if (peek("-")) {
      i++;
      return -atom();
    }
    if (peek("(")) {
      i++;
      const v = compare();
      take(")");
      return v;
    }
    const t = tokens[i++];
    if (!t || t.op) throw new Error("formula");
    if (t.n !== undefined) return t.n;
    if (peek("(")) {
      if (!Object.hasOwn(fns, t.id)) throw new Error("formula");
      i++;
      const args = [];
      if (!peek(")"))
        do {
          args.push(compare());
        } while (peek(",") && ++i);
      take(")");
      return fns[t.id](...args);
    }
    return num(Object.hasOwn(vars, t.id) ? vars[t.id] : 0);
  }
  function power() {
    const a = atom();
    if (peek("^")) {
      i++;
      return a ** power();
    }
    return a;
  }
  function product() {
    let a = power();
    while (peek("*") || peek("/")) {
      const op = tokens[i++].op,
        b = power();
      a = op === "*" ? a * b : b === 0 ? 0 : a / b;
    }
    return a;
  }
  function sum() {
    let a = product();
    while (peek("+") || peek("-")) {
      const op = tokens[i++].op,
        b = product();
      a = op === "+" ? a + b : a - b;
    }
    return a;
  }
  function compare() {
    const a = sum(),
      op = tokens[i]?.op;
    if (!["<", ">", "<=", ">=", "==", "!="].includes(op)) return a;
    i++;
    const b = sum();
    return Number(
      { "<": a < b, ">": a > b, "<=": a <= b, ">=": a >= b, "==": a === b, "!=": a !== b }[op],
    );
  }
  const value = compare();
  if (i !== tokens.length || !Number.isFinite(value)) throw new Error("formula");
  return value;
}

// ---------------------------------------------------------------- variables
// Only steps the visitor is really on the path of count. Going back and choosing
// another branch must not leave points from the abandoned one.
export function computeVars(funnel, state) {
  const vars = { ...state.params, ...state.fields };
  const tally = {};
  let score = 0,
    max = 0;
  for (const stepId of new Set(state.history)) {
    for (const b of stepById(funnel, stepId)?.blocks || []) {
      const answer = state.answers[b.id];
      const name = b.props.name;
      if (isChoice(b)) {
        const points = b.props.options.map((o) => Number(o.points) || 0);
        const chosen = b.props.options.filter((o) => [].concat(answer ?? []).includes(o.id));
        if (chosen.length)
          max += b.props.multiple
            ? points.reduce((a, p) => a + Math.max(0, p), 0)
            : Math.max(0, ...points);
        for (const o of chosen) {
          score += Number(o.points) || 0;
          if (o.profile) tally[o.profile] = (tally[o.profile] || 0) + (Number(o.points) || 1);
        }
        if (name && chosen.length)
          vars[name] = chosen.map((o) => o.value || stripMarks(o.label)).join(", ");
      } else if (isNumber(b) && answer !== undefined) {
        if (name) vars[name] = Number(answer);
        if (b.props.scored) {
          score += Number(answer);
          max += Number(b.props.max) || 0;
        }
      }
    }
  }
  Object.assign(vars, shopVars(funnel, state));
  vars.score = score;
  vars.scorePercent = max > 0 ? Math.max(0, Math.min(100, Math.round((score / max) * 100))) : 0;
  const profiles = funnel.profiles || [];
  const best = profiles.filter((p) => tally[p.id]).sort((a, b) => tally[b.id] - tally[a.id])[0]; // a tie goes to the first in the list
  vars.profile = best?.name || "";
  vars.profileId = best?.id || "";
  vars.profileText = best?.text || "";
  for (const f of funnel.formulas || []) {
    if (!f.name) continue;
    try {
      vars[f.name] = calculate(f.formula, vars);
    } catch {
      vars[f.name] = 0;
    }
  }
  return vars;
}

// {{name}} or {{name|fallback}}. Returns plain text: escape it when building HTML.
export const interpolate = (text, vars) =>
  String(text ?? "").replace(/\{\{\s*([^}|]+?)\s*(?:\|([^}]*))?\}\}/g, (_, key, fallback) => {
    const v = Object.hasOwn(vars, key) ? vars[key] : undefined;
    return v === undefined || v === null || v === "" ? (fallback ?? "") : String(v);
  });

// ---------------------------------------------------------------- rules
// { match: 'all' | 'any', when: [{ var, op, value }] }. No conditions means true.
export function testRule(rule, vars) {
  if (!rule?.when?.length) return true;
  const one = ({ var: key, op, value }) => {
    const a = Object.hasOwn(vars, key) ? vars[key] : "";
    const x = String(a ?? "")
        .trim()
        .toLowerCase(),
      y = String(value ?? "")
        .trim()
        .toLowerCase();
    const both = x !== "" && y !== "" && !isNaN(x) && !isNaN(y);
    switch (op) {
      case "eq":
        return both ? Number(x) === Number(y) : x === y;
      case "ne":
        return both ? Number(x) !== Number(y) : x !== y;
      case "gt":
        return both && Number(x) > Number(y);
      case "gte":
        return both && Number(x) >= Number(y);
      case "lt":
        return both && Number(x) < Number(y);
      case "lte":
        return both && Number(x) <= Number(y);
      case "contains":
        return y !== "" && x.includes(y);
      case "empty":
        return x === "";
      case "filled":
        return x !== "";
      default:
        return false;
    }
  };
  return rule.match === "any" ? rule.when.some(one) : rule.when.every(one);
}

export const visibleBlocks = (step, vars) => step.blocks.filter((b) => testRule(b.showIf, vars));

// ---------------------------------------------------------------- navigation
const usable = (funnel, t) =>
  !!t &&
  (t.type === "step"
    ? !!stepById(funnel, t.id)
    : t.type === "url"
      ? !!t.url
      : t.type === "whatsapp"
        ? !!t.phone
        : t.type === "end");

// Which way out? First match wins:
//   1. the button's own destination   2. the chosen answer's destination
//   3. the step's rules, in order     4. the step's default destination   5. the next step in the list
export function resolveNext(funnel, state, { blockId, optionId } = {}) {
  const step = stepById(funnel, state.stepId);
  if (!step) return { type: "end" };
  const vars = computeVars(funnel, state);
  const block = step.blocks.find((b) => b.id === blockId);
  const tries = [];
  if (block?.type === "button") tries.push(block.props.target);
  if (block && isChoice(block) && optionId)
    tries.push(block.props.options.find((o) => o.id === optionId)?.target);
  else
    for (const b of visibleBlocks(step, vars).filter((x) => isChoice(x) && !x.props.multiple)) {
      tries.push(
        b.props.options.find((o) => o.id === [].concat(state.answers[b.id] ?? [])[0])?.target,
      );
    }
  for (const r of step.routes || [])
    if (r.rule?.when?.length && testRule(r.rule, vars)) tries.push(r.target);
  tries.push(step.next);
  const found = tries.find((t) => usable(funnel, t));
  if (found) return found;
  const following = funnel.steps[funnel.steps.indexOf(step) + 1];
  return following && !step.last ? { type: "step", id: following.id } : { type: "end" };
}

export function goTo(state, stepId) {
  const seen = state.history.indexOf(stepId);
  const history = seen >= 0 ? state.history.slice(0, seen + 1) : [...state.history, stepId];
  return { ...state, stepId, history };
}
export const goBack = (state) =>
  state.history.length < 2
    ? state
    : { ...state, history: state.history.slice(0, -1), stepId: state.history.at(-2) };

// What still blocks the way forward: [{ blockId, field?, code }]
export function problems(funnel, state) {
  const step = stepById(funnel, state.stepId),
    out = [];
  for (const b of visibleBlocks(step, computeVars(funnel, state))) {
    const a = state.answers[b.id];
    if (isChoice(b)) {
      const n = [].concat(a ?? []).length;
      if (b.props.required !== false && n < (b.props.multiple ? Number(b.props.min) || 1 : 1))
        out.push({ blockId: b.id, code: "choose" });
    } else if (b.type === "catalog") {
      const cart = cleanCart(b, a);
      if (b.props.required !== false && !Object.keys(cart).length)
        out.push({ blockId: b.id, code: "product" });
      else
        for (const item of b.props.items)
          if (
            cart[item.id] &&
            ((splitList(item.values1).length && !cart[item.id].a) ||
              (splitList(item.values2).length && !cart[item.id].b))
          ) {
            out.push({ blockId: b.id, code: "variant" });
            break;
          }
    } else if (b.type === "delivery") {
      if (b.props.required !== false && !b.props.items.some((x) => x.id === a))
        out.push({ blockId: b.id, code: "choose" });
    } else if (isNumber(b) && b.props.required !== false && a === undefined)
      out.push({ blockId: b.id, code: "choose" });
    else if (b.type === "form") {
      for (const f of b.props.fields) {
        const v = String(state.fields[f.name] ?? "").trim();
        if (!v) {
          if (f.required) out.push({ blockId: b.id, field: f.name, code: "required" });
        } else if (f.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))
          out.push({ blockId: b.id, field: f.name, code: "email" });
        else if (f.kind === "phone" && !/^\+?\d{8,15}$/.test(v.replace(/[\s().-]/g, "")))
          out.push({ blockId: b.id, field: f.name, code: "phone" });
      }
      if (b.props.consentText && b.props.consentRequired && !state.fields.consent)
        out.push({ blockId: b.id, field: "consent", code: "consent" });
    }
  }
  return out;
}

// Turns a destination into a safe address. Personal data is never added on its own.
export function buildUrl(target, vars, { sid, pass = {} } = {}) {
  if (target.type === "whatsapp") {
    const text = interpolate(target.message, vars);
    return (
      "https://wa.me/" +
      String(target.phone).replace(/\D/g, "") +
      (text ? "?text=" + encodeURIComponent(text) : "")
    );
  }
  const raw = String(target.url || "").replace(
    /\{\{\s*([^}|]+?)\s*(?:\|([^}]*))?\}\}/g,
    (_, k, d) => encodeURIComponent(vars[k] ?? d ?? ""),
  );
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : "https://" + raw);
  } catch {
    return null;
  }
  if (!["https:", "http:", "mailto:", "tel:"].includes(u.protocol)) return null;
  if (u.protocol.startsWith("http")) {
    for (const [k, v] of Object.entries(pass))
      if (v && !u.searchParams.has(k)) u.searchParams.set(k, v);
    if (sid && target.sidParam) u.searchParams.set(target.sidParam, sid); // lets the payment webhook say which visitor bought
  }
  return u.href;
}
