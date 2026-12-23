// Turns raw events into numbers and contacts. Each definition is written here once and shown in the interface.
import { stripMarks } from "./format.js";
import { computeVars, isQuestion, isChoice } from "./engine.js";

export const EVENT_TYPES = [
  "view",
  "start",
  "step",
  "answer",
  "lead",
  "click",
  "complete",
  "video",
  "conversion",
  "order",
];

export function sessionsFrom(events) {
  const map = new Map(),
    seen = new Set();
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.id) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
    } // a retried batch must not count twice
    let s = map.get(e.sid);
    if (!s)
      map.set(
        e.sid,
        (s = {
          sid: e.sid,
          vid: e.vid,
          first: e.at,
          last: e.at,
          steps: [],
          answers: {},
          fields: {},
          params: {},
          device: "",
          started: false,
          completed: false,
          lead: false,
          order: null,
          clicks: 0,
          video: 0,
        }),
      );
    s.last = Math.max(s.last, e.at);
    const d = e.data || {};
    if (e.type === "view") {
      s.params = d.params || {};
      s.device = d.device || "";
    }
    if (e.type === "start") s.started = true;
    if (e.type === "step" && e.stepId) {
      if (!s.steps.includes(e.stepId)) s.steps.push(e.stepId);
      if (d.history) s.history = d.history;
      s.current = e.stepId;
    }
    if (e.type === "answer") {
      s.started = true;
      s.answers[e.blockId] = d.value;
    }
    if (e.type === "lead") {
      s.started = true;
      s.lead = true;
      s.leadAt ??= e.at;
      Object.assign(s.fields, d.fields || {});
    }
    if (e.type === "order" && d.order) {
      s.order = d.order;
      s.started = true;
    }
    if (e.type === "click") {
      s.clicks++;
      s.started = true;
    }
    if (e.type === "video") s.video = Math.max(s.video, Number(d.percent) || 0);
    if (e.type === "complete") s.completed = true;
  }
  return [...map.values()];
}

const rate = (a, b) => (b ? a / b : 0);
export const sourceOf = (s) => s.params.utm_source || s.params.src || "direct";

export function summarize(funnel, events, { from = 0, to = Infinity, now = Date.now() } = {}) {
  const all = sessionsFrom(events),
    S = all.filter((s) => s.first >= from && s.first <= to);
  const started = S.filter((s) => s.started),
    leads = S.filter((s) => s.lead),
    done = S.filter((s) => s.completed);
  const group = (key) =>
    Object.entries(
      S.reduce((m, s) => {
        const k = key(s) || "—",
          g = (m[k] ??= { visits: 0, leads: 0, completed: 0 });
        g.visits++;
        g.leads += s.lead;
        g.completed += s.completed;
        return m;
      }, {}),
    )
      .map(([name, g]) => ({ name, ...g }))
      .sort((a, b) => b.visits - a.visits);
  return {
    visits: S.length,
    visitors: new Set(S.map((s) => s.vid)).size,
    started: started.length,
    interactionRate: rate(started.length, S.length),
    leads: leads.length,
    leadRate: rate(leads.length, S.length),
    completed: done.length,
    completionRate: rate(done.length, S.length),
    clicks: S.filter((s) => s.clicks).length,
    orders: S.filter((s) => s.order).length,
    orderValue: S.reduce((a, s) => a + (s.order?.total || 0), 0),
    avgSteps: rate(
      S.reduce((a, s) => a + s.steps.length, 0),
      S.length,
    ),
    avgSeconds: Math.round(
      rate(
        started.reduce((a, s) => a + (s.last - s.first), 0),
        started.length,
      ) / 1000,
    ),
    live: all.filter((s) => now - s.last < 60_000).length,
    steps: funnel.steps.map((step) => {
      const here = S.filter((s) => s.steps.includes(step.id));
      const stopped = here.filter(
        (s) =>
          s.steps.at(-1) === step.id &&
          !s.completed &&
          !s.clicks &&
          !s.order &&
          now - s.last >= 60_000,
      );
      return {
        id: step.id,
        title: step.title,
        views: here.length,
        share: rate(here.length, S.length),
        dropped: stopped.length,
        dropRate: rate(stopped.length, here.length),
        questions: step.blocks.filter(isQuestion).map((b) => {
          const given = here.filter((s) => s.answers[b.id] !== undefined);
          return {
            id: b.id,
            text: stripMarks(b.props.question),
            answers: given.length,
            options: isChoice(b)
              ? b.props.options.map((o) => ({
                  label: stripMarks(o.label),
                  emoji: o.emoji,
                  count: given.filter((s) => [].concat(s.answers[b.id]).includes(o.id)).length,
                }))
              : [
                  {
                    label: "avg",
                    count:
                      Math.round(
                        10 *
                          rate(
                            given.reduce((a, s) => a + Number(s.answers[b.id]), 0),
                            given.length,
                          ),
                      ) / 10,
                    average: true,
                  },
                ],
          };
        }),
      };
    }),
    sources: group(sourceOf),
    devices: group((s) => s.device),
  };
}

