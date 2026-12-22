// Plays a quiz. The builder uses the same renderers, so what is edited is what gets published.
import {
  newState,
  computeVars,
  interpolate,
  visibleBlocks,
  resolveNext,
  goTo,
  goBack,
  problems,
  buildUrl,
  stepById,
  isChoice,
  uid,
  testRule,
} from "../shared/engine.js";
import { progress } from "../shared/flow.js";
import { parseVideo } from "../shared/video.js";
import { FONTS, migrate } from "../shared/schema.js";
import { artSvg, isArt, isPerson } from "../shared/art.js";
import { translator } from "../shared/i18n.js";
import { stripMarks } from "../shared/format.js";
import { NETWORKS, networkSign, socialUrl } from "../shared/social.js";
import { connectPlayer, playerUrl } from "./players.js";
import { QUIZ_CSS } from "./style.js";
import { SHOP_RENDER, cartBar } from "./shop.js";
import {
  cartOf,
  cleanCart,
  findCoupon,
  hasShop,
  makeOrder,
  orderNumber,
  shopWords,
  splitList,
} from "../shared/shop.js";
export { QUIZ_CSS };

const SVG = "http://www.w3.org/2000/svg";
export function h(tag, attrs, ...kids) {
  const svg = [
    "svg",
    "path",
    "circle",
    "line",
    "text",
    "g",
    "defs",
    "linearGradient",
    "stop",
    "rect",
  ].includes(tag);
  const el = svg ? document.createElementNS(SVG, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html")
      el.innerHTML = v; // only ever receives rich() output or fixed icons
    else if (k === "style" && typeof v === "object")
      for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (["value", "checked", "muted", "inert"].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity))
    if (kid !== null && kid !== undefined && kid !== false)
      el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}

const esc = (s) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const COLORS = {
  green: "#14854a",
  verde: "#14854a",
  red: "#cc2b2b",
  vermelho: "#cc2b2b",
  blue: "#1f5fd6",
  azul: "#1f5fd6",
  orange: "#c65a00",
  laranja: "#c65a00",
  pink: "#c4267a",
  rosa: "#c4267a",
};
const MARKS = {
  yellow: "#ffd93b",
  amarelo: "#ffd93b",
  green: "#a8efc0",
  verde: "#a8efc0",
  pink: "#ffc2dd",
  rosa: "#ffc2dd",
  blue: "#bcd6ff",
  azul: "#bcd6ff",
};
// Everything is escaped first; only these marks become tags.
export const rich = (text, vars = {}) =>
  esc(interpolate(text, vars))
    .replace(/\[\[([\p{L}]+|#[0-9a-f]{3,6}):([^\]]+)\]\]/giu, (m, c, x) => {
      const k =
        c[0] === "#"
          ? c
          : c.toLowerCase() === "brand"
            ? "var(--qz-primary)"
            : COLORS[c.toLowerCase()];
      return k ? `<span style="color:${k}">${x}</span>` : x;
    })
    .replace(/\*\*(.+?)\*\*/gs, "<strong>$1</strong>")
    .replace(/__(.+?)__/gs, "<u>$1</u>")
    .replace(/==(?:([\p{L}]+|#[0-9a-f]{6}|#[0-9a-f]{3}):)?(.+?)==/gisu, (m, c, x) =>
      c?.[0] === "#"
        ? `<mark style="--m:${c};color:${readable(c.length === 4 ? c.replace(/\w/g, "$&$&") : c)}">${x}</mark>`
        : c?.toLowerCase() === "brand"
          ? `<mark style="--m:var(--qz-primary);color:var(--qz-on)">${x}</mark>`
          : c && MARKS[c.toLowerCase()]
            ? `<mark style="--m:${MARKS[c.toLowerCase()]};color:#14161c">${x}</mark>`
            : `<mark>${c ? c + ":" : ""}${x}</mark>`,
    )
    .replace(/~~(.+?)~~/gs, "<s>$1</s>")
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/\n/g, "<br>");

export function applyTheme(el, theme) {
  const set = (k, v) => el.style.setProperty("--qz-" + k, v);
  set("primary", theme.primary);
  set("on", theme.onPrimary);
  set("bg", theme.bg);
  set("text", theme.text);
  set("surface", theme.surface);
  el.dataset.cards = theme.cards || "flat";
  el.dataset.motion = theme.motion || "slide";
  set("radius", theme.radius);
  set("width", theme.width);
  set("font", FONTS[theme.font] || FONTS.system);
}

// Black or white text, whichever reads better on the chosen colour.
const readable = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }),
    L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (L + 0.05) >= 3 ? "#ffffff" : "#14161c";
};
const safeImage = (src) =>
  /^(https?:|data:image\/|blob:|\/|assets\/)/i.test(src || "") ? src : "";
const percent = (v) =>
  Math.max(
    0,
    Math.min(
      100,
      Number(
        String(v)
          .replace(/[^\d.,-]/g, "")
          .replace(",", "."),
      ) || 0,
    ),
  );

// ctx: { t, vars, state, edit, answer(id, value), field(name, value), press(block), choose(block, option), watch(seconds, percent, ended), storageKey, later(fn, ms), resolveVideo }
export const pic = (ctx, src, alt, cls = "") =>
  isArt(src)
    ? h("span", {
        class: `${cls} qz-art${isPerson(src.split(":")[1]) ? "" : " ob"}`,
        role: alt ? "img" : null,
        "aria-label": alt || null,
        html: artSvg(src),
      })
    : safeImage(src)
      ? h("img", { src, alt: alt || "", class: cls, loading: ctx.edit ? null : "lazy" })
      : null;
export const hole = (ctx, words) => (ctx.edit ? h("div", { class: "qz-ph" }, words) : null);

