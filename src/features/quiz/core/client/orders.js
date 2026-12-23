// The orders view: what was bought, by whom, where it goes, what comes next, and the papers.
import { h } from "../site/runtime.js";
import { docPanel } from "../site/shop.js";
import { ordersFrom, ordersCsv, ORDER_STATUSES } from "../shared/analytics.js";
import { orderText } from "../shared/document.js";
import { money, shopWords } from "../shared/shop.js";
import { translator } from "../shared/i18n.js";
import { icon } from "./icons.js";

const digits = (v) => String(v || "").replace(/\D/g, "");
// ui: helpers of the builder { t, funnel, events, notes, save(number, patch, wait), remove(number), field, input, select, bt, date, source, dialog, confirm, download, saveFile, words, setup, badge }
export function ordersView(ui) {
  const { t, bt, field, input, select } = ui,
    F = ui.funnel(),
    q = shopWords(F, translator(F.locale, ui.words)); // papers and messages speak the customer's language
  let query = "",
    only = "",
    opened = "",
    last = "";
  const kpis = h("div", { class: "kp three" }),
    chips = h("div", { class: "chips" }),
    list = h("div"),
    m = (n) => money(n, F);
  const all = () => ordersFrom(F, ui.events(), ui.notes());
  const set = (o, p, wait) => {
    ui.save(o.number, p, wait);
    if (!wait) {
      last = "";
      paint();
    }
  };
  const paper = (o, kind) =>
    ui.dialog((close) =>
      h(
        "div",
        { class: "dlg paper" },
        docPanel(F, o, kind, q, { close, saveFile: ui.saveFile }),
        h("p", { class: "hint" }, t("oo.pdfHint")),
      ),
    );
  const statusSelect = (o) => {
    const el = select(
      o.status,
      ORDER_STATUSES.map((x) => [x, t("so." + x)]),
      (v) => set(o, { status: v }),
      `${t("l.status")}: ${o.number}`,
    );
    el.dataset.so = o.status;
    el.addEventListener("click", (e) => e.stopPropagation());
    return el;
  };
  const next = (o) => {
    const i = ORDER_STATUSES.indexOf(o.status);
    return i < 4 ? ORDER_STATUSES[i + 1] : "";
  };
  function details(o) {
    const tel = digits(o.fields.phone),
      mail = /^[^\s@<>"]+@[^\s@<>"]+$/.test(o.fields.email || "") ? o.fields.email : "",
      go = next(o),
      copy = bt(
        t("oo.copy"),
        async () => {
          try {
            await navigator.clipboard.writeText(
              [o.fields.name, o.fields.phone, o.fields.address, o.fields.landmark, o.zone?.label]
                .filter(Boolean)
                .join("\n"),
            );
            copy.lastChild.textContent = t("a.copied");
          } catch {
            /* refused */
          }
        },
        "",
        "copy",
      );
    return h(
      "div",
      { class: "two" },
      h(
        "div",
        null,
        h(
          "div",
          { class: "row wrapr" },
          tel.length >= 9
            ? h(
                "a",
                {
                  class: "bt go",
                  href: `https://wa.me/${tel}?text=${encodeURIComponent(orderText(F, o, q, o.status))}`,
                  target: "_blank",
                  rel: "noopener",
                },
                t("oo.message") + " · WhatsApp",
              )
            : null,
          tel.length >= 7 ? h("a", { class: "bt", href: "tel:+" + tel }, t("l.call")) : null,
          mail
            ? h(
                "a",
                {
                  class: "bt",
                  href: `mailto:${mail}?subject=${encodeURIComponent(`${q("shop.order")} ${o.number}`)}&body=${encodeURIComponent(orderText(F, o, q, o.status).replace(/\*/g, ""))}`,
                },
                t("l.email"),
              )
            : null,
          go
            ? bt(`${t("oo.next")}: ${t("so." + go)}`, () => set(o, { status: go }), "", "flag")
            : null,
        ),
        h("h3", null, t("oo.docs")),
        h(
          "div",
          { class: "row wrapr" },
          bt(t("doc.proforma"), () => paper(o, "proforma"), "", "document"),
          bt(t("doc.order"), () => paper(o, "order"), "", "summary"),
          bt(t("doc.slip"), () => paper(o, "slip"), "", "delivery"),
        ),
        field(
          t("oo.invoice"),
          input(o.invoice, (v) => {
            o.invoice = v;
            set(o, { invoice: v }, true);
          }),
        ),
        field(
          t("l.note"),
          input(o.note, (v) => set(o, { note: v }, true), {
            area: true,
            placeholder: t("l.notePh"),
          }),
        ),
        bt(
          t("oo.delete"),
          () =>
            ui.confirm(t("oo.deleteQ"), () => {
              ui.remove(o.number);
              opened = "";
              last = "";
              paint();
            }),
          "",
          "trash",
        ),
      ),
      h(
        "div",
        null,
        h("h3", null, t("doc.customer")),
        h(
          "div",
          { class: "who" },
          Object.entries(o.fields)
            .filter(([k, v]) => v && k !== "consent")
            .map(([k, v]) => h("p", null, h("small", null, o.labels?.[k] || k), v)),
          o.zone
            ? h(
                "p",
                null,
                h("small", null, t("doc.delivery")),
                [o.zone.label, o.zone.days].filter(Boolean).join(", "),
              )
            : null,
        ),
        h("div", { style: { margin: "10px 0 18px" } }, copy),
        h("h3", null, t("oo.items")),
        h(
          "ul",
          { class: "lines" },
          o.lines.map((l) =>
            h(
              "li",
              null,
              h(
                "span",
                null,
                h("b", null, `${l.q}× ${l.name}`),
                l.options ? h("small", null, l.options) : null,
              ),
              h("span", null, m(l.total)),
            ),
          ),
          o.discount
            ? h(
                "li",
                null,
                h("span", null, `${t("doc.discount")} ${o.coupon}`),
                h("span", null, "−" + m(o.discount)),
              )
            : null,
          o.zone
            ? h(
                "li",
                null,
                h("span", null, t("doc.fee")),
                h("span", null, o.zone.ask ? t("shop.ask") : o.fee ? m(o.fee) : t("shop.free")),
              )
            : null,
          h("li", { class: "sum" }, h("b", null, t("doc.total")), h("b", null, m(o.total))),
        ),
        o.seen !== undefined ? h("p", { class: "warn" }, `${t("oo.seen")} ${m(o.seen)}`) : null,
        o.answers.length
          ? [
              h("h3", { style: { "margin-top": "18px" } }, t("oo.chosen")),
              o.answers.map((a) =>
                h(
                  "p",
                  { style: { "margin-bottom": "8px" } },
                  h("small", null, a.question),
                  a.answer,
                ),
              ),
            ]
          : null,
        h(
          "p",
          { class: "hint" },
          `${t("l.source")}: ${ui.source(o.source)}${o.campaign ? " · " + o.campaign : ""}`,
        ),
      ),
    );
  }
  function paint() {
    const rows = all(),
      shown = rows.filter(
        (o) =>
          (!only || o.status === only) &&
          (!query ||
            JSON.stringify([o.number, o.fields, o.lines, o.zone, o.note, o.invoice])
              .toLowerCase()
              .includes(query)),
      );
    ui.badge(rows.filter((o) => o.status === "new").length);
    const sig = JSON.stringify([
      shown.map(({ note, invoice, ...o }) => o),
      rows.length,
      opened,
      only,
    ]);
    if (sig === last) return;
    last = sig;
    const open = rows.filter((o) => !["delivered", "cancelled"].includes(o.status)),
      done = rows.filter((o) => o.status === "delivered"),
      sum = (l) => m(l.reduce((a, o) => a + o.total, 0)),
      k = (label, v, cls = "") => h("div", { class: cls }, h("span", null, label), h("b", null, v));
    kpis.replaceChildren(
      k(t("oo.toDeliver"), open.length, "live"),
      k(t("oo.value"), sum(open)),
      k(t("oo.done"), sum(done)),
    );
    chips.replaceChildren(
      ...["", ...ORDER_STATUSES].map((x) =>
        h(
          "button",
          {
            type: "button",
            "aria-pressed": String(only === x),
            "data-so": x,
            onclick: () => {
              only = x;
              paint();
            },
          },
          x ? t("so." + x) : t("k.all"),
          h("b", null, x ? rows.filter((o) => o.status === x).length : rows.length),
        ),
      ),
    );
    if (!shown.length) {
      list.replaceChildren(h("div", { class: "none" }, t(rows.length ? "g.none" : "oo.empty")));
      return;
    }
    list.replaceChildren(
      h(
        "table",
        { class: "ord", style: { "margin-top": "12px" } },
        h(
          "thead",
          null,
          h(
            "tr",
            null,
            h("th", null, t("shop.order")),
            h("th", { class: "x" }, t("oo.items")),
            h("th", { class: "num" }, t("doc.total")),
            h("th", null, t("l.status")),
            h("th", { class: "x" }, t("l.date")),
          ),
        ),
        h(
          "tbody",
          null,
          shown.flatMap((o) =>
            [
              h(
                "tr",
                {
                  class: "c",
                  tabindex: 0,
                  "data-n": o.number,
                  "aria-expanded": String(opened === o.number),
                  onclick: () => {
                    opened = opened === o.number ? "" : o.number;
                    paint();
                  },
                  onkeydown: (e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget) e.currentTarget.click();
                  },
                },
                h(
                  "td",
                  null,
                  h("b", null, o.fields.name || o.fields.phone || "—"),
                  h("small", null, [o.number, o.zone?.label].filter(Boolean).join(" · ")),
                ),
                h("td", { class: "x" }, o.lines.map((l) => `${l.q}× ${l.name}`).join(", ")),
                h("td", { class: "num" }, m(o.total)),
                h("td", null, statusSelect(o)),
                h("td", { class: "x" }, ui.date(o.at)),
              ),
              opened === o.number
                ? h("tr", { class: "open" }, h("td", { colspan: 5 }, details(o)))
                : null,
            ].filter(Boolean),
          ),
        ),
      ),
    );
  }
  const el = h(
    "div",
    { class: "page" },
    h(
      "div",
      { class: "wrap" },
      h(
        "div",
        { class: "hd" },
        h("h2", null, t("v.orders")),
        h("input", {
          class: "in",
          type: "search",
          style: { width: "210px" },
          placeholder: t("oo.search"),
          "aria-label": t("oo.search"),
          oninput: (e) => {
            query = e.target.value.toLowerCase();
            last = "";
            paint();
          },
        }),
        bt(t("oo.setup"), ui.setup, "", "price"),
        bt(
          t("a.export"),
          () =>
            ui.download(
              `${F.slug || "loja"}-encomendas.csv`,
              ordersCsv(all().map((o) => ({ ...o, status: t("so." + o.status) }))),
            ),
          "",
          "down",
        ),
      ),
      kpis,
      chips,
      list,
    ),
  );
  return {
    el,
    paint,
    again() {
      last = "";
      paint();
    },
  };
}