// One row per person. The same e-mail or phone in a later visit updates the row instead of duplicating it.
export function leadsFrom(funnel, events) {
  const rows = new Map();
  for (const s of sessionsFrom(events)
    .filter((x) => x.lead)
    .sort((a, b) => a.leadAt - b.leadAt)) {
    const vars = computeVars(funnel, {
      history: s.history || s.steps,
      answers: s.answers,
      fields: s.fields,
      params: s.params,
    });
    const email = String(s.fields.email || "")
        .trim()
        .toLowerCase(),
      phone = String(s.fields.phone || "").replace(/\D/g, "");
    const key = email || phone || s.sid;
    rows.set(key, {
      key,
      sid: s.sid,
      at: s.leadAt,
      fields: s.fields,
      score: vars.score,
      percent: vars.scorePercent,
      profile: vars.profile,
      source: sourceOf(s),
      campaign: s.params.utm_campaign || "",
      device: s.device,
      completed: s.completed,
      clicked: s.clicks > 0,
      answers: answersText(funnel, s.answers),
    });
  }
  return [...rows.values()].sort((a, b) => b.at - a.at);
}

export const answersText = (funnel, answers) =>
  funnel.steps
    .flatMap((s) => s.blocks)
    .filter((b) => isQuestion(b) && answers[b.id] !== undefined)
    .map((b) => ({
      question: stripMarks(b.props.question) || b.props.name,
      answer: isChoice(b)
        ? b.props.options
            .filter((o) => [].concat(answers[b.id]).includes(o.id))
            .map((o) => stripMarks(o.label))
            .join(", ")
        : String(answers[b.id]),
    }));

export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "preparing",
  "shipping",
  "delivered",
  "cancelled",
];
// One row per order number, newest first, joined with what the owner wrote: { status, note, invoice, removed }.
export function ordersFrom(funnel, events, notes = {}) {
  const map = new Map();
  for (const s of sessionsFrom(events))
    if (s.order && !map.has(s.order.number))
      map.set(s.order.number, {
        ...s.order,
        sid: s.sid,
        source: sourceOf(s),
        campaign: s.params.utm_campaign || "",
        device: s.device,
        answers: answersText(funnel, s.answers),
      });
  return [...map.values()]
    .filter((o) => !notes[o.number]?.removed)
    .map((o) => ({
      ...o,
      status: notes[o.number]?.status || "new",
      note: notes[o.number]?.note || "",
      invoice: notes[o.number]?.invoice || "",
    }))
    .sort((a, b) => b.at - a.at);
}
export const STATUSES = ["new", "contacted", "talking", "won", "lost"];
// Joins the visitors' data with what the owner wrote about each contact.
export const withFollowUp = (leads, notes = {}) =>
  leads
    .filter((l) => !notes[l.key]?.removed)
    .map((l) => ({ ...l, status: notes[l.key]?.status || "new", note: notes[l.key]?.note || "" }));

const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s) && !/^\+?\d[\d\s]*$/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}; // stops spreadsheet formulas typed by visitors
export function ordersCsv(orders) {
  const fields = [...new Set(orders.flatMap((o) => Object.keys(o.fields)))];
  const rows = [
    [
      "number",
      "date",
      "status",
      ...fields,
      "items",
      "subtotal",
      "coupon",
      "discount",
      "area",
      "delivery",
      "total",
      "currency",
      "invoice",
      "note",
      "source",
    ],
    ...orders.map((o) => [
      o.number,
      new Date(o.at).toISOString(),
      o.status,
      ...fields.map((f) => o.fields[f]),
      o.lines.map((l) => `${l.q}x ${l.name}${l.options ? ` (${l.options})` : ""}`).join(" + "),
      o.subtotal,
      o.coupon,
      o.discount,
      o.zone?.label,
      o.fee,
      o.total,
      o.currency,
      o.invoice,
      o.note,
      o.source,
    ]),
  ];
  return "\ufeff" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
}
export function toCsv(leads) {
  const fields = [...new Set(leads.flatMap((l) => Object.keys(l.fields)))],
    questions = [...new Set(leads.flatMap((l) => l.answers.map((a) => a.question)))];
  const cell = csvCell;
  const head = [
    "date",
    "status",
    "note",
    ...fields,
    "score",
    "profile",
    "source",
    "campaign",
    "device",
    ...questions,
  ];
  const lines = leads.map((l) => [
    new Date(l.at).toISOString(),
    l.status || "",
    l.note || "",
    ...fields.map((f) => l.fields[f]),
    l.score,
    l.profile,
    l.source,
    l.campaign,
    l.device,
    ...questions.map((q) => l.answers.find((a) => a.question === q)?.answer),
  ]);
  return "\ufeff" + [head, ...lines].map((r) => r.map(cell).join(";")).join("\r\n");
}