function videoEl(ctx, p, tall) {
  if (!p.src) return hole(ctx, ctx.t("q.video"));
  const v = ctx.resolveVideo(p.src);
  if (!v) return hole(ctx, ctx.t("p.badVideo"));
  // Extension point, added by this host: the app's own player, when it brought one.
  if (ctx.renderVideo) {
    const own = ctx.renderVideo(ctx, p, v, tall);
    if (own) return own;
  }
  const box = h("div", { class: "qz-v" + (tall ? " tall" : "") }),
    poster = safeImage(p.poster || v.poster);
  // Browsers only let a video start by itself without sound, so it starts muted with a large "tap to listen".
  const cover = (sound) => {
    const el = h(
      "button",
      {
        type: "button",
        class: "qz-snd",
        onclick: () => {
          el.remove();
          sound();
        },
      },
      h("b", null, ctx.t("q.started")),
      h("span", {
        html: '<svg viewBox="0 0 48 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12v8h6l8 7V5l-8 7z" fill="currentColor"/><path class="w1" d="M27 11c2 3 2 7 0 10"/><path class="w2" d="M32 8c4 5 4 11 0 16"/><path class="w3" d="M37 5c6 7 6 15 0 22"/><path d="M4 3l38 26"/></svg>',
      }),
      h("b", null, ctx.t("q.listen")),
    );
    box.append(el);
    return el;
  };
  if (v.kind === "file") {
    const el = h("video", {
      src: v.src,
      controls: !p.hideBar || !p.autoplay,
      playsinline: true,
      preload: "metadata",
      poster: poster || null,
      muted: !!p.autoplay && !ctx.edit,
    });
    el.addEventListener("timeupdate", () =>
      ctx.watch(el.currentTime, el.duration ? (el.currentTime / el.duration) * 100 : 0, false),
    );
    el.addEventListener("ended", () => ctx.watch(el.duration, 100, true));
    box.append(el);
    if (p.hideBar && p.autoplay)
      el.addEventListener("click", () => (el.paused ? el.play() : el.pause()));
    if (p.autoplay && ctx.edit) cover(() => {});
    else if (p.autoplay) {
      cover(() => {
        el.muted = false;
        el.volume = 1;
        el.currentTime = 0;
        el.play();
      });
      el.play()?.catch(() => {
        el.controls = true;
      });
    }
    return box;
  }
  const frame = h("iframe", {
    src: ctx.edit ? null : playerUrl(v, p),
    title: ctx.t("b.video"),
    allow: "autoplay; encrypted-media; fullscreen; picture-in-picture",
    allowfullscreen: true,
    referrerpolicy: "strict-origin-when-cross-origin",
  });
  box.append(frame);
  if (ctx.edit) {
    box.append(
      poster
        ? h("img", { src: poster, alt: "", class: "qz-cv" })
        : h(
            "div",
            { class: "qz-cv" },
            { youtube: "YouTube", vimeo: "Vimeo", own: "VSL" }[v.provider] || "Video",
          ),
    );
    if (p.autoplay && v.provider !== "embed") cover(() => {});
    return box;
  }
  if (v.origin) {
    // The app's own VSL player reports { type: 'vsl:time', seconds, percent, ended } and may show its own "tap to listen".
    ctx.listen((e) => {
      if (ctx.ownFrame(e.source) && e.origin === v.origin && e.data?.type === "vsl:time")
        ctx.watch(Number(e.data.seconds) || 0, percent(e.data.percent), !!e.data.ended);
    });
    return box;
  }
  const known = connectPlayer(v, frame, {
    time: ctx.watch,
    unknown: ctx.clock,
    alive: () => frame.isConnected,
  });
  if (p.autoplay)
    known.then((player) => {
      if (player && frame.isConnected) cover(() => player.sound());
    });
  return box;
}

function options(ctx, b) {
  const p = b.props,
    chosen = [].concat(ctx.state.answers[b.id] ?? []);
  return h(
    "div",
    {
      class: "qz-opts",
      "data-l": p.layout,
      role: p.multiple ? "group" : "radiogroup",
      "aria-label": stripMarks(interpolate(p.question || p.name || ctx.t("b.choice"), ctx.vars)),
    },
    p.options.map((o) => {
      const on = chosen.includes(o.id);
      const media =
        p.layout === "cards"
          ? pic(ctx, o.image, "", "qz-pic") ||
            h("div", { class: "qz-pic no", "aria-hidden": "true" }, o.emoji || "")
          : o.image
            ? pic(ctx, o.image, "")
            : o.emoji
              ? h("em", { "aria-hidden": "true" }, o.emoji)
              : null;
      return h(
        "button",
        {
          type: "button",
          class: "qz-o",
          role: p.multiple ? "checkbox" : "radio",
          "aria-checked": String(on),
          "data-o": o.id,
          onclick: () => ctx.choose(b, o),
        },
        media,
        p.marker ? h("i", { "aria-hidden": "true" }, "✓") : null,
        h("span", { html: rich(o.label, ctx.vars) }),
      );
    }),
  );
}
const ask = (ctx, p) => [
  p.question ? h("h2", { class: "qz-q", html: rich(p.question, ctx.vars) }) : null,
  p.help ? h("p", { class: "qz-help", html: rich(p.help, ctx.vars) }) : null,
];

// Text effects. The whole text is in the page from the start, so screen readers and slow phones lose nothing.
function words(ctx, b, tag, cls) {
  const p = b.props,
    html = rich(p.text, ctx.vars),
    el = h(tag, {
      class: cls + (p.effect ? " fx-" + p.effect : ""),
      "data-s": p.size,
      style: { "text-align": p.align },
      html,
    });
  if (ctx.edit || !p.effect || matchMedia("(prefers-reduced-motion:reduce)").matches) return el;
  if (p.effect === "party")
    for (let i = 0; i < 34; i++)
      el.append(
        h("i", {
          class: "cf",
          "aria-hidden": "true",
          style: {
            "--x": `${(Math.random() - 0.5) * 380}px`,
            "--y": `${120 + Math.random() * 260}px`,
            "--r": `${Math.random() * 900 - 450}deg`,
            "animation-delay": `${Math.random() * 0.25}s`,
            background: ["var(--qz-primary)", "#ffd93b", "#2fb980", "#ff5d8f", "#4aa8ff"][i % 5],
          },
        }),
      );
  if (p.effect === "lines")
    el.innerHTML = html
      .split("<br>")
      .map(
        (x, i) => `<span class="ln" style="animation-delay:${i * 0.55}s">${x || "&nbsp;"}</span>`,
      )
      .join("");
  if (p.effect === "typing") {
    let n = 0;
    const walk = (node) => {
      for (const c of [...node.childNodes])
        if (c.nodeType === 3)
          c.replaceWith(
            ...[...c.data].map((ch) =>
              h("span", { class: "ch", style: { "animation-delay": n++ * 0.035 + "s" } }, ch),
            ),
          );
        else walk(c);
    };
    el.setAttribute("aria-label", el.textContent);
    walk(el);
  }
  return el;
}

