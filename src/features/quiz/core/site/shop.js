// The shopping parts of a quiz: products, delivery, coupon, summary and the order document.
import { h, rich, pic, hole } from "./runtime.js";
import { cartOf, cleanCart, linePrice, money, splitList, sampleState } from "../shared/shop.js";
import { orderDoc, orderPdfData, customerLink } from "../shared/document.js";
import { makePdf } from "../shared/pdf.js";
import { interpolate } from "../shared/engine.js";
import { stripMarks } from "../shared/format.js";

const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const tag = (ctx, i) =>
  i.badge ? h("b", { class: "qz-tag" }, interpolate(i.badge, ctx.vars)) : null;
const prices = (ctx, i) =>
  h(
    "p",
    { class: "qz-pr" },
    h("b", null, money(i.price, ctx.funnel)),
    Number(i.old) > Number(i.price) ? [" ", h("s", null, money(i.old, ctx.funnel))] : null,
  );
const photo = (ctx, i) =>
  pic(ctx, i.image, stripMarks(i.name), "qz-ph2") ||
  hole(ctx, ctx.t("q.image")) ||
  h("span", { class: "qz-ph2" });

function stepper(ctx, b, i, line, least = 0) {
  const step = (d, label, sign) =>
    h(
      "button",
      {
        type: "button",
        "data-k": i.id + sign,
        "aria-label": `${label}: ${stripMarks(i.name)}`,
        "aria-disabled": String(d < 0 ? line.q <= least : line.q >= (Number(i.max) || 99)),
        onclick: () => {
          const q = line.q + d;
          if (q >= least && q <= (Number(i.max) || 99)) ctx.cart(b, i, { q }, i.id + sign);
        },
      },
      sign === "+" ? "+" : "−",
    );
  return h(
    "div",
    { class: "qz-qty" },
    step(-1, ctx.t("q.less"), "-"),
    h("output", { "aria-live": "polite" }, String(line.q)),
    step(1, ctx.t("q.more"), "+"),
  );
}
const variants = (ctx, b, i, line) =>
  [
    ["option1", "values1", "a"],
    ["option2", "values2", "b"],
  ].map(([label, list, key]) =>
    splitList(i[list]).length
      ? h(
          "div",
          {
            class: "qz-var",
            role: "radiogroup",
            "aria-label": `${i[label] || ctx.t("b.choice")}: ${stripMarks(i.name)}`,
          },
          h("span", null, i[label] || ""),
          h(
            "div",
            null,
            splitList(i[list]).map((v) =>
              h(
                "button",
                {
                  type: "button",
                  role: "radio",
                  "aria-checked": String(line?.[key] === v),
                  "data-k": i.id + key + v,
                  onclick: () => ctx.cart(b, i, { q: line?.q || 1, [key]: v }, i.id + key + v),
                },
                v,
              ),
            ),
          ),
        )
      : null,
  );
const tiers = (ctx, b, i, line) => {
  const list = (i.tiers || []).filter((x) => Number(x.q) > 1 && Number(x.price) > 0);
  if (!list.length) return null;
  return h(
    "div",
    { class: "qz-tiers", role: "radiogroup", "aria-label": ctx.t("q.howMany") },
    [{ q: 1, price: i.price }, ...list].map((x) => {
      const off = Math.round((1 - Number(x.price) / (Number(i.price) * x.q)) * 100);
      return h(
        "button",
        {
          type: "button",
          role: "radio",
          "aria-checked": String(line?.q === Number(x.q)),
          "data-k": i.id + "t" + x.q,
          onclick: () => ctx.cart(b, i, { q: Number(x.q) }, i.id + "t" + x.q),
        },
        off > 0 ? h("small", null, `−${off}%`) : null,
        h("b", null, `${x.q} ${ctx.t(Number(x.q) === 1 ? "q.unit" : "q.units")}`),
        h("span", null, money(x.price, ctx.funnel)),
      );
    }),
  );
};

