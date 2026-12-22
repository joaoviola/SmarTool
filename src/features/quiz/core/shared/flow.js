// The map: ways out of each step, connections, automatic layout and repairs.
import { isChoice, uid, firstStep, stepById } from "./engine.js";

// Every way out of a step. `key` identifies the port in the interface.
export function ports(step) {
  const out = [];
  for (const b of step.blocks) {
    if (isChoice(b) && !b.props.multiple)
      for (const o of b.props.options)
        out.push({ key: `o:${b.id}:${o.id}`, blockId: b.id, label: o.label, target: o.target });
    if (b.type === "button")
      out.push({ key: `b:${b.id}`, blockId: b.id, label: b.props.text, target: b.props.target });
  }
  (step.routes || []).forEach((r) =>
    out.push({ key: `r:${r.id}`, route: true, label: "", rule: r.rule, target: r.target }),
  );
  out.push({ key: "next", label: "", target: step.next });
  return out;
}

export function setTarget(funnel, stepId, key, target) {
  const step = stepById(funnel, stepId),
    [kind, a, b] = key.split(":");
  if (kind === "next") step.next = target;
  else if (kind === "r") step.routes.find((r) => r.id === a).target = target;
  else {
    const block = step.blocks.find((x) => x.id === a);
    if (kind === "b") block.props.target = target;
    else block.props.options.find((o) => o.id === b).target = target;
  }
}

// Lines to draw. Implicit ones (order of the list) are returned too, so nothing is hidden from the user.
export function edges(funnel) {
  const list = [];
  funnel.steps.forEach((step, i) => {
    for (const p of ports(step))
      if (p.target?.type === "step" && stepById(funnel, p.target.id))
        list.push({ from: step.id, key: p.key, to: p.target.id });
    if (!step.next && !step.last && funnel.steps[i + 1] && needsDefault(step))
      list.push({ from: step.id, key: "next", to: funnel.steps[i + 1].id, implicit: true });
  });
  return list;
}

// Can a visitor leave this step without an explicit destination?
export function needsDefault(step) {
  if (step.blocks.some((b) => b.type === "button" && b.props.target)) {
    const loose = step.blocks.filter((b) => b.type === "button" && !b.props.target).length;
    if (
      !loose &&
      !step.blocks.some(
        (b) => isChoice(b) && !b.props.multiple && b.props.options.some((o) => !o.target),
      )
    )
      return false;
  }
  const single = step.blocks.filter((b) => isChoice(b) && !b.props.multiple);
  if (
    single.length === 1 &&
    single[0].props.options.length &&
    single[0].props.options.every((o) => o.target)
  )
    return false;
  return true;
}

export function reachable(funnel) {
  const seen = new Set(),
    queue = [firstStep(funnel)?.id].filter(Boolean),
    all = edges(funnel);
  while (queue.length) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of all) if (e.from === id) queue.push(e.to);
  }
  return seen;
}

// 0..1. Uses the longest way still ahead, so branches of different length never jump past 100%.
export function progress(funnel, state) {
  const all = edges(funnel),
    memo = new Map();
  const ahead = (id) => {
    if (memo.has(id)) return memo.get(id);
    memo.set(id, 0); // loops count once
    const next = all.filter((e) => e.from === id).map((e) => 1 + ahead(e.to));
    const n = Math.max(0, ...next);
    memo.set(id, n);
    return n;
  };
  const done = state.history.length,
    left = ahead(state.stepId);
  return done / (done + left);
}

export const nodeHeight = (step) =>
  58 +
  step.blocks.reduce(
    (h, b) => h + 26 + (isChoice(b) && !b.props.multiple ? b.props.options.length * 24 : 0),
    0,
  ) +
  (step.routes || []).length * 24 +
  28;

export function autoLayout(funnel, { colW = 320, gap = 36 } = {}) {
  // Longest way from the start, ignoring lines that go back, so arrows point to the right.
  const level = new Map(),
    all = edges(funnel),
    order = [],
    state = new Map(),
    forward = [];
  const visit = (id) => {
    state.set(id, 1);
    for (const e of all)
      if (e.from === id) {
        if (state.get(e.to) === 1) continue;
        forward.push(e);
        if (!state.has(e.to)) visit(e.to);
      }
    state.set(id, 2);
    order.unshift(id);
  };
  const start = firstStep(funnel)?.id;
  if (start) {
    visit(start);
    level.set(start, 0);
  }
  for (const id of order)
    for (const e of forward)
      if (e.from === id) level.set(e.to, Math.max(level.get(e.to) ?? 0, level.get(id) + 1));
  const last = Math.max(0, ...level.values());
  const cols = new Map();
  for (const s of funnel.steps) {
    const l = level.get(s.id) ?? last + 1;
    cols.set(l, [...(cols.get(l) || []), s]);
  }
  for (const [l, steps] of cols) {
    const total = steps.reduce((h, s) => h + nodeHeight(s) + gap, -gap);
    // A line that jumps over this column passes under it, so lift the column out of the way.
    const crossed = forward.some((e) => level.get(e.from) < l && level.get(e.to) > l);
    let y = crossed ? -total - gap * 2 : -total / 2;
    for (const s of steps) {
      s.x = l * colW;
      s.y = Math.round(y);
      y += nodeHeight(s) + gap;
    }
  }
  return funnel;
}

const eachTarget = (funnel, fn) => {
  for (const s of funnel.steps) {
    s.next = fn(s.next);
    for (const r of s.routes || []) r.target = fn(r.target);
    for (const b of s.blocks) {
      if (b.props.target !== undefined) b.props.target = fn(b.props.target);
      if (b.props.fallback !== undefined) b.props.fallback = fn(b.props.fallback);
      if (isChoice(b)) for (const o of b.props.options) o.target = fn(o.target);
    }
  }
};

export function removeStep(funnel, id) {
  if (funnel.steps.length < 2) return false;
  funnel.steps = funnel.steps.filter((s) => s.id !== id);
  eachTarget(funnel, (t) => (t?.type === "step" && t.id === id ? null : (t ?? null)));
  if (funnel.startId === id) funnel.startId = funnel.steps[0].id;
  return true;
}

export function cloneBlock(block) {
  const b = structuredClone(block);
  b.id = uid("b");
  if (isChoice(b)) for (const o of b.props.options) o.id = uid("o");
  return b;
}

export function duplicateStep(funnel, id) {
  const at = funnel.steps.findIndex((s) => s.id === id),
    copy = structuredClone(funnel.steps[at]);
  copy.id = uid("s");
  copy.blocks = copy.blocks.map(cloneBlock);
  copy.routes = (copy.routes || []).map((r) => ({ ...r, id: uid("r") }));
  copy.x = (copy.x || 0) + 40;
  copy.y = (copy.y || 0) + 40;
  funnel.steps.splice(at + 1, 0, copy);
  return copy;
}