export const RENDER = {
  ...SHOP_RENDER,
  choice: (ctx, b) => [ask(ctx, b.props), options(ctx, b)],
  videoChoice(ctx, b) {
    const box = h(
      "div",
      { hidden: !ctx.edit && Number(b.props.showAt) > 0 },
      ask(ctx, b.props),
      options(ctx, b),
    );
    ctx.onWatch((s, _p, ended) => {
      if (s >= Number(b.props.showAt) || ended) box.hidden = false;
      if (ended && b.props.fallback && ctx.state.answers[b.id] === undefined)
        ctx.leave(b.props.fallback, b);
    });
    return [videoEl(ctx, b.props, b.props.vertical), box];
  },
  scale(ctx, b) {
    const p = b.props,
      lo = Number(p.min),
      hi = Math.min(Number(p.max), lo + 10),
      now = ctx.state.answers[b.id],
      stars = p.style === "stars";
    const row = h("div", {
      class: "qz-sc" + (stars ? " stars" : ""),
      role: "radiogroup",
      "aria-label": stripMarks(p.question),
    });
    for (let n = lo; n <= hi; n++)
      row.append(
        h(
          "button",
          {
            type: "button",
            role: "radio",
            "aria-checked": String(now === n),
            "aria-label": String(n),
            class: stars && now >= n ? "on" : null,
            onclick: () => ctx.answer(b, n),
          },
          stars ? "★" : String(n),
        ),
      );
    return [
      ask(ctx, p),
      row,
      p.low || p.high
        ? h("div", { class: "qz-ends" }, h("span", null, p.low), h("span", null, p.high))
        : null,
    ];
  },
  slider(ctx, b) {
    const p = b.props,
      v = ctx.state.answers[b.id] ?? p.start,
      out = h("output", null, `${v} ${p.unit}`);
    return [
      ask(ctx, p),
      h(
        "div",
        { class: "qz-r" },
        out,
        h("input", {
          type: "range",
          min: p.min,
          max: p.max,
          step: p.step || 1,
          value: v,
          "aria-label": stripMarks(p.question),
          oninput: (e) => {
            out.textContent = `${e.target.value} ${p.unit}`;
          },
          onchange: (e) => ctx.answer(b, Number(e.target.value), true),
        }),
      ),
    ];
  },
  form(ctx, b) {
    const type = { email: "email", phone: "tel", number: "number", date: "date" },
      auto = { email: "email", phone: "tel", text: "on" };
    return h(
      "div",
      { class: "qz-f" },
      b.props.fields.map((f) =>
        h(
          "label",
          null,
          h("span", null, f.label + (f.required ? " *" : "")),
          h(f.kind === "textarea" ? "textarea" : "input", {
            type: f.kind === "textarea" ? null : type[f.kind] || "text",
            name: f.name,
            autocomplete: f.name === "name" ? "name" : auto[f.kind] || "off",
            placeholder: f.kind === "phone" ? "+244 …" : null,
            value: ctx.state.fields[f.name] ?? "",
            "aria-required": String(!!f.required),
            oninput: (e) => ctx.field(f.name, e.target.value),
          }),
          h("p", { class: "qz-err", "data-f": f.name, role: "alert" }),
        ),
      ),
      b.props.consentText
        ? h(
            "div",
            null,
            h(
              "label",
              { class: "qz-c" },
              h("input", {
                type: "checkbox",
                checked: !!ctx.state.fields.consent,
                onchange: (e) => ctx.field("consent", e.target.checked),
              }),
              h("span", { html: rich(b.props.consentText, ctx.vars) }),
            ),
            h("p", { class: "qz-err", "data-f": "consent", role: "alert" }),
          )
        : null,
    );
  },
  heading: (ctx, b) => words(ctx, b, "h1", "qz-h"),
  text: (ctx, b) => words(ctx, b, "p", "qz-t"),
  image: (ctx, b) => {
    const i = pic(ctx, b.props.src, b.props.alt, "qz-m");
    if (i && !isArt(b.props.src) && b.props.ratio !== "auto") i.style.aspectRatio = b.props.ratio;
    return i || hole(ctx, ctx.t("q.image"));
  },
  video: (ctx, b) => videoEl(ctx, b.props, b.props.vertical),
  audio: (ctx, b) =>
    h(
      "div",
      { class: "qz-card" },
      h("p", null, h("strong", null, b.props.title)),
      /^https:\/\//.test(b.props.src)
        ? h("audio", {
            src: b.props.src,
            controls: true,
            preload: "none",
            style: { width: "100%", "margin-top": "8px" },
          })
        : hole(ctx, ctx.t("f.src")),
    ),
  alert: (ctx, b) =>
    h(
      "div",
      {
        class: "qz-a",
        style: {
          "--k": { info: "#1f5fd6", success: "#14854a", warning: "#d18a00", danger: "#cc2b2b" }[
            b.props.tone
          ],
        },
      },
      h("p", { html: rich(b.props.text, ctx.vars) }),
    ),
  carousel(ctx, b) {
    const row = h(
      "div",
      { class: "qz-car", tabindex: 0, role: "group", "aria-label": ctx.t("b.carousel") },
      b.props.slides.map((s) =>
        h(
          "figure",
          null,
          pic(ctx, s.image, s.text, "qz-m") || hole(ctx, ctx.t("q.image")),
          s.text ? h("figcaption", null, interpolate(s.text, ctx.vars)) : null,
        ),
      ),
    );
    const every = Number(b.props.auto) * 1000;
    if (every && !ctx.edit && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
      let held = false;
      for (const e of ["pointerdown", "focusin", "mouseenter"])
        row.addEventListener(e, () => {
          held = true;
        });
      const move = () => {
        if (!held) {
          const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 8;
          row.scrollTo({
            left: end ? 0 : row.scrollLeft + row.clientWidth * 0.88,
            behavior: "smooth",
          });
        }
        ctx.later(move, every);
      };
      ctx.later(move, every);
    }
    return row;
  },
  space: (ctx, b) =>
    h("div", {
      style: {
        height: b.props.height + "px",
        ...(b.props.line
          ? {
              background:
                "linear-gradient(color-mix(in srgb,var(--qz-text) 18%,transparent),color-mix(in srgb,var(--qz-text) 18%,transparent)) center/100% 1px no-repeat",
            }
          : {}),
      },
    }),
  benefits: (ctx, b) =>
    h(
      "ul",
      { class: "qz-li" },
      b.props.items.map((i) =>
        h(
          "li",
          null,
          h("b", { "aria-hidden": "true" }, b.props.icon),
          h("span", { html: rich(i.text, ctx.vars) }),
        ),
      ),
    ),
  testimonials: (ctx, b) =>
    b.props.items
      .filter((i) => i.text || ctx.edit)
      .map((i) =>
        h(
          "div",
          { class: "qz-card" },
          h(
            "div",
            { class: "qz-who" },
            pic(ctx, i.photo, i.name),
            h(
              "div",
              null,
              i.name || "…",
              Number(i.stars)
                ? h(
                    "small",
                    { "aria-label": i.stars + "/5" },
                    "★".repeat(Math.min(5, Number(i.stars))),
                  )
                : null,
            ),
          ),
          h("p", null, i.text || "…"),
        ),
      ),
  beforeAfter(ctx, b) {
    if (!safeImage(b.props.before) || !safeImage(b.props.after))
      return hole(ctx, ctx.t("b.beforeAfter"));
    const box = h(
      "div",
      { class: "qz-ba" },
      pic(ctx, b.props.before, b.props.labelBefore),
      pic(ctx, b.props.after, b.props.labelAfter),
      h("span", null, b.props.labelBefore),
      h("span", null, b.props.labelAfter),
    );
    box.append(
      h("input", {
        type: "range",
        min: 0,
        max: 100,
        value: 50,
        "aria-label": ctx.t("b.beforeAfter"),
        oninput: (e) => box.style.setProperty("--x", e.target.value + "%"),
      }),
    );
    return box;
  },
  price: (ctx, b) => {
    const p = b.props,
      x = (s) => interpolate(s, ctx.vars);
    return h(
      "div",
      { class: "qz-card qz-price" + (p.highlight ? " hi" : "") },
      p.ribbon ? h("header", null, x(p.ribbon)) : null,
      h(
        "div",
        null,
        h("p", null, h("b", null, x(p.title))),
        p.old ? h("s", null, `${x(p.old)} ${p.currency}`) : null,
        h("strong", null, x(p.price), " ", h("small", null, p.currency)),
        p.note ? h("p", null, x(p.note)) : null,
      ),
    );
  },
  timer(ctx, b) {
    const p = b.props,
      box = h("div", { class: "qz-tm", role: "timer" });
    // The visitor's deadline is kept, so reloading the page does not start it again.
    const end =
      p.mode === "date" ? Date.parse(p.until) || 0 : ctx.deadline(b.id, Number(p.minutes) * 60_000);
    const draw = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      if (!s) {
        box.replaceChildren(h("p", null, h("strong", null, p.expired)));
        return;
      }
      const parts = [
        [Math.floor(s / 86400), "q.day"],
        [Math.floor(s / 3600) % 24, "q.hour"],
        [Math.floor(s / 60) % 60, "q.min"],
        [s % 60, "q.sec"],
      ].filter(([n, k], i) => i > 1 || n || (k === "q.hour" && s > 86400));
      box.replaceChildren(
        h("p", null, p.text),
        h(
          "div",
          null,
          parts.map(([n, k]) =>
            h("b", null, String(n).padStart(2, "0"), h("small", null, ctx.t(k))),
          ),
        ),
      );
      if (!ctx.edit) ctx.later(draw, 1000);
    };
    draw();
    return box;
  },
  faq: (ctx, b) =>
    b.props.items.map((i) =>
      h(
        "details",
        { class: "qz-faq" },
        h("summary", null, i.q),
        h("p", { html: rich(i.a, ctx.vars) }),
      ),
    ),
  // Each line waits, then turns like something being worked out, and gets its tick only when it is done.
  loading(ctx, b) {
    const p = b.props,
      n = p.items.length,
      ring = p.style === "ring",
      route = p.style === "route",
      still = 0.62;
    const fill = h("i"),
      num = h("b", { class: "qz-num" }),
      dial = h("circle", {
        cx: 60,
        cy: 60,
        r: 52,
        class: "on",
        pathLength: 100,
        "stroke-dasharray": "0 100",
      });
    const van = h("g", { class: "van", html: "" }),
      line = h("path", { class: "on", d: ROAD, pathLength: 100, "stroke-dasharray": "0 100" });
    van.innerHTML = VAN;
    const list = p.items.map((i) => {
      const pc = h("small"),
        li = h(
          "li",
          { class: "wait" },
          h("span", {
            class: "qz-dot",
            "aria-hidden": "true",
            html: '<svg viewBox="0 0 24 24"><circle class="tr" cx="12" cy="12" r="10"/><circle class="sp" cx="12" cy="12" r="10"/><circle class="bg" cx="12" cy="12" r="12"/><path d="m7 12.500 3.400 3.400L17 9"/></svg>',
          }),
          h("span", { html: rich(i.text, ctx.vars) }),
          pc,
        );
      return { li, pc };
    });
    const box = h(
      "div",
      {
        class: "qz-ld" + (ring || route ? " ring" : "") + (p.check === "brand" ? " brand" : ""),
        role: "status",
      },
      route
        ? [
            h(
              "div",
              { class: "qz-map" },
              h(
                "svg",
                { viewBox: "0 0 320 170", "aria-hidden": "true" },
                MAP(),
                h("path", { d: ROAD }),
                line,
                van,
              ),
            ),
            h("p", { class: "qz-ldt" }, h("span", { html: rich(p.text, ctx.vars) }), " ", num),
          ]
        : ring
          ? [
              h(
                "div",
                { class: "qz-dial" },
                h(
                  "svg",
                  { viewBox: "0 0 120 120", "aria-hidden": "true" },
                  h("circle", { cx: 60, cy: 60, r: 52 }),
                  dial,
                  h("path", { d: "m40 62 14 14 27-30", class: "ok", pathLength: 100 }),
                ),
                num,
              ),
              h("p", { class: "qz-ldt", html: rich(p.text, ctx.vars) }),
            ]
          : [
              h("header", null, h("span", { html: rich(p.text, ctx.vars) }), num),
              h("div", { class: "qz-bar" }, fill),
            ],
      n
        ? h(
            "ul",
            null,
            list.map((x) => x.li),
          )
        : null,
    );
    const show = (k) => {
      const pc = Math.round(k * 100);
      num.textContent = pc + "%";
      fill.style.width = pc + "%";
      dial.setAttribute("stroke-dasharray", `${k * 100} 100`);
      if (route) {
        const e = k * k * (3 - 2 * k),
          [x, y] = road(e);
        line.setAttribute("stroke-dasharray", `${e * 100} 100`);
        van.setAttribute("transform", `translate(${x} ${y})`);
      }
      box.classList.toggle("done", k >= 1);
      list.forEach(({ li, pc: el }, i) => {
        const own = Math.max(0, Math.min(1, k * n - i)),
          state = own >= 1 ? "ok" : own > 0 || (i === 0 && k > 0) ? "run" : "wait";
        if (!li.classList.contains(state)) li.className = state;
        el.textContent = state === "run" ? Math.round(own * 100) + "%" : "";
      });
    };
    if (ctx.edit) {
      show(still);
      return box;
    }
    show(0);
    const start = Date.now(),
      ms = Math.max(600, Number(p.seconds) * 1000);
    const tick = () => {
      const k = Math.min(1, (Date.now() - start) / ms);
      show(k);
      if (k < 1) ctx.later(tick, 60);
      else if (p.advance) ctx.later(() => ctx.leave(null, b), 800);
    }; // time to see the last tick
    ctx.later(tick, 60);
    return box;
  },
  chart(ctx, b) {
    const p = b.props,
      val = (s) => percent(interpolate(s, ctx.vars));
    if (p.style === "bars")
      return h(
        "div",
        { class: "qz-br" },
        p.items.map((i) =>
          h(
            "div",
            null,
            h("span", null, interpolate(i.label, ctx.vars)),
            h("b", null, val(i.value) + "%"),
            h(
              "div",
              { class: "qz-bar", style: { "grid-column": "1/-1" } },
              h("i", { style: { width: val(i.value) + "%" } }),
            ),
          ),
        ),
      );
    if (p.style === "donut") {
      const total = p.items.reduce((a, i) => a + val(i.value), 0) || 1,
        tints = [100, 62, 38, 22];
      let at = 0;
      return h(
        "div",
        {
          class: "qz-ch",
          style: {
            display: "grid",
            "grid-template-columns": "40% 1fr",
            gap: "18px",
            "align-items": "center",
          },
        },
        h(
          "svg",
          { viewBox: "0 0 42 42", "aria-hidden": "true" },
          p.items.map((i, n) => {
            const s = (val(i.value) / total) * 100,
              c = h("circle", {
                cx: 21,
                cy: 21,
                r: 15.9,
                fill: "none",
                "stroke-width": 8,
                "stroke-dasharray": `${s} ${100 - s}`,
                "stroke-dashoffset": 25 - at,
                style: {
                  stroke: `color-mix(in srgb,var(--qz-primary) ${tints[n % 4]}%,var(--qz-bg))`,
                },
              });
            at += s;
            return c;
          }),
        ),
        h(
          "ul",
          { class: "qz-li" },
          p.items.map((i, n) =>
            h(
              "li",
              null,
              h(
                "b",
                {
                  style: {
                    color: `color-mix(in srgb,var(--qz-primary) ${tints[n % 4]}%,var(--qz-bg))`,
                  },
                },
                "●",
              ),
              h(
                "span",
                null,
                interpolate(i.label, ctx.vars) + " ",
                h("strong", null, Math.round((val(i.value) / total) * 100) + "%"),
              ),
            ),
          ),
        ),
      );
    }
    const v = ctx.edit && /\{\{/.test(p.value) ? 45 : val(p.value),
      X = (n) => 14 + n * 3.32,
      Y = (n) => 150 - 118 * (n / 100) ** 1.6,
      id = "g" + b.id;
    const pts = Array.from(
        { length: 41 },
        (_, i) => `${X(i * 2.5).toFixed(1)} ${Y(i * 2.5).toFixed(1)}`,
      ).join("L"),
      lx = Math.max(34, Math.min(326, X(v)));
    return h(
      "div",
      { class: "qz-ch" },
      h(
        "svg",
        { viewBox: "0 0 360 178", role: "img", "aria-label": `${p.you}: ${v}%` },
        h(
          "defs",
          null,
          h(
            "linearGradient",
            { id },
            h("stop", { offset: 0, "stop-color": "#d43a2f" }),
            h("stop", { offset: 0.5, "stop-color": "#e8b100" }),
            h("stop", { offset: 1, "stop-color": "#1f9d55" }),
          ),
        ),
        h("path", { d: `M${pts}L346 154L14 154Z`, fill: `url(#${id})`, opacity: 0.22 }),
        h("path", {
          d: "M" + pts,
          fill: "none",
          stroke: `url(#${id})`,
          "stroke-width": 5,
          "stroke-linecap": "round",
        }),
        h("circle", {
          cx: X(v),
          cy: Y(v),
          r: 9,
          fill: "#fff",
          stroke: "#14161c",
          "stroke-width": 5,
        }),
        h("rect", { x: lx - 32, y: Y(v) - 42, width: 64, height: 24, rx: 7, fill: "#14161c" }),
        h("text", { x: lx, y: Y(v) - 25, "text-anchor": "middle", style: { fill: "#fff" } }, p.you),
        h("text", { x: 14, y: 174 }, p.left),
        h("text", { x: 346, y: 174, "text-anchor": "end" }, p.right),
      ),
    );
  },
  level: (ctx, b) => {
    const v =
      ctx.edit && /\{\{/.test(b.props.value) ? 60 : percent(interpolate(b.props.value, ctx.vars));
    return h(
      "div",
      { class: "qz-lv" },
      h("p", null, h("strong", null, interpolate(b.props.title, ctx.vars) + " "), v + "%"),
      h(
        "div",
        { class: "qz-track", role: "img", "aria-label": v + "%" },
        h("i", { style: { left: `clamp(13px,${v}%,calc(100% - 13px))` } }),
      ),
      h("div", { class: "qz-ends" }, h("span", null, b.props.low), h("span", null, b.props.high)),
    );
  },
  metrics: (ctx, b) =>
    h(
      "div",
      { class: "qz-mt" },
      b.props.items.map((i) =>
        h(
          "div",
          null,
          h("b", null, interpolate(i.value, ctx.vars)),
          interpolate(i.label, ctx.vars),
        ),
      ),
    ),
  button: (ctx, b) => {
    const p = b.props;
    return h(
      "button",
      {
        type: "button",
        class: `qz-btn lk-${p.look || "solid"}${p.effect ? " ef-" + p.effect : ""}${p.size === "l" ? " big" : ""}`,
        style: /^#[0-9a-f]{6}$/i.test(p.color)
          ? { "--qz-primary": p.color, "--qz-on": readable(p.color) }
          : null,
        "data-go": "",
        onclick: () => ctx.press(b),
      },
      h(
        "span",
        null,
        h("span", { html: rich(p.text, ctx.vars) }),
        p.arrow
          ? h("i", {
              "aria-hidden": "true",
              html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
            })
          : null,
      ),
      p.sub ? h("small", { html: rich(p.sub, ctx.vars) }) : null,
    );
  },
  social: (ctx, b) => {
    const p = b.props,
      items = p.items.filter((i) => ctx.edit || socialUrl(i.network, i.link));
    return [
      p.title
        ? h(
            "p",
            { class: "qz-help", style: { "margin-bottom": "10px" } },
            interpolate(p.title, ctx.vars),
          )
        : null,
      h(
        "div",
        { class: `qz-soc st-${p.style}${p.names ? "" : " no"}` },
        items.map((i) => {
          const n = NETWORKS[i.network] || NETWORKS.site;
          return h(
            "a",
            {
              href: ctx.edit || ctx.test ? null : socialUrl(i.network, i.link),
              target: "_blank",
              rel: "noopener",
              "aria-label": n.name,
              style: { "--n": n.color },
              onclick: () => ctx.social?.(b, i.network),
            },
            h(
              "span",
              null,
              safeImage(i.badge)
                ? h("img", { src: i.badge, alt: "" })
                : h("span", { html: networkSign(i.network) }),
            ),
            p.names ? h("b", null, n.name) : null,
          );
        }),
      ),
    ];
  },
  // The owner's own code runs in a frame without access to the quiz, its answers or its cookies.
  code: (ctx, b) =>
    b.props.html && !ctx.edit
      ? h("iframe", {
          sandbox: "allow-scripts allow-popups allow-forms",
          srcdoc: b.props.html,
          title: ctx.t("b.code"),
          style: { width: "100%", height: (Number(b.props.height) || 200) + "px", border: 0 },
        })
      : hole(ctx, "</>"),
};

// The delivery route: a street map with a van that drives from the shop to the customer.
const P4 = [
    [38, 122],
    [120, 10],
    [180, 200],
    [282, 56],
  ],
  ROAD = `M${P4[0]}C${P4[1]} ${P4[2]} ${P4[3]}`;
const road = (k) =>
  [0, 1].map(
    (i) =>
      (1 - k) ** 3 * P4[0][i] +
      3 * (1 - k) ** 2 * k * P4[1][i] +
      3 * (1 - k) * k * k * P4[2][i] +
      k ** 3 * P4[3][i],
  );
const VAN =
  '<g transform="translate(-19 -26)"><rect x="0" y="4" width="25" height="18" rx="3" class="vb"/><path d="M25 9h8l6 7v6H25z" class="vc"/><path d="M28 11.500h4l3.500 4.500H28z" fill="#dff0ff"/><circle cx="8" cy="23" r="4.500" fill="#14161c"/><circle cx="31" cy="23" r="4.500" fill="#14161c"/><circle cx="8" cy="23" r="1.600" fill="#fff"/><circle cx="31" cy="23" r="1.600" fill="#fff"/></g>';
const MAP = () => {
  const g = h("g", { class: "st" });
  g.innerHTML =
    '<path d="M-10 40 330 18M-10 96l340-22M-10 152l340-20M60-10 84 180M136-10l22 190M214-10l22 190M284-10l20 190"/><g class="pk"><rect x="96" y="104" width="40" height="28" rx="6"/><rect x="236" y="96" width="42" height="26" rx="6"/></g><g transform="translate(38 122)"><circle r="13" class="sh"/><path d="M-6-2h12l-1.500-4h-9zM-5-1v6H5v-6" fill="#fff"/></g><g transform="translate(282 56)" class="pn"><path d="M0 0C-16-18-14-38 0-38S16-18 0 0Z"/><circle cy="-23" r="5.500" fill="#fff"/></g>';
  return g;
};

export function renderBlock(ctx, b) {
  return h(
    "section",
    {
      class: "qz-b" + (b.type === "button" && b.props.sticky ? " sticky" : ""),
      "data-b": b.id,
      "data-w": b.width || 100,
    },
    RENDER[b.type](ctx, b),
    isChoice(b) || ["scale", "catalog", "delivery"].includes(b.type)
      ? h("p", { class: "qz-err", role: "alert" })
      : null,
  );
}

// A step drawn without any behaviour: the editor's phone, thumbnails and galleries.
export const stillCtx = (funnel, t, vars, more = {}) => ({
  t: shopWords(funnel, t),
  funnel,
  edit: true,
  vars,
  state: { ...newState(funnel) },
  resolveVideo: (s) => parseVideo(s),
  choose() {},
  answer() {},
  field() {},
  press() {},
  watch() {},
  onWatch() {},
  later() {},
  listen() {},
  clock() {},
  deadline: (_id, ms) => Date.now() + ms,
  ...more,
});
export function drawStill(funnel, step, t, vars = {}, more = {}) {
  const qz = h("div", { class: "qz" });
  applyTheme(qz, funnel.theme);
  const bar = topBar(funnel, step, { value: 0.3, canBack: false, onBack() {}, t });
  qz.append(
    ...[
      bar,
      h(
        "div",
        { class: "qz-main" },
        step.blocks.map((b) => renderBlock(stillCtx(funnel, t, vars, more), b)),
      ),
    ].filter(Boolean),
  );
  return qz;
}

export function topBar(funnel, step, { value, canBack, onBack, t }) {
  const H = { ...funnel.header, ...(step?.header || {}) },
    logo = H.logo && safeImage(funnel.theme.logo);
  if (!logo && !H.progress && !(H.back && canBack)) return null;
  return h(
    "header",
    {
      class: `qz-top${funnel.theme.bar === "top" ? " wide" : ""}${funnel.theme.logoAlign === "left" ? " left" : ""}`,
    },
    H.back && canBack
      ? h("button", {
          type: "button",
          class: "qz-back",
          "aria-label": t("q.back"),
          onclick: onBack,
          html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5m7 7-7-7 7-7"/></svg>',
        })
      : null,
    logo
      ? h("img", {
          class: "qz-logo",
          src: logo,
          alt: funnel.name,
          style: { height: funnel.theme.logoHeight + "px" },
        })
      : null,
    H.progress
      ? h(
          "div",
          {
            class: "qz-bar",
            role: "progressbar",
            "aria-label": t("q.progress"),
            "aria-valuenow": Math.round(value * 100),
            "aria-valuemin": 0,
            "aria-valuemax": 100,
          },
          h("i", { style: { width: value * 100 + "%" } }),
        )
      : null,
  );
}

const PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "src",
  "sck",
  "fbclid",
  "gclid",
  "ttclid",
];
export const readParams = (search) =>
  Object.fromEntries(
    [...new URLSearchParams(search)]
      .filter(([k]) => PARAMS.includes(k))
      .map(([k, v]) => [k, v.slice(0, 300)]),
  );

/**
 * mountQuiz(element, funnel, options)
 *  mode        'live' | 'preview'. Preview never opens links and never loads pixels.
 *  onEvent     (event) => void. See references/tracking-analytics.md for the list.
 *  pixels      object from site/pixels.js: { ask, accept(), track(name, data, id) }
 *  resolveVideo(link) => { kind, src, origin? }  lets the host open links from its own VSL builder
 *  navigate(url, newTab)
 */
export function mountQuiz(root, source, o = {}) {
  const funnel = migrate(structuredClone(source));
  const live = o.mode !== "preview",
    // Extension point, added by this host: o.words lets the app add phrases the core does
    // not know — the video player's own lines. Keep it if the skill folder is replaced.
    t = shopWords(funnel, translator(o.lang || funnel.locale, o.words)),
    store = safeStorage(o.storage),
    key = `qz:${funnel.id}`;
  const params = o.params || (live ? readParams(location.search) : {});
  let state = newState(funnel, params),
    ended = false,
    bag = null;
  if (o.startAt && stepById(funnel, o.startAt))
    state = { ...state, stepId: o.startAt, history: [o.startAt] };
  let visitor = store.get(key + ":v");
  if (!visitor) store.set(key + ":v", (visitor = uid("v") + uid()));
  const sid = uid("s") + uid();
  let started = false,
    videoMark = 0,
    cartTotal = 0,
    leadSent = "";
  const send = (type, extra = {}) => {
    if (!started && ["answer", "lead", "click", "order"].includes(type)) {
      started = true;
      send("start");
    }
    const e = {
      id: uid("e") + uid(),
      sid,
      vid: visitor,
      type,
      at: Date.now(),
      stepId: state.stepId,
      ...extra,
    };
    o.onEvent?.(e);
    if (live) convert(type, e);
    return e;
  };

  // The owner's list "when this happens, count that event". Each one counts once per visit.
  const counted = new Set();
  function convert(when, e) {
    funnel.settings.events.forEach((r, i) => {
      if (r.when !== when || (when === "step" && r.stepId !== e.stepId) || counted.has(r.id))
        return;
      counted.add(r.id);
      o.pixels?.track(
        r.event,
        when === "order" && !Number(r.value)
          ? {
              value: e.data.order.total,
              currency: /^[A-Z]{3}$/.test(funnel.shop.iso) ? funnel.shop.iso : "USD",
            }
          : money(r),
        `${e.id}-${i}`,
      );
    });
  }
  const money = (r) =>
    Number(r.value) > 0
      ? { value: Number(r.value), currency: /^[A-Z]{3}$/.test(r.currency) ? r.currency : "USD" }
      : {};

  const app = h("div", { class: "qz" + (live ? " qz-live" : "") });
  root.replaceChildren(h("style", null, QUIZ_CSS), app);
  applyTheme(app, funnel.theme);

  function clean() {
    bag?.timers.forEach(clearTimeout);
    bag?.listeners.forEach((f) => removeEventListener("message", f));
    bag = { timers: [], listeners: [], watchers: [], waiting: [] };
  }
  const later = (fn, ms) => bag.timers.push(setTimeout(fn, ms));

  function leave(target, block, optionId) {
    const own = block?.props.target; // in the test window, say when the link is still to be filled in
    if (
      !live &&
      !target &&
      ((own?.type === "url" && !own.url) ||
        (own?.type === "whatsapp" && !own.phone && !funnel.shop.phone))
    ) {
      toast(t("e.bad-link"));
      return;
    }
    const next = target || resolveNext(funnel, state, { blockId: block?.id, optionId });
    if (next.type === "step") {
      state = goTo(state, next.id);
      draw();
      return;
    }
    if (next.type === "end") {
      finish();
      return;
    }
    const vars = computeVars(funnel, state),
      url = buildUrl(
        next.type === "whatsapp" && !next.phone ? { ...next, phone: funnel.shop.phone } : next,
        vars,
        { sid, pass: params },
      );
    if (!url) return;
    const e = send("click", { blockId: block?.id, data: { kind: next.type } });
    if (live) {
      if (block?.props.event) o.pixels?.track(block.props.event, {}, e.id + "-b");
      complete();
      (
        o.navigate ||
        ((u, tab) => (tab ? window.open(u, "_blank", "noopener") : location.assign(u)))
      )(url, next.newTab);
    } else {
      complete();
      toast(`${t("q.demo")}: ${url}`);
    }
  }
  let completed = false;
  const complete = () => {
    if (!completed) {
      completed = true;
      send("complete", { data: resultData() });
    }
  };
  const resultData = () => {
    const v = computeVars(funnel, state);
    return { score: v.score, profile: v.profileId };
  };
  function finish() {
    complete();
    ended = true;
    if (
      !stepById(funnel, state.stepId)?.blocks.some(
        (b) => b.type === "button" && ["url", "whatsapp"].includes(b.props.target?.type),
      )
    ) {
      clean();
      app.replaceChildren(
        h(
          "main",
          { class: "qz-main" },
          h("div", { class: "qz-b" }, h("p", { class: "qz-q" }, t("q.end"))),
        ),
      );
    }
  }
  function toast(text) {
    app.querySelector(".qz-toast")?.remove();
    const el = h("div", { class: "qz-toast", role: "status" }, text);
    app.append(el);
    setTimeout(() => el.remove(), 6000);
  }

  // The order keeps its number if the visitor goes back, corrects something and confirms again.
  function placeOrder() {
    const c = cartOf(funnel, state);
    if (!c.count) {
      toast(t("q.emptyCart"));
      return false;
    }
    state = { ...state, order: state.order || orderNumber(funnel) };
    const order = makeOrder(funnel, state, state.order);
    state.placed = order;
    send("order", { data: { order, answers: state.answers, history: state.history } });
    return true;
  }

  function check() {
    const list = problems(funnel, state);
    if (list.some((p) => p.code === "variant")) {
      const b = stepById(funnel, state.stepId).blocks.find(
        (x) => x.id === list.find((p) => p.code === "variant").blockId,
      );
      if (b.props.layout === "swipe" && (state.deck?.[b.id] || 0) < b.props.items.length) {
        state = { ...state, deck: { ...state.deck, [b.id]: b.props.items.length } };
        draw();
      }
    }
    app.querySelectorAll(".qz-err").forEach((el) => {
      el.textContent = "";
    });
    for (const p of list) {
      const el = app.querySelector(
        `[data-b="${p.blockId}"] ${p.field ? `.qz-err[data-f="${CSS.escape(p.field)}"]` : ".qz-err"}`,
      );
      if (el) el.textContent = t("q." + p.code);
    }
    const first = list[0] && app.querySelector(`[data-b="${list[0].blockId}"]`);
    if (first) {
      (list[0].field && first.querySelector(`[name="${CSS.escape(list[0].field)}"]`))?.focus();
      first.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    return !list.length;
  }
  function lead(step) {
    const form = visibleBlocks(step, computeVars(funnel, state)).filter((b) => b.type === "form");
    if (!form.length) return;
    const fields = Object.fromEntries(
      form
        .flatMap((b) => b.props.fields)
        .map((f) => [f.name, String(state.fields[f.name] ?? "").trim()])
        .filter(([, v]) => v),
    );
    if (state.fields.consent) fields.consent = true;
    const mark = JSON.stringify(fields);
    if (!Object.keys(fields).length || mark === leadSent) return;
    leadSent = mark;
    send("lead", { data: { fields, ...resultData() } });
  }

  function draw() {
    clean();
    const step = stepById(funnel, state.stepId),
      vars = computeVars(funnel, state),
      openedAt = Date.now();
    for (const b of step.blocks)
      if (
        b.type === "catalog" &&
        b.props.layout === "single" &&
        b.props.items.length === 1 &&
        state.answers[b.id] === undefined
      ) {
        const i = b.props.items[0],
          one = (l) => (splitList(l).length === 1 ? splitList(l)[0] : "");
        state = {
          ...state,
          answers: {
            ...state.answers,
            [b.id]: { [i.id]: { q: 1, a: one(i.values1), b: one(i.values2) } },
          },
        };
      }
    const redrawIfNeeded = (before) => {
      const now = visibleBlocks(step, computeVars(funnel, state))
        .map((b) => b.id)
        .join();
      if (now !== before) body();
    };
    let last = null;
    const ctx = {
      t,
      funnel,
      edit: false,
      test: !live,
      saveFile: o.saveFile,
      clicked: (b, kind) => {
        send("click", { blockId: b.id, data: { kind } });
      },
      social: (b, network) => {
        send("click", { blockId: b.id, data: { kind: "social", network } });
      },
      get vars() {
        return computeVars(funnel, state);
      },
      get state() {
        return state;
      },
      later,
      // Extension point, added by this host: when the app brings its own player, the video
      // block is drawn by it instead of by videoEl below. It still reports through
      // ctx.watch(), so the button's timing and the "after the video" rules are untouched.
      // Keep this line if a newer version of the skill replaces this folder.
      renderVideo: o.renderVideo,
      resolveVideo: o.resolveVideo || ((s) => parseVideo(s)),
      listen: (f) => {
        addEventListener("message", f);
        bag.listeners.push(f);
      },
      ownFrame: (w) => [...main.querySelectorAll("iframe")].some((x) => x.contentWindow === w),
      onWatch: (f) => bag.watchers.push(f),
      watch(seconds, pc, done) {
        last = [seconds, pc, done];
        for (const f of bag.watchers) f(seconds, pc, done);
        for (const w of bag.waiting)
          if (w.from === "video" && (seconds >= w.at || done)) w.el.hidden = false;
        const q = Math.floor(pc / 25) * 25;
        if (q > videoMark) {
          videoMark = q;
          send("video", { data: { percent: q } });
        }
      },
      clock() {
        const f = () => {
          const s = (Date.now() - openedAt) / 1000;
          for (const w of bag.watchers) w(s, 0, false);
          for (const w of bag.waiting) if (w.from === "video" && s >= w.at) w.el.hidden = false;
          later(f, 500);
        };
        later(f, 500);
      },
      deadline(id, ms) {
        const k = `${key}:t:${id}`;
        let end = Number(store.get(k));
        if (!end) store.set(k, (end = Date.now() + ms));
        return end;
      },
      field(name, value) {
        state = { ...state, fields: { ...state.fields, [name]: value } };
        refresh();
      },
      answer(b, value, quiet) {
        state = { ...state, answers: { ...state.answers, [b.id]: value } };
        send("answer", { blockId: b.id, data: { value } });
        if (!quiet) body(b.id);
        refresh();
      },
      cart(b, item, patch, key) {
        const now = cleanCart(b, state.answers[b.id]),
          one = (l) => (splitList(l).length === 1 ? splitList(l)[0] : ""),
          next = {
            ...(now[item.id] || { q: 0, a: one(item.values1), b: one(item.values2) }),
            ...patch,
          };
        const value = cleanCart(b, { ...now, [item.id]: next });
        state = { ...state, answers: { ...state.answers, [b.id]: value } };
        send("answer", { blockId: b.id, data: { value } });
        body();
        refresh();
        if (key)
          (
            main.querySelector(`[data-b="${b.id}"] [data-k="${CSS.escape(key)}"]`) ||
            main.querySelector(`[data-b="${b.id}"] [data-k="${CSS.escape(item.id)}+"]`)
          )?.focus({ preventScroll: true });
      },
      deck(b, n) {
        state = { ...state, deck: { ...state.deck, [b.id]: n } };
        body();
        refresh();
      },
      pick(b, id) {
        const before = state.answers[b.id];
        state = { ...state, answers: { ...state.answers, [b.id]: id } };
        send("answer", { blockId: b.id, data: { value: id } });
        body(b.id);
        refresh();
        if (!waits(b) && before !== id) later(() => leave(null, b), 420);
        else if (!waits(b)) leave(null, b);
      },
      async coupon(code) {
        let r;
        try {
          r = await (o.checkCoupon ? o.checkCoupon(code) : findCoupon(funnel, code));
        } catch {
          r = { error: "offline" };
        }
        if (r?.code) {
          state = { ...state, coupon: r };
          if (stepById(funnel, state.stepId) === step) {
            body();
            refresh();
          }
          return r;
        }
        return r || { error: "offline" };
      },
      noCoupon() {
        state = { ...state, coupon: null };
        body();
        refresh();
      },
      choose(b, opt) {
        const before = visibleBlocks(step, computeVars(funnel, state))
          .map((x) => x.id)
          .join();
        if (b.props.multiple) {
          let list = [].concat(state.answers[b.id] ?? []);
          const max = Number(b.props.max) || 0;
          list = list.includes(opt.id)
            ? list.filter((x) => x !== opt.id)
            : max && list.length >= max
              ? list
              : [...list, opt.id];
          state = { ...state, answers: { ...state.answers, [b.id]: list } };
          send("answer", { blockId: b.id, data: { value: list } });
          paint(b, list);
          redrawIfNeeded(before);
          refresh();
        } else {
          state = { ...state, answers: { ...state.answers, [b.id]: opt.id } };
          send("answer", { blockId: b.id, data: { value: opt.id } });
          paint(b, [opt.id]);
          redrawIfNeeded(before);
          refresh();
          if (!waits(b)) later(() => leave(null, b, opt.id), 260); // long enough to see the choice
        }
      },
      press(b) {
        if (!check()) return;
        lead(step);
        if (b.props.order && !placeOrder()) return;
        if (b.props.event && live && !["url", "whatsapp"].includes(b.props.target?.type))
          o.pixels?.track(b.props.event, {}, uid("e") + uid());
        leave(null, b);
      },
      leave,
    };
    const waits = (b) =>
      visibleBlocks(step, computeVars(funnel, state)).some(
        (x) =>
          x.id !== b.id &&
          (["button", "form", "scale", "slider", "catalog", "delivery", "coupon"].includes(
            x.type,
          ) ||
            isChoice(x)),
      );
    // VSL: everything after the video waits until the chosen second. Someone who already watched does not wait again.
    const gateKey = (b) => `${key}:g:${b.id}`;
    const paint = (b, ids) =>
      app
        .querySelectorAll(`[data-b="${b.id}"] .qz-o`)
        .forEach((el) => el.setAttribute("aria-checked", String(ids.includes(el.dataset.o))));
    const main = h("main", { class: "qz-main qz-in", tabindex: -1 });
    const shown = new Set();
    function body(focusId) {
      bag.timers.splice(0).forEach(clearTimeout); // a redraw starts its own timers
      bag.listeners.splice(0).forEach((f) => removeEventListener("message", f));
      bag.waiting = [];
      bag.watchers = [];
      const keepMedia = new Map(
        [...main.querySelectorAll(".qz-v")].map((v) => [v.closest(".qz-b").dataset.b, v]),
      );
      let gate = null;
      main.replaceChildren(
        ...step.blocks
          .filter((b) => testRule(b.showIf, ctx.vars))
          .flatMap((b) => {
            const el = renderBlock(ctx, b),
              wait = Number(b.delay) || 0;
            const old = keepMedia.get(b.id),
              fresh = old && el.querySelector(".qz-v");
            if (fresh) fresh.replaceWith(old);
            if (wait && !shown.has(b.id)) {
              el.hidden = true;
              if (b.delayFrom === "video") bag.waiting.push({ el, at: wait, from: "video" });
              else
                later(
                  () => {
                    if (!el.classList.contains("held")) el.hidden = false;
                    shown.add(b.id);
                  },
                  Math.max(0, wait * 1000 - (Date.now() - openedAt)),
                );
            }
            if (gate && b.type !== "video") {
              gate.hold.push(el);
              el.classList.add("held");
              el.hidden = true;
            }
            if (b.type !== "video" || !b.props.src) return [el];
            const p = b.props,
              open =
                p.gate && !(live && p.remember && store.get(gateKey(b))) && !shown.has(gateKey(b));
            if (p.autoNext)
              bag.watchers.push((_s, _p, done) => {
                if (done) {
                  if (check()) {
                    lead(step);
                    leave(null, b);
                  }
                }
              });
            if (!open) return [el];
            const notice = p.waitText
                ? h("p", { class: "qz-b qz-help qz-wait" }, interpolate(p.waitText, ctx.vars))
                : null,
              g = (gate = { hold: [] });
            bag.watchers.push((s, _p, done) => {
              if (shown.has(gateKey(b)) || (s < Number(p.unlock) && !done)) return;
              shown.add(gateKey(b));
              if (live && p.remember) store.set(gateKey(b), "1");
              notice?.remove();
              for (const x of g.hold) {
                x.hidden = false;
                x.classList.remove("held");
                x.classList.add("qz-in");
              }
            });
            return [el, notice].filter(Boolean);
          }),
      );
      if (last) {
        for (const f of bag.watchers) f(...last);
        for (const w of bag.waiting) if (last[0] >= w.at || last[2]) w.el.hidden = false;
      }
      if (focusId)
        main
          .querySelector(`[data-b="${focusId}"] [aria-checked=true]`)
          ?.focus({ preventScroll: true });
    }
    const refresh = () => {
      const ok = !problems(funnel, state).length;
      main
        .querySelectorAll("[data-go]")
        .forEach((el) => el.setAttribute("aria-disabled", String(!ok)));
      basket();
    };
    const basket = () => {
      const old = app.querySelector(".qz-cart"),
        c =
          funnel.header.cart !== false &&
          !state.order &&
          hasShop(funnel) &&
          !step.blocks.some((b) => ["summary", "loading"].includes(b.type))
            ? cartOf(funnel, state)
            : null;
      if (!c?.count) {
        old?.remove();
        cartTotal = 0;
        return;
      }
      const el = cartBar(funnel, c, t);
      if (cartTotal !== c.subtotal) el.classList.add("pop");
      cartTotal = c.subtotal;
      if (old) old.replaceWith(el);
      else main.after(el);
    };
    body();
    const bar = topBar(funnel, step, {
      value: progress(funnel, state),
      canBack: state.history.length > 1,
      onBack: () => {
        state = goBack(state);
        draw();
      },
      t,
    });
    const legal =
      funnel.settings.privacyUrl && /^https?:\/\//.test(funnel.settings.privacyUrl)
        ? h(
            "a",
            { href: funnel.settings.privacyUrl, target: "_blank", rel: "noopener" },
            t("q.privacy"),
          )
        : null;
    const foot =
      legal || funnel.theme.credit
        ? h(
            "footer",
            { class: "qz-foot" },
            funnel.theme.credit,
            legal && funnel.theme.credit ? " · " : null,
            legal,
          )
        : null;
    const cookies = app.querySelector(".qz-ck");
    app.replaceChildren(...[bar, main, foot, cookies].filter(Boolean));
    refresh();
    for (const b of step.blocks)
      if (b.type === "coupon" && b.props.autoCode && !state.coupon && state.autoCoupon !== b.id) {
        state = { ...state, autoCoupon: b.id };
        ctx.coupon(b.props.autoCode);
      }
    send("step", { data: { history: state.history } });
    if (state.history.length > 1) {
      main.focus({ preventScroll: true });
      if (live) scrollTo({ top: 0 });
      root.scrollTop = 0;
    }
    // Reaching the end of the map counts as finishing, unless a form is still waiting there.
    if (
      funnel.steps.length > 1 &&
      progress(funnel, state) === 1 &&
      !step.blocks.some((b) => b.type === "form")
    )
      complete();
  }

  send("view", {
    data: {
      params,
      device: innerWidth < 640 ? "mobile" : innerWidth < 1024 ? "tablet" : "desktop",
    },
  });
  draw();
  if (live && o.pixels?.ask) {
    const box = h(
      "div",
      { class: "qz-ck", role: "region", "aria-label": t("q.cookies") },
      h("span", null, t("q.cookies")),
      h(
        "button",
        {
          type: "button",
          onclick: () => {
            o.pixels.accept();
            box.remove();
          },
        },
        t("q.accept"),
      ),
      h(
        "button",
        {
          type: "button",
          onclick: () => {
            o.pixels.refuse();
            box.remove();
          },
        },
        t("q.refuse"),
      ),
    );
    app.append(box);
  }
  return {
    get state() {
      return state;
    },
    get ended() {
      return ended;
    },
    sid,
    vid: visitor,
    destroy() {
      clean();
      root.replaceChildren();
    },
  };
}

export function safeStorage(s) {
  const mem = new Map();
  let real = s;
  try {
    real ??= localStorage;
    real.setItem("qz:test", "1");
    real.removeItem("qz:test");
  } catch {
    real = null;
  }
  return {
    get: (k) => {
      try {
        return real ? real.getItem(k) : mem.get(k);
      } catch {
        return mem.get(k);
      }
    },
    set: (k, v) => {
      mem.set(k, String(v));
      try {
        real?.setItem(k, v);
      } catch {
        /* full or blocked */
      }
    },
  };
}
