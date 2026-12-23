// Formatting bar for a text box: select words, then choose bold, letter colour or background fill.
import { h } from "../site/runtime.js";
import { applyMark, marksAt } from "../shared/format.js";

export const LETTERS = ["#cc2b2b", "#14854a", "#1f5fd6", "#c65a00", "#c4267a"],
  FILLS = ["#ffd93b", "#a8efc0", "#bcd6ff", "#ffc2dd", "#ffc48a", "#14161c"];
export function formatBar(el, set, { t, primary }) {
  let open = "",
    at = [0, 0];
  const bar = h("div", { class: "fmt", role: "toolbar", "aria-label": t("m.bar") }),
    row = h("div", { class: "fmt-c", hidden: true });
  const note = () => {
    at = [el.selectionStart, el.selectionEnd];
    paint();
  };
  const run = (kind, color, focus = true) => {
    const r = applyMark(el.value, at[0], at[1], kind, color);
    if (r.text !== el.value) {
      el.value = r.text;
      set(r.text);
    }
    at = [r.start, r.end];
    if (focus) {
      el.focus({ preventScroll: true });
      el.setSelectionRange(r.start, r.end);
    }
    paint();
  };
  const key = (k, body, onclick, more = {}) =>
    h(
      "button",
      {
        type: "button",
        "data-m": k,
        title: t("m." + k),
        "aria-label": t("m." + k),
        onpointerdown: (e) => e.preventDefault(),
        onclick,
        ...more,
      },
      body,
    );
  const shade = (c) => (c === "brand" || !c ? primary() : c);
  function paint() {
    const on = marksAt(el.value, ...at);
    bar.replaceChildren(
      key("bold", h("b", null, t("m.b")), () => run("bold"), { "aria-pressed": String(!!on.bold) }),
      key("italic", h("i", null, "I"), () => run("italic"), {
        "aria-pressed": String(!!on.italic),
      }),
      key("underline", h("u", null, "U"), () => run("underline"), {
        "aria-pressed": String(!!on.underline),
      }),
      key("strike", h("s", null, "S"), () => run("strike"), {
        "aria-pressed": String(!!on.strike),
      }),
      key(
        "color",
        h(
          "span",
          { class: "ltr", style: { "--c": on.color ? shade(on.color) : "currentColor" } },
          "A",
        ),
        () => toggle("color"),
        { "aria-expanded": String(open === "color") },
      ),
      key(
        "fill",
        h("span", { class: "fil", style: { "--c": on.fill ? shade(on.fill) : "#ffd93b" } }, "A"),
        () => toggle("fill"),
        { "aria-expanded": String(open === "fill") },
      ),
      key("clear", "✕", () => run("clear")),
    );
    row.hidden = !open;
    if (!open) return;
    const now = on[open],
      pick = row.querySelector("input");
    if (row.dataset.k !== open) {
      row.dataset.k = open;
      row.replaceChildren(
        ...["brand", ...(open === "fill" ? FILLS : LETTERS)].map((c) =>
          h("button", {
            type: "button",
            "data-c": c,
            style: { background: c === "brand" ? primary() : c },
            title: c === "brand" ? t("p.themeColor") : c,
            "aria-label": `${t("m." + open)}: ${c === "brand" ? t("p.themeColor") : c}`,
            onpointerdown: (e) => e.preventDefault(),
            onclick: () => run(open, c),
          }),
        ),
        h(
          "label",
          { title: t("m.other") },
          h("span", null, "+"),
          h("input", {
            type: "color",
            "aria-label": `${t("m." + open)}: ${t("m.other")}`,
            value: /^#[0-9a-f]{6}$/i.test(now) ? now : "#ffd93b",
            oninput: (e) => {
              if (marksAt(el.value, ...at)[open] !== e.target.value)
                run(open, e.target.value, false);
            },
          }),
        ),
        h(
          "button",
          {
            type: "button",
            class: "no",
            title: t("m.none"),
            "aria-label": `${t("m." + open)}: ${t("m.none")}`,
            onpointerdown: (e) => e.preventDefault(),
            onclick: () => run(open, ""),
          },
          "⊘",
        ),
      );
    } else if (pick && /^#[0-9a-f]{6}$/i.test(now) && pick !== pick.getRootNode().activeElement)
      pick.value = now;
    row
      .querySelectorAll("[data-c]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.c === now)));
  }
  const toggle = (k) => {
    open = open === k ? "" : k;
    paint();
    el.focus({ preventScroll: true });
    el.setSelectionRange(...at);
  };
  for (const e of ["select", "keyup", "pointerup", "input", "focus"]) el.addEventListener(e, note);
  el.addEventListener("keydown", (e) => {
    const k = { b: "bold", i: "italic", u: "underline" }[e.key.toLowerCase()];
    if ((e.ctrlKey || e.metaKey) && k) {
      e.preventDefault();
      note();
      run(k);
    }
  });
  paint();
  return h("div", null, bar, row);
}
