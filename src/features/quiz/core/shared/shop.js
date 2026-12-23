// Selling: products, quantities, delivery, coupons and the order. Pure, so the quiz, the builder and the server get the same total.
import { stripMarks } from "./format.js";

// Services say "place" and "travel" where products say "delivery". One dictionary entry with the prefix sv. replaces the usual one.
export const shopWords = (funnel, t) => {
  if (!funnel.shop?.service) return t;
  const f = (k) => {
    const v = t("sv." + k);
    return v === "sv." + k ? t(k) : v;
  };
  f.lang = t.lang;
  return f;
};
export const SHOP_BLOCKS = ["catalog", "delivery", "coupon", "summary", "document"];
export const allBlocks = (f) => f.steps.flatMap((s) => s.blocks);
export const hasShop = (f) => allBlocks(f).some((b) => b.type === "catalog");
export const splitList = (s) =>
  String(s || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
const num = (v) => {
    const n = Number(String(v ?? 0).replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  },
  cents = (n) => Math.round(n * 100) / 100;

export function money(n, funnel) {
  const s = funnel.shop || {},
    v = cents(num(n)),
    en = funnel.locale === "en",
    [int, dec] = Math.abs(v)
      .toFixed(Number.isInteger(v) ? 0 : 2)
      .split(".");
  const text =
    (v < 0 ? "-" : "") +
    int.replace(/\B(?=(\d{3})+(?!\d))/g, en ? "," : ".") +
    (dec ? (en ? "." : ",") + dec : "");
  return s.before ? `${s.currency || "Kz"} ${text}` : `${text} ${s.currency || "Kz"}`;
}

// Price of a quantity. "tiers" are bundle prices: { q: 2, price: 27000 } means 2 units for 27000 in total.
export function linePrice(item, q) {
  const tier = [...(item.tiers || [])]
    .filter((x) => num(x.q) > 0 && num(x.price) > 0 && num(x.q) <= q)
    .sort((a, b) => num(b.q) - num(a.q))[0];
  return cents(tier ? (num(tier.price) / num(tier.q)) * q : num(item.price) * q);
}

// What the visitor may send for a catalogue: { itemId: { q, a, b } }. Anything unknown is dropped.
export function cleanCart(block, value) {
  const out = {};
  for (const item of block.props.items) {
    const c = value && Object.hasOwn(value, item.id) ? value[item.id] : null,
      q = Math.min(Math.max(0, Math.floor(num(c?.q))), num(item.max) || 99);
    if (!q) continue;
    const pick = (list, v) => (splitList(list).includes(v) ? v : "");
    out[item.id] = { q, a: pick(item.values1, c.a), b: pick(item.values2, c.b) };
  }
  return out;
}

export function findCoupon(funnel, code, { now = Date.now(), uses = 0 } = {}) {
  const wanted = String(code || "")
      .trim()
      .toUpperCase(),
    c =
      wanted &&
      (funnel.shop?.coupons || []).find((x) => String(x.code).trim().toUpperCase() === wanted);
  if (!c) return { error: "unknown" };
  if (c.until && Date.parse(c.until + (/T/.test(c.until) ? "" : "T23:59:59")) < now)
    return { error: "expired" };
  if (num(c.limit) > 0 && uses >= num(c.limit)) return { error: "used" };
  return { code: wanted, type: c.type, value: num(c.value), min: num(c.min) };
}

// steps: ids the visitor really went through
export function cartOf(funnel, state) {
  const path = new Set(state.history),
    lines = [];
  let zone = null,
    old = 0;
  for (const s of funnel.steps)
    if (path.has(s.id))
      for (const b of s.blocks) {
        if (b.type === "catalog") {
          const cart = cleanCart(b, state.answers[b.id]);
          for (const item of b.props.items)
            if (cart[item.id]) {
              const c = cart[item.id],
                total = linePrice(item, c.q);
              lines.push({
                id: item.id,
                name: stripMarks(item.name),
                image: item.image,
                options: [
                  c.a && `${item.option1 || ""} ${c.a}`.trim(),
                  c.b && `${item.option2 || ""} ${c.b}`.trim(),
                ]
                  .filter(Boolean)
                  .join(" · "),
                q: c.q,
                unit: cents(total / c.q),
                total,
              });
              old += Math.max(
                total,
                num(item.old) > num(item.price) ? num(item.old) * c.q : num(item.price) * c.q,
              );
            }
        }
        if (b.type === "delivery") {
          const z = b.props.items.find((x) => x.id === state.answers[b.id]);
          if (z) zone = z;
        }
      }
  const subtotal = cents(lines.reduce((a, l) => a + l.total, 0)),
    k = state.coupon?.code ? state.coupon : null,
    valid = !!k && subtotal >= num(k.min);
  const freeFrom = num(zone?.freeFrom),
    fee = zone
      ? (freeFrom > 0 && subtotal >= freeFrom) || (valid && k.type === "delivery")
        ? 0
        : num(zone.fee)
      : 0;
  const discount = valid
    ? cents(
        Math.min(
          subtotal,
          k.type === "percent"
            ? (subtotal * Math.min(100, num(k.value))) / 100
            : k.type === "fixed"
              ? num(k.value)
              : 0,
        ),
      )
    : 0;
  return {
    lines,
    count: lines.reduce((a, l) => a + l.q, 0),
    subtotal,
    saved: cents(Math.max(0, old - subtotal)),
    coupon: valid ? k.code : "",
    couponShort: k && !valid ? num(k.min) : 0,
    discount,
    zone: zone
      ? { id: zone.id, label: stripMarks(zone.label), days: zone.days || "", ask: !!zone.ask }
      : null,
    fee,
    feeSaved: zone ? cents(num(zone.fee) - fee) : 0,
    total: cents(subtotal - discount + fee),
  };
}

export function orderNumber(funnel, now = Date.now(), rnd = Math.random) {
  const d = new Date(now),
    abc = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ",
    p = (n) => String(n).padStart(2, "0");
  return `${
    String(funnel.shop?.prefix || "E")
      .replace(/[^\w]/g, "")
      .slice(0, 5) || "E"
  }-${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}-${Array.from({ length: 4 }, () => abc[Math.floor(rnd() * abc.length)]).join("")}`;
}

// A photograph of the order. Later price changes do not touch it.
export function makeOrder(funnel, state, number, at = Date.now()) {
  const c = cartOf(funnel, state),
    fields = {},
    labels = {};
  for (const b of allBlocks(funnel))
    if (b.type === "form")
      for (const f of b.props.fields)
        if (state.fields[f.name]) {
          fields[f.name] = String(state.fields[f.name]).slice(0, 1000);
          labels[f.name] = f.label;
        }
  return {
    number,
    at,
    currency: funnel.shop?.currency || "Kz",
    ...c,
    lines: c.lines.map(({ image, ...l }) => (/^data:/.test(image || "") ? l : { ...l, image })),
    fields,
    labels,
  };
}

// An example of a filled cart, for the editor only.
export function sampleState(funnel) {
  const answers = {};
  for (const b of allBlocks(funnel)) {
    if (b.type === "catalog")
      answers[b.id] = Object.fromEntries(
        b.props.items
          .slice(0, b.props.layout === "single" ? 1 : 2)
          .map((i) => [
            i.id,
            { q: 1, a: splitList(i.values1)[0] || "", b: splitList(i.values2)[0] || "" },
          ]),
      );
    if (b.type === "delivery") answers[b.id] = b.props.items[0]?.id;
  }
  return { answers, fields: {}, params: {}, history: funnel.steps.map((s) => s.id) };
}

export function shopVars(funnel, state) {
  if (!hasShop(funnel)) return {};
  const c = cartOf(funnel, state),
    m = (n) => money(n, funnel);
  return {
    items: c.lines.map((l) => `${l.q}x ${l.name}${l.options ? ` (${l.options})` : ""}`).join(", "),
    itemCount: c.count,
    subtotal: m(c.subtotal),
    discount: m(c.discount + c.saved),
    saved: m(c.saved),
    coupon: c.coupon,
    zone: c.zone?.label || "",
    days: c.zone?.days || "",
    delivery: c.zone ? (c.zone.ask ? "" : m(c.fee)) : "",
    total: m(c.total),
    cartTotal: c.total,
    orderNumber: state.order || "",
  };
}
export const SHOP_VARS = [
  "items",
  "itemCount",
  "subtotal",
  "discount",
  "saved",
  "coupon",
  "zone",
  "days",
  "delivery",
  "total",
  "cartTotal",
  "orderNumber",
];
