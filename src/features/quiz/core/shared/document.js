// Proforma, quote, order note and delivery slip, ready to print or save as PDF.
// None of them is a tax invoice: in many countries, Angola and Portugal included, those must come from certified software.
import { money } from "./shop.js";
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
export const DOC_KINDS = ["proforma", "quote", "order", "slip"];

export const ORDER_STATE = (order) => order.status || "new";
const digits = (v) => String(v || "").replace(/\D/g, "");
// The customer's way to the seller: WhatsApp opens with the order, its state and the address already written.
export function customerLink(funnel, order, t) {
  const phone = digits(funnel.shop?.phone);
  if (phone.length < 8) return "";
  const m = (n) =>
    money(n, {
      ...funnel,
      shop: { ...funnel.shop, currency: order.currency || funnel.shop?.currency },
    });
  const text = [
    `${t("msg.hello")}! ${order.fields?.name ? `${t("msg.iam")} ${order.fields.name}. ` : ""}${t("msg.placed")} *${order.number}*.`,
    `*${t("l.status")}:* ${t("sd." + ORDER_STATE(order))}`,
    "",
    ...order.lines.map((l) => `• ${l.q}x ${l.name}${l.options ? ` (${l.options})` : ""}`),
    `*${t("doc.total")}: ${m(order.total)}*`,
    order.zone ? `${t("doc.delivery")}: ${order.zone.label}` : "",
    order.fields?.address || "",
  ]
    .filter((x, i) => x || i === 2)
    .join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function orderDoc(funnel, order, kind, t) {
  const s = funnel.shop || {},
    m = (n) => esc(money(n, { ...funnel, shop: { ...s, currency: order.currency || s.currency } })),
    date = (ms) =>
      new Intl.DateTimeFormat(funnel.locale === "en" ? "en-GB" : "pt-PT", {
        dateStyle: "long",
      }).format(ms),
    slip = kind === "slip";
  const color = /^#[0-9a-f]{6}$/i.test(funnel.theme.primary) ? funnel.theme.primary : "#1240e0",
    logo = /^(https:|data:image\/(png|jpeg|webp))/.test(funnel.theme.logo || "")
      ? funnel.theme.logo
      : "";
  const row = (label, value, cls = "") =>
      `<tr class="${cls}"><td>${label}</td><td>${value}</td></tr>`,
    who = Object.entries(order.fields || {}).filter(([k, v]) => v && k !== "consent");
  const until =
    Number(s.validDays) > 0 && ["proforma", "quote"].includes(kind)
      ? `<p>${esc(t("doc.valid"))} ${date(order.at + s.validDays * 86_400_000)}</p>`
      : "";
  return `<!DOCTYPE html><html lang="${esc(funnel.locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t("doc." + kind))} ${esc(order.number)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#14161c;font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}main{max-width:780px;margin:0 auto;padding:36px 28px}
header{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;border-bottom:4px solid ${color};padding-bottom:18px}header img{max-height:64px;max-width:220px;object-fit:contain;display:block;margin-bottom:8px}h1{font-size:26px;line-height:1.1;margin:0;text-align:right}header p,section p{margin:2px 0}.n{text-align:right}.n b{font-size:16px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin:24px 0}h2{font-size:13px;margin:0 0 6px;color:#5b6275;font-weight:600}table{width:100%;border-collapse:collapse}.l th{text-align:left;font-size:13px;color:#5b6275;border-bottom:2px solid #14161c;padding:8px 6px}.l td{padding:10px 6px;border-bottom:1px solid #d9deea;vertical-align:top}.l small{display:block;color:#5b6275}.l .r{text-align:right;white-space:nowrap}
.sum{width:min(340px,100%);margin:16px 0 0 auto}.sum td{padding:5px 6px}.sum td+td{text-align:right;white-space:nowrap}.sum .t td{font-size:20px;font-weight:800;border-top:3px solid ${color};padding-top:10px}.box{margin-top:26px;padding:14px 16px;background:#f3f5fa;border-radius:10px}.sig{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:70px}.sig p{border-top:1px solid #14161c;padding-top:6px;text-align:center}.state{margin:18px 0 0;padding:10px 14px;border-radius:10px;background:#fff4d6}.state span{color:#5b4a12}.wa{margin:26px 0 0}.wa a{display:inline-block;padding:14px 22px;border-radius:12px;background:#0b6b3a;color:#fff;font-weight:700;text-decoration:none}footer{margin-top:28px;font-size:12px;color:#5b6275}
@media(max-width:560px){main{padding:22px 16px}.two{grid-template-columns:1fr;gap:16px}h1{font-size:21px}.l .u{display:none}}@page{size:A4;margin:12mm}@media print{main{padding:0;max-width:none}}</style></head><body><main>
<header><div>${logo ? `<img src="${esc(logo)}" alt="">` : ""}<b>${esc(s.seller || funnel.name)}</b>${[
    s.taxId && `NIF ${s.taxId}`,
    s.address,
    s.phone,
    s.email,
  ]
    .filter(Boolean)
    .map((x) => `<p>${esc(x)}</p>`)
    .join(
      "",
    )}</div><div class="n"><h1>${esc(t("doc." + kind))}</h1><p><b>${esc(order.number)}</b></p><p>${date(order.at)}</p>${until}${slip ? "" : `<p>${esc(t("doc.copy"))}</p>`}</div></header>
${slip ? "" : `<p class="state"><span>${esc(t("l.status"))}</span> <b>${esc(t("sd." + ORDER_STATE(order)))}</b></p>`}
<div class="two"><section><h2>${esc(t("doc.customer"))}</h2>${who.map(([k, v]) => `<p>${k === "name" ? `<b>${esc(v)}</b>` : `${esc(order.labels?.[k] || k)}: ${esc(v)}`}</p>`).join("") || "<p>—</p>"}</section><section><h2>${esc(t("doc.delivery"))}</h2><p>${order.zone ? `<b>${esc(order.zone.label)}</b>` : "—"}</p>${order.zone?.days ? `<p>${esc(order.zone.days)}</p>` : ""}<h2 style="margin-top:12px">${esc(t("doc.payment"))}</h2><p>${esc(s.payment || t("doc.onDelivery"))}</p></section></div>
<table class="l"><thead><tr><th>${esc(t("doc.item"))}</th><th class="r">${esc(t("doc.qty"))}</th>${slip ? "" : `<th class="r u">${esc(t("doc.unit"))}</th><th class="r">${esc(t("doc.amount"))}</th>`}</tr></thead><tbody>${order.lines.map((l) => `<tr><td>${esc(l.name)}${l.options ? `<small>${esc(l.options)}</small>` : ""}</td><td class="r">${l.q}</td>${slip ? "" : `<td class="r u">${m(l.unit)}</td><td class="r">${m(l.total)}</td>`}</tr>`).join("")}</tbody></table>
<table class="sum">${slip ? "" : row(esc(t("doc.subtotal")), m(order.subtotal)) + (order.discount ? row(`${esc(t("doc.discount"))}${order.coupon ? ` (${esc(order.coupon)})` : ""}`, "−" + m(order.discount)) : "") + (order.zone ? row(esc(t("doc.fee")), order.zone.ask ? esc(t("shop.ask")) : order.fee ? m(order.fee) : esc(t("shop.free"))) : "")}${row(esc(t(slip ? "doc.collect" : "doc.total")), m(order.total), "t")}</table>
${s.docNote ? `<div class="box">${esc(s.docNote).replace(/\n/g, "<br>")}</div>` : ""}${slip ? `<div class="sig"><p>${esc(t("doc.courier"))}</p><p>${esc(t("doc.received"))}</p></div>` : ""}${!slip && customerLink(funnel, order, t) ? `<p class="wa"><a href="${esc(customerLink(funnel, order, t))}" target="_blank" rel="noopener">${esc(t("doc.whatsapp"))}</a></p>` : ""}<footer>${esc(t("doc.legal"))}${order.invoice ? `<br>${esc(t("doc.invoice"))}: ${esc(order.invoice)}` : ""}</footer></main></body></html>`;
}

// The same content as plain data, for shared/pdf.js.
export function orderPdfData(funnel, order, kind, t) {
  const s = funnel.shop || {},
    m = (n) => money(n, { ...funnel, shop: { ...s, currency: order.currency || s.currency } }),
    date = (ms) =>
      new Intl.DateTimeFormat(funnel.locale === "en" ? "en-GB" : "pt-PT", {
        dateStyle: "long",
      }).format(ms),
    slip = kind === "slip",
    until = Number(s.validDays) > 0 && ["proforma", "quote"].includes(kind);
  return {
    title: t("doc." + kind),
    number: order.number,
    right: [
      date(order.at),
      until ? `${t("doc.valid")} ${date(order.at + s.validDays * 86_400_000)}` : "",
      slip ? "" : t("doc.copy"),
    ].filter(Boolean),
    seller: [
      s.seller || funnel.name,
      s.taxId && `NIF ${s.taxId}`,
      s.address,
      s.phone,
      s.email,
    ].filter(Boolean),
    columns: [
      {
        title: t("doc.customer"),
        lines: Object.entries(order.fields || {})
          .filter(([k, v]) => v && k !== "consent")
          .map(([k, v]) => (k === "name" ? v : `${order.labels?.[k] || k}: ${v}`)),
      },
      {
        title: t("doc.delivery"),
        lines: [
          order.zone ? [order.zone.label, order.zone.days].filter(Boolean).join(", ") : "—",
          "",
          t("doc.payment") + ":",
          s.payment || t("doc.onDelivery"),
        ],
      },
    ],
    head: [t("doc.item"), t("doc.qty"), ...(slip ? [] : [t("doc.unit"), t("doc.amount")])],
    rows: order.lines.map((l) => [
      [l.name, l.options],
      String(l.q),
      ...(slip ? [] : [m(l.unit), m(l.total)]),
    ]),
    sums: [
      ...(slip
        ? []
        : [
            [t("doc.subtotal"), m(order.subtotal)],
            order.discount
              ? [
                  t("doc.discount") + (order.coupon ? ` (${order.coupon})` : ""),
                  "-" + m(order.discount),
                ]
              : null,
            order.zone
              ? [
                  t("doc.fee"),
                  order.zone.ask ? t("shop.ask") : order.fee ? m(order.fee) : t("shop.free"),
                ]
              : null,
          ].filter(Boolean)),
      [t(slip ? "doc.collect" : "doc.total"), m(order.total), true],
    ],
    state: slip ? "" : `${t("l.status")}: ${t("sd." + ORDER_STATE(order))}`,
    link: slip
      ? null
      : customerLink(funnel, order, t)
        ? [t("doc.whatsapp"), customerLink(funnel, order, t)]
        : null,
    note: s.docNote || "",
    sign: slip ? [t("doc.courier"), t("doc.received")] : null,
    footer: [t("doc.legal"), order.invoice ? `${t("doc.invoice")}: ${order.invoice}` : ""].filter(
      Boolean,
    ),
    color: /^#[0-9a-f]{6}$/i.test(funnel.theme.primary) ? funnel.theme.primary : "#1240e0",
  };
}

// The same order as a message, for WhatsApp.
export function orderText(funnel, order, t, status = "") {
  const m = (n) =>
      money(n, {
        ...funnel,
        shop: { ...funnel.shop, currency: order.currency || funnel.shop?.currency },
      }),
    first = String(order.fields?.name || "").split(" ")[0];
  return [
    `${t("msg.hello")}${first ? " " + first : ""}! ${t("msg." + (status || "new"))}`,
    "",
    `*${t("shop.order")} ${order.number}*`,
    ...order.lines.map(
      (l) => `• ${l.q}x ${l.name}${l.options ? ` (${l.options})` : ""}: ${m(l.total)}`,
    ),
    order.discount ? `${t("doc.discount")}: −${m(order.discount)}` : "",
    order.zone
      ? `${t("doc.fee")}, ${order.zone.label}: ${order.zone.ask ? t("shop.ask") : order.fee ? m(order.fee) : t("shop.free")}`
      : "",
    `*${t("doc.total")}: ${m(order.total)}*`,
    order.fields?.address
      ? `${order.labels?.address || t("doc.delivery")}: ${order.fields.address}`
      : "",
    funnel.shop?.payment || t("doc.onDelivery"),
  ]
    .filter((x, i) => x || i === 1)
    .join("\n");
}