const LAYOUT = {
  // One product in large, already chosen: the visitor only decides colour, size and quantity.
  single: (ctx, b, cart) =>
    b.props.items.map((i) => {
      const only = b.props.items.length === 1,
        line = cart[i.id] || (ctx.edit && only ? { q: 1 } : null);
      return h(
        "div",
        { class: "qz-one" },
        h("div", { class: "qz-shot" }, photo(ctx, i), tag(ctx, i)),
        h("h3", { html: rich(i.name, ctx.vars) }),
        i.text ? h("p", { class: "qz-ptx", html: rich(i.text, ctx.vars) }) : null,
        prices(ctx, i),
        tiers(ctx, b, i, line),
        variants(ctx, b, i, line),
        h(
          "div",
          { class: "qz-lineup" },
          line
            ? [
                stepper(ctx, b, i, line, only ? 1 : 0),
                h("strong", null, money(linePrice(i, line.q), ctx.funnel)),
              ]
            : h(
                "button",
                {
                  type: "button",
                  class: "qz-add",
                  "data-k": i.id + "+",
                  onclick: () => ctx.cart(b, i, { q: 1 }, i.id + "+"),
                },
                ctx.t("q.add"),
              ),
        ),
      );
    }),
  grid: (ctx, b, cart) =>
    h(
      "div",
      { class: "qz-shelf" },
      b.props.items.map((i) => {
        const line = cart[i.id];
        return h(
          "div",
          { class: "qz-prod" + (line ? " in" : "") },
          h("div", { class: "qz-shot" }, photo(ctx, i), tag(ctx, i)),
          h("h3", { html: rich(i.name, ctx.vars) }),
          i.text ? h("p", { class: "qz-ptx", html: rich(i.text, ctx.vars) }) : null,
          prices(ctx, i),
          line ? variants(ctx, b, i, line) : null,
          line
            ? stepper(ctx, b, i, line)
            : h(
                "button",
                {
                  type: "button",
                  class: "qz-add",
                  "data-k": i.id + "+",
                  onclick: () => ctx.cart(b, i, { q: 1 }, i.id + "+"),
                },
                ctx.t("q.add"),
              ),
        );
      }),
    ),
  rows: (ctx, b, cart, items = b.props.items) =>
    h(
      "div",
      { class: "qz-rows" },
      items.map((i) => {
        const line = cart[i.id];
        return h(
          "div",
          { class: "qz-row" + (line ? " in" : "") },
          h("div", { class: "qz-shot" }, photo(ctx, i)),
          h(
            "div",
            null,
            tag(ctx, i),
            h("h3", { html: rich(i.name, ctx.vars) }),
            i.text ? h("p", { class: "qz-ptx", html: rich(i.text, ctx.vars) }) : null,
            prices(ctx, i),
          ),
          line
            ? stepper(ctx, b, i, line)
            : h(
                "button",
                {
                  type: "button",
                  class: "qz-add",
                  "data-k": i.id + "+",
                  "aria-label": `${ctx.t("q.add")}: ${stripMarks(i.name)}`,
                  onclick: () => ctx.cart(b, i, { q: 1 }, i.id + "+"),
                },
                "+",
              ),
          line ? h("div", { class: "qz-more" }, variants(ctx, b, i, line)) : null,
        );
      }),
    ),
  // One card at a time: drag it to the side or use the buttons. At the end only what was kept is shown.
  swipe(ctx, b, cart) {
    const items = b.props.items,
      n = ctx.state.deck?.[b.id] || 0,
      i = items[n],
      next = items[n + 1];
    if (!i) {
      const kept = items.filter((x) => cart[x.id]);
      return [
        kept.length
          ? h("p", { class: "qz-help" }, ctx.t("q.kept"))
          : h("p", { class: "qz-help" }, ctx.t("q.keptNone")),
        kept.length ? LAYOUT.rows(ctx, b, cart, kept) : null,
        h(
          "button",
          { type: "button", class: "qz-link", onclick: () => ctx.deck(b, 0) },
          ctx.t("q.seeAgain"),
        ),
      ];
    }
    const face = (x) => [
      photo(ctx, x),
      tag(ctx, x),
      h(
        "div",
        { class: "qz-cap" },
        h("h3", { html: rich(x.name, ctx.vars) }),
        x.text ? h("p", { html: rich(x.text, ctx.vars) }) : null,
        prices(ctx, x),
      ),
    ];
    const yes = h("b", { class: "qz-yes" }, ctx.t("q.want")),
      no = h("b", { class: "qz-no" }, ctx.t("q.skip")),
      card = h("div", { class: "qz-swipe top" }, face(i), yes, no);
    let gone = false;
    const go = (want) => {
      if (gone || ctx.edit) return;
      gone = true;
      card.style.transition = "transform .28s ease-in,opacity .28s";
      card.style.transform = `translateX(${want ? 130 : -130}%) rotate(${want ? 14 : -14}deg)`;
      card.style.opacity = 0;
      const done = () => {
        if (want && !cart[i.id]) ctx.cart(b, i, { q: 1 });
        if (!want && cart[i.id]) ctx.cart(b, i, { q: 0 });
        ctx.deck(b, n + 1);
      };
      calm() ? done() : ctx.later(done, 260);
    };
    let x0 = null;
    const tilt = (d) => {
      card.style.transform = `translateX(${d}px) rotate(${d / 22}deg)`;
      yes.style.opacity = Math.min(1, Math.max(0, d / 90));
      no.style.opacity = Math.min(1, Math.max(0, -d / 90));
    };
    if (!ctx.edit) {
      card.addEventListener("pointerdown", (e) => {
        if (e.button) return;
        x0 = e.clientX;
        card.setPointerCapture(e.pointerId);
        card.style.transition = "none";
      });
      card.addEventListener("pointermove", (e) => {
        if (x0 !== null) tilt(e.clientX - x0);
      });
      const end = (e) => {
        if (x0 === null) return;
        const d = e.clientX - x0;
        x0 = null;
        if (e.type === "pointerup" && Math.abs(d) > 80) go(d > 0);
        else {
          card.style.transition = "transform .2s";
          tilt(0);
        }
      };
      card.addEventListener("pointerup", end);
      card.addEventListener("pointercancel", end);
    }
    return [
      h(
        "div",
        { class: "qz-deck" },
        next ? h("div", { class: "qz-swipe", "aria-hidden": "true" }, face(next)) : null,
        card,
      ),
      h(
        "div",
        { class: "qz-dec" },
        h("button", {
          type: "button",
          class: "n",
          "aria-label": ctx.t("q.skip"),
          "data-k": "no",
          onclick: () => go(false),
          html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
        }),
        h("span", null, `${n + 1} / ${items.length}`),
        h("button", {
          type: "button",
          class: "y",
          "aria-label": ctx.t("q.want"),
          "data-k": "yes",
          onclick: () => go(true),
          html: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.500C5 15.500 2.500 12 3 8.500 3.600 4.800 8.800 3.500 12 7.500c3.200-4 8.400-2.700 9 1 .5 3.500-2 7-9 12Z"/></svg>',
        }),
      ),
    ];
  },
};

