// Picture library dialog and the logo check. Used by the builder.
import { h } from "../site/runtime.js";
import { ART_GROUPS, SKINS, artSvg, artName, isPerson } from "../shared/art.js";

export function openLibrary({ t, dialog, value, pick }) {
  const [, id0, tone0] = /^art:/.test(value || "") ? value.split(":") : [];
  let group = Object.keys(ART_GROUPS).find((g) => ART_GROUPS[g].includes(id0)) || "women",
    tone = tone0 || "",
    query = "";
  const label = (id) => {
    const m = /^(woman|man)-(\d+)$/.exec(id);
    return m ? `${t("g." + m[1])} ${m[2]}${Number(m[2]) >= 20 ? "+" : ""}` : artName(id, t.lang);
  };
  dialog((close) => {
    const tabs = h("div", { class: "chips" }),
      tones = h("div", { class: "tones" }),
      grid = h("div", { class: "lgrid" });
    const search = h("input", {
      class: "in",
      type: "search",
      placeholder: t("g.search"),
      "aria-label": t("g.search"),
      oninput: (e) => {
        query = e.target.value.toLowerCase().trim();
        paint();
      },
    });
    const paint = () => {
      const plain = (s) =>
          s
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, ""),
        ids = query
          ? Object.values(ART_GROUPS)
              .flat()
              .filter((id) => plain(`${label(id)} ${id}`).includes(plain(query)))
          : ART_GROUPS[group];
      tabs.replaceChildren(
        ...Object.keys(ART_GROUPS).map((g) =>
          h(
            "button",
            {
              type: "button",
              "aria-pressed": String(!query && g === group),
              onclick: () => {
                group = g;
                query = search.value = "";
                paint();
              },
            },
            t("g." + g),
          ),
        ),
      );
      tones.hidden = !ids.some(isPerson);
      tones.replaceChildren(
        h("span", { class: "hint", style: { "margin-inline-end": "6px" } }, t("g.tone")),
        h(
          "button",
          {
            type: "button",
            "aria-pressed": String(!tone),
            "aria-label": t("o.auto"),
            title: t("o.auto"),
            onclick: () => {
              tone = "";
              paint();
            },
          },
          "–",
        ),
        ...SKINS.map((c, i) =>
          h("button", {
            type: "button",
            style: { background: c },
            "aria-pressed": String(tone === String(i + 1)),
            "aria-label": `${t("g.tone")} ${i + 1}`,
            onclick: () => {
              tone = String(i + 1);
              paint();
            },
          }),
        ),
      );
      grid.replaceChildren(
        ...(ids.length
          ? ids.map((id) => {
              const ref = `art:${id}${tone && isPerson(id) ? ":" + tone : ""}`;
              return h(
                "button",
                {
                  type: "button",
                  "data-art": id,
                  "aria-pressed": String(ref === value),
                  "aria-label": label(id),
                  onclick: () => {
                    close();
                    pick(ref);
                  },
                },
                h("span", {
                  class: "qz-art" + (isPerson(id) ? "" : " ob"),
                  style: { "--qz-primary": "var(--acc)", "--qz-surface": "#fff" },
                  html: artSvg(ref),
                }),
                h("span", null, label(id)),
              );
            })
          : [h("p", { class: "hint" }, t("g.none"))]),
      );
    };
    paint();
    return h(
      "div",
      { class: "dlg lib" },
      h(
        "div",
        { class: "hd" },
        h("h2", null, t("a.library")),
        h("div", { style: { flex: "1 1 180px" } }, search),
        h("button", { type: "button", class: "bt", onclick: close }, t("a.close")),
      ),
      tabs,
      tones,
      grid,
    );
  });
}

// Reads the first bytes: a renamed file is not enough. Returns the key of the message to show, or ''.
export const LOGO_LIMIT = 1024 * 1024;
export async function checkLogo(file) {
  if (file.size > LOGO_LIMIT) return "logo.big";
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer()),
    text = String.fromCharCode(...b);
  return text.startsWith("\x89PNG") ||
    (b[0] === 0xff && b[1] === 0xd8) ||
    (text.startsWith("RIFF") && text.slice(8) === "WEBP")
    ? ""
    : "logo.type";
}