function count(ctx, el, to) {
  // the total climbs to its value
  el.textContent = money(to, ctx.funnel);
  if (ctx.edit || calm()) return;
  const from = Date.now(),
    go = () => {
      const k = Math.min(1, (Date.now() - from) / 900);
      el.textContent = money(k < 1 ? Math.round(to * (1 - (1 - k) ** 3)) : to, ctx.funnel);
      if (k < 1) ctx.later(go, 30);
    };
  go();
}

export const SHOP_RENDER = {
  catalog(ctx, b) {
    const p = b.props,
      cart = cleanCart(b, ctx.state.answers[b.id]);
    return [
      p.question ? h("h2", { class: "qz-q", html: rich(p.question, ctx.vars) }) : null,
      h("div", { class: "qz-cat" }, (LAYOUT[p.layout] || LAYOUT.grid)(ctx, b, cart)),
    ];
  },
  delivery(ctx, b) {
    const p = b.props,
      now = ctx.state.answers[b.id],
      sub = ctx.edit ? 0 : cartOf(ctx.funnel, ctx.state).subtotal;
    return [
      p.question ? h("h2", { class: "qz-q", html: rich(p.question, ctx.vars) }) : null,
      h(
        "div",
        {
          class: "qz-opts",
          role: "radiogroup",
          "aria-label": stripMarks(p.question) || ctx.t("b.delivery"),
        },
        p.items.map((z) => {
          const free = Number(z.freeFrom) > 0,
            got = free && sub >= Number(z.freeFrom);
          return h(
            "button",
            {
              type: "button",
              class: "qz-o qz-zone",
              role: "radio",
              "aria-checked": String(now === z.id),
              onclick: () => ctx.pick(b, z.id),
            },
            h("i", { "aria-hidden": "true" }, "✓"),
            h(
              "span",
              null,
              h("b", { html: rich(z.label, ctx.vars) }),
              z.days ? h("small", null, z.days) : null,
              free && !got && !z.ask
                ? h(
                    "small",
                    null,
                    sub
                      ? `${ctx.t("q.missing")} ${money(Number(z.freeFrom) - sub, ctx.funnel)} ${ctx.t("q.forFree")}`
                      : `${ctx.t("q.freeFrom")} ${money(z.freeFrom, ctx.funnel)}`,
                  )
                : null,
            ),
            h(
              "strong",
              null,
              z.ask
                ? ctx.t("shop.ask")
                : got || !Number(z.fee)
                  ? ctx.t("shop.free")
                  : money(z.fee, ctx.funnel),
            ),
          );
        }),
      ),
    ];
  },
  coupon(ctx, b) {
    const k = ctx.state.coupon,
      c = k && cartOf(ctx.funnel, ctx.state),
      msg = h("p", { class: "qz-err", role: "alert" });
    if (k)
      return h(
        "div",
        { class: "qz-cup on", role: "status" },
        h(
          "span",
          null,
          h("b", null, k.code),
          h(
            "small",
            null,
            c.couponShort
              ? `${ctx.t("q.couponMin")} ${money(c.couponShort, ctx.funnel)}`
              : k.type === "delivery"
                ? ctx.t("q.couponDelivery")
                : `−${k.type === "percent" ? k.value + "%" : money(k.value, ctx.funnel)}`,
          ),
        ),
        h(
          "button",
          { type: "button", class: "qz-link", onclick: () => ctx.noCoupon() },
          ctx.t("q.couponOff"),
        ),
      );
    const box = h("input", {
        type: "text",
        autocomplete: "off",
        autocapitalize: "characters",
        spellcheck: "false",
        maxlength: 40,
        placeholder: ctx.t("q.couponPh"),
        "aria-label": stripMarks(b.props.text),
        onkeydown: (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            go();
          }
        },
      }),
      btn = h("button", { type: "button", onclick: () => go() }, ctx.t("q.apply"));
    const go = async () => {
      if (!box.value.trim() || btn.disabled) return;
      btn.disabled = true;
      const r = await ctx.coupon(box.value);
      btn.disabled = false;
      if (r?.error) {
        msg.textContent = ctx.t(
          "q.coupon-" +
            (["unknown", "expired", "used", "wait"].includes(r.error) ? r.error : "offline"),
        );
        box.focus();
      }
    };
    return [
      h("p", { class: "qz-cupt", html: rich(b.props.text, ctx.vars) }),
      h("div", { class: "qz-cup" }, box, btn),
      msg,
    ];
  },
  summary(ctx, b) {
    const p = b.props,
      F = ctx.funnel,
      c = cartOf(F, ctx.edit ? sampleState(F) : ctx.state),
      m = (n) => money(n, F),
      total = h("strong"),
      line = (l, v, cls) => h("div", { class: cls }, h("span", null, l), h("b", null, v));
    count(p.animate ? ctx : { ...ctx, edit: true }, total, c.total);
    const saved = c.saved + c.discount + c.feeSaved;
    return h(
      "div",
      { class: "qz-sum" },
      p.title ? h("h2", { html: rich(p.title, ctx.vars) }) : null,
      c.lines.length
        ? h(
            "ul",
            null,
            c.lines.map((l) =>
              h(
                "li",
                null,
                h("span", { class: "qz-mini" }, pic(ctx, l.image, "")),
                h(
                  "span",
                  null,
                  h("b", null, `${l.q}× ${l.name}`),
                  l.options ? h("small", null, l.options) : null,
                ),
                h("span", null, m(l.total)),
              ),
            ),
          )
        : h("p", { class: "qz-help" }, ctx.t("q.emptyCart")),
      h(
        "div",
        { class: "qz-tot" },
        line(ctx.t(c.saved ? "q.before" : "doc.subtotal"), m(c.subtotal + c.saved)),
        c.saved ? line(ctx.t("doc.discount"), "−" + m(c.saved), "off") : null,
        c.discount ? line(`${ctx.t("b.coupon")} ${c.coupon}`, "−" + m(c.discount), "off") : null,
        c.zone
          ? line(
              `${ctx.t("doc.fee")} · ${c.zone.label}`,
              c.zone.ask ? ctx.t("shop.ask") : c.fee ? m(c.fee) : ctx.t("shop.free"),
              c.fee || c.zone.ask ? "" : "off",
            )
          : null,
        h("div", { class: "big" }, h("span", null, ctx.t("doc.total")), total),
      ),
      saved > 0 ? h("p", { class: "qz-save" }, `${ctx.t("q.youSave")} ${m(saved)}`) : null,
      c.zone?.days ? h("p", { class: "qz-when" }, `${ctx.t("q.arrives")} ${c.zone.days}`) : null,
      p.note ? h("p", { class: "qz-note", html: rich(p.note, ctx.vars) }) : null,
    );
  },
  document(ctx, b) {
    const order = ctx.state.placed;
    if (!order && !ctx.edit) return null;
    const btn = h(
      "button",
      {
        type: "button",
        class: "qz-docb",
        onclick: () => {
          if (ctx.edit) return;
          const veil = h("div", {
              class: "qz-veil",
              role: "dialog",
              "aria-modal": "true",
              "aria-label": ctx.t("doc." + b.props.kind),
              onkeydown: (e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  close();
                }
              },
            }),
            close = () => {
              veil.remove();
              btn.focus();
            };
          veil.append(
            docPanel(ctx.funnel, order, b.props.kind, ctx.t, {
              close,
              saveFile: ctx.saveFile,
              customer: true,
              test: ctx.test,
              onWhatsApp: () => ctx.clicked?.(b, "whatsapp"),
            }),
          );
          btn.closest(".qz").append(veil);
          veil.querySelector("button").focus();
        },
      },
      h("span", {
        "aria-hidden": "true",
        html: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/></svg>',
      }),
      h(
        "span",
        null,
        h("b", { html: rich(b.props.text, ctx.vars) }),
        h("small", null, order ? order.number : ctx.t("doc." + b.props.kind)),
      ),
    );
    return btn;
  },
};

export const cartBar = (funnel, c, t) =>
  h(
    "div",
    { class: "qz-cart", role: "status" },
    h("span", {
      "aria-hidden": "true",
      html: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2.500l2 11h10l2-8H6.500"/><circle cx="9" cy="19" r="1.500"/><circle cx="16.500" cy="19" r="1.500"/></svg>',
    }),
    h("span", null, `${c.count} ${t(c.count === 1 ? "q.item" : "q.items")}`),
    h("b", null, money(c.subtotal, funnel)),
  );

// ---------------------------------------------------------------- the document window, used by the quiz and by the orders view
async function jpegLogo(src) {
  if (!/^(https:|data:image\/)/.test(src || "")) return null;
  try {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.src = src;
    await im.decode();
    const k = Math.min(1, 600 / Math.max(im.naturalWidth, im.naturalHeight)),
      c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(im.naturalWidth * k));
    c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(im, 0, 0, c.width, c.height);
    return {
      bytes: Uint8Array.from(atob(c.toDataURL("image/jpeg", 0.9).split(",")[1]), (q) =>
        q.charCodeAt(0),
      ),
      w: c.width,
      h: c.height,
    };
  } catch {
    return null;
  } // a logo that cannot be read leaves only the name
}
export async function orderPdf(funnel, order, kind, t) {
  return new File(
    [makePdf(orderPdfData(funnel, order, kind, t), await jpegLogo(funnel.theme.logo))],
    `${t("doc." + kind).replace(/\s+/g, "-")}-${order.number}.pdf`,
    { type: "application/pdf" },
  );
}

// o: { close, saveFile(file), customer (shows the button to the seller's WhatsApp), test }  saveFile lets the host decide how a file is saved
export function docPanel(funnel, order, kind, t, o = {}) {
  const frame = h("iframe", {
      title: `${t("doc." + kind)} ${order.number}`,
      srcdoc: orderDoc(funnel, order, kind, t),
      sandbox: "allow-same-origin allow-modals allow-popups allow-popups-to-escape-sandbox",
    }),
    note = h("p", { role: "status" }),
    ready = orderPdf(funnel, order, kind, t); // made at once: sharing must happen right after the tap
  let file = null;
  ready.then((f) => {
    file = f;
    if (navigator.canShare?.({ files: [f] })) share.hidden = false;
  });
  const save = async () => {
    const f = file || (await ready);
    if (o.saveFile) {
      note.textContent = (await o.saveFile(f)) || "";
      return;
    }
    const a = h("a", { href: URL.createObjectURL(f), download: f.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  };
  const share = h(
    "button",
    {
      type: "button",
      hidden: true,
      onclick: () => navigator.share({ files: [file], title: file.name }).catch(() => {}),
    },
    t("doc.share"),
  );
  const link = o.customer && customerLink(funnel, order, t),
    wa = link
      ? h(
          "a",
          {
            class: "wa",
            href: o.test ? null : link,
            role: o.test ? "button" : null,
            tabindex: 0,
            target: "_blank",
            rel: "noopener",
            onclick: () => {
              if (o.test) note.textContent = `${t("q.demo")}: WhatsApp`;
              o.onWhatsApp?.();
            },
          },
          t("doc.whatsapp"),
        )
      : null;
  return h(
    "div",
    { class: "qz-doc" },
    h(
      "div",
      { class: "qz-docbar" },
      wa,
      h("button", { type: "button", class: "go", onclick: save }, t("doc.pdf")),
      share,
      h(
        "button",
        {
          type: "button",
          onclick: () => {
            try {
              frame.contentWindow.focus();
              frame.contentWindow.print();
            } catch {
              save();
            }
          },
        },
        t("doc.print"),
      ),
      h(
        "button",
        { type: "button", class: "x", "aria-label": t("a.close"), onclick: o.close },
        "×",
      ),
    ),
    note,
    frame,
  );
}
