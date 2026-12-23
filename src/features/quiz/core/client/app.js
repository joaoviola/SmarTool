// The whole tab: list of quizzes with their own numbers, template gallery, and the builder of the one that is open.
import { h, drawStill, mountQuiz, QUIZ_CSS } from "../site/runtime.js";
import { mountBuilder } from "./builder.js";
import { BUILDER_CSS } from "./style.js";
import { icon } from "./icons.js";
import { firstStep, uid } from "../shared/engine.js";
import { parseVideo } from "../shared/video.js";
import { migrate } from "../shared/schema.js";
import { hasShop } from "../shared/shop.js";
import { translator } from "../shared/i18n.js";
import { TEMPLATES, CATEGORY_ORDER, fromTemplate } from "../shared/templates.js";

/**
 * mountQuizApp(element, { lang, theme, words, api, ownHosts, resolveVideo, download, saveFile }) => { setTheme, destroy, home }
 * api:
 *  list()                 [{ id, live, url, updatedAt, funnel, stats: { visits, leads, orders, interactionRate, completionRate, now } }]   stats of the last 7 days
 *  create(funnel)         save a new quiz, resolve it      load(id)     remove(id)
 *  save(funnel)           { revision }                     publish(funnel)   { url }
 *  events(id)             contacts(id)   saveContact(id, key, patch)   removeContact(id, key)
 *  uploadImage(file, purpose)            listVideos()
 *  orders(id)             saveOrder(id, number, patch)      removeOrder(id, number)   only for quizzes that sell products
 *  secrets(id)            { status, save, remove, test }   optional: conversions APIs
 */
export function mountQuizApp(host, o) {
  const t = translator(o.lang, o.words),
    root = host.shadowRoot || host.attachShadow({ mode: "open" }),
    api = o.api;
  let builder = null,
    alive = true,
    theme = o.theme,
    poll;
  if (theme) host.dataset.theme = theme;
  const bt = (label, onclick, cls = "", ic) =>
    h(
      "button",
      { type: "button", class: "bt " + cls, onclick },
      ic ? h("span", { html: icon(ic, 17), style: { display: "grid" } }) : null,
      label,
    );
  const shell = (...kids) => {
    clearInterval(poll);
    builder?.destroy();
    builder = null;
    const app = h(
      "div",
      { class: "app", style: { "grid-template-rows": "1fr" } },
      h("div", { class: "home" }, h("div", { class: "wrap" }, kids)),
    );
    root.replaceChildren(h("style", null, BUILDER_CSS + QUIZ_CSS), app);
    return app;
  };
  const thumb = (f, label, onclick) => {
    const el = h(
      "button",
      { type: "button", class: "thumb", "aria-label": label, onclick },
      drawStill(
        f,
        firstStep(f),
        t,
        {},
        o.resolveVideo
          ? { resolveVideo: (s) => o.resolveVideo(s) || parseVideo(s, { ownHosts: o.ownHosts }) }
          : {},
      ),
    );
    el.firstChild.inert = true;
    el.style.background = f.theme.bg;
    return el;
  };
  function dialog(app, content, onClose) {
    const back = root.activeElement,
      close = () => {
        veil.remove();
        onClose?.();
        back?.focus?.();
      };
    const veil = h("div", {
      class: "veil",
      role: "dialog",
      "aria-modal": "true",
      onclick: (e) => {
        if (e.target === veil) close();
      },
      onkeydown: (e) => {
        if (e.key === "Escape") close();
        if (e.key === "Tab") {
          const f = [...veil.querySelectorAll("button,a[href],input,select,textarea")].filter(
              (x) => x.offsetParent,
            ),
            i = f.indexOf(root.activeElement);
          if (e.shiftKey ? i <= 0 : i === f.length - 1) {
            e.preventDefault();
            f.at(e.shiftKey ? -1 : 0)?.focus();
          }
        }
      },
    });
    veil.append(content(close));
    app.append(veil);
    veil.querySelector("button")?.focus();
    return close;
  }

  async function home() {
    let query = "";
    const grid = h("div"),
      app = shell(
        h(
          "div",
          { class: "hd" },
          h("h1", null, t("h.title")),
          h("input", {
            class: "in",
            type: "search",
            style: { width: "210px" },
            placeholder: t("h.search"),
            "aria-label": t("h.search"),
            oninput: (e) => {
              query = e.target.value.toLowerCase();
              paint();
            },
          }),
          bt(t("a.new"), gallery, "go", "plus"),
        ),
        grid,
      );
    let list = [];
    const pc = (x) => Math.round((x || 0) * 100) + "%";
    const paint = () => {
      const rows = list.filter((q) => q.funnel.name.toLowerCase().includes(query));
      if (!rows.length) {
        grid.replaceChildren(
          h(
            "div",
            { class: "none" },
            h("p", { style: { "margin-bottom": "14px" } }, t(list.length ? "g.none" : "h.empty")),
            list.length ? null : bt(t("a.new"), gallery, "go", "plus"),
          ),
        );
        return;
      }
      grid.replaceChildren(
        h(
          "div",
          { class: "cards" },
          rows.map((q) => {
            const go = (view) => () => open(q.id, view),
              s = q.stats || {};
            return h(
              "article",
              { class: "qc", "data-id": q.id },
              thumb(
                migrate(structuredClone(q.funnel)),
                `${t("a.edit")}: ${q.funnel.name}`,
                go("flow"),
              ),
              h(
                "div",
                null,
                h(
                  "span",
                  { class: q.live ? "live" : "draft" },
                  t(q.live ? "h.live" : "h.draft") +
                    (s.now ? ` · ${s.now} ${t("r.live").toLowerCase()}` : ""),
                ),
                h("h3", null, q.funnel.name),
                h(
                  "dl",
                  null,
                  [
                    ["r.visits", s.visits || 0],
                    hasShop(q.funnel) ? ["r.orders", s.orders || 0] : ["r.leads", s.leads || 0],
                    ["r.interaction", pc(s.interactionRate)],
                    ["r.completion", pc(s.completionRate)],
                  ].map(([k, v]) => h("div", null, h("dt", null, t(k)), h("dd", null, v))),
                ),
                h(
                  "nav",
                  null,
                  bt(t("a.edit").split(" ")[0], go("flow"), "go"),
                  bt(t("v.results"), go("results")),
                  hasShop(q.funnel) ? bt(t("v.orders"), go("orders")) : null,
                  bt(t("v.leads"), go("leads")),
                  bt(t("v.settings"), go("settings")),
                  // Extension point, added by this host: on air / off air, without
                  // publishing again. Keep it if the skill folder replaces this one.
                  api.setLive
                    ? bt(
                        t(q.live ? "a.takeDown" : "a.goLive"),
                        async () => {
                          await api.setLive(q.id, !q.live);
                          load();
                        },
                        q.live ? "" : "go",
                      )
                    : null,
                  // Extension point, added by this host: copia o link público completo,
                  // não o endereço curto. Keep it if the skill folder is replaced.
                  h("button", {
                    type: "button",
                    class: "ib",
                    title: t("a.copyLink"),
                    "aria-label": `${t("a.copyLink")}: ${q.funnel.name}`,
                    html: icon("document", 17),
                    onclick: async (e) => {
                      const link = new URL(q.url, location.origin).href;
                      try {
                        await navigator.clipboard.writeText(link);
                      } catch {
                        // Sem permissão para a área de transferência: pelo menos mostra-o.
                        prompt(t("a.copyLink"), link);
                        return;
                      }
                      const was = e.currentTarget.title;
                      e.currentTarget.title = t("a.copied");
                      setTimeout(() => {
                        if (e.currentTarget) e.currentTarget.title = was;
                      }, 1500);
                    },
                  }),
                  h("button", {
                    type: "button",
                    class: "ib",
                    title: t("a.duplicate"),
                    "aria-label": `${t("a.duplicate")}: ${q.funnel.name}`,
                    html: icon("copy", 17),
                    onclick: async () => {
                      const f = migrate(structuredClone(q.funnel));
                      f.id = uid("q");
                      f.slug = "";
                      f.revision = 0;
                      f.name += ` (${t("d.copy")})`;
                      await api.create(f);
                      load();
                    },
                  }),
                  h("button", {
                    type: "button",
                    class: "ib",
                    title: t("a.delete"),
                    "aria-label": `${t("a.delete")}: ${q.funnel.name}`,
                    html: icon("trash", 17),
                    onclick: () =>
                      dialog(app, (close) =>
                        h(
                          "div",
                          { class: "dlg" },
                          h("h2", { style: { "margin-bottom": "8px" } }, q.funnel.name),
                          h("p", { style: { "margin-bottom": "16px" } }, t("h.deleteQ")),
                          h(
                            "div",
                            { class: "row" },
                            bt(t("a.cancel"), close),
                            bt(
                              t("a.delete"),
                              async () => {
                                close();
                                await api.remove(q.id);
                                load();
                              },
                              "danger",
                            ),
                          ),
                        ),
                      ),
                  }),
                ),
              ),
            );
          }),
        ),
      );
    };
    const load = async () => {
      try {
        const next = await api.list();
        if (!alive || builder || !grid.isConnected) return;
        if (JSON.stringify(next) !== JSON.stringify(list) || !next.length) {
          list = next;
          paint();
        }
      } catch {
        if (!list.length) grid.replaceChildren(h("div", { class: "none" }, t("s.failed")));
      }
    };
    await load();
    poll = setInterval(() => {
      if (!document.hidden && !root.querySelector(".veil")) load();
    }, 10_000);
  }

  function gallery() {
    let cat = "",
      app;
    const all = TEMPLATES.map((x) => ({ ...x, f: fromTemplate(x.id, t) })),
      chips = h("div", { class: "chips" }),
      grid = h("div", { class: "gal" });
    const use = async (x) => {
      const f = structuredClone(x.f);
      const saved = await api.create(f);
      open((saved || f).id, "flow");
    };
    const say = (x, k) => x[k][t.lang === "pt" ? 0 : 1];
    const paint = () => {
      chips.replaceChildren(
        ...["", ...CATEGORY_ORDER].map((c) =>
          h(
            "button",
            {
              type: "button",
              "aria-pressed": String(cat === c),
              onclick: () => {
                cat = c;
                paint();
              },
            },
            t(c ? "k." + c : "k.all"),
            h("b", null, c ? all.filter((x) => x.cat === c).length : all.length),
          ),
        ),
      );
      grid.replaceChildren(
        ...all
          .filter((x) => !cat || x.cat === cat)
          .map((x) =>
            h(
              "article",
              { class: "gc", "data-t": x.id },
              thumb(x.f, `${t("a.try")}: ${say(x, "name")}`, () => look(x)),
              h(
                "div",
                null,
                h("h3", null, say(x, "name")),
                h("p", null, say(x, "about")),
                h("p", null, `${t("k." + x.cat)} · ${x.f.steps.length} ${t("h.steps")}`),
                h(
                  "div",
                  { class: "row" },
                  bt(t("a.try"), () => look(x)),
                  bt(t("a.use").split(" ")[0], () => use(x), "go"),
                ),
              ),
            ),
          ),
      );
    };
    const look = (x) => {
      let quiz;
      const scr = h("div", { class: "scr" });
      dialog(
        app,
        (close) =>
          h(
            "div",
            { class: "dlg tst" },
            h(
              "div",
              { class: "bar" },
              h("b", { style: { flex: 1 } }, say(x, "name")),
              bt(
                t("a.use"),
                () => {
                  quiz?.destroy();
                  use(x);
                },
                "go",
              ),
              h("button", {
                type: "button",
                class: "ib",
                "aria-label": t("a.close"),
                html: icon("close", 19),
                onclick: close,
              }),
            ),
            scr,
            h(
              "div",
              { class: "tip", style: { margin: 0, padding: "12px 14px" } },
              h("b", null, t("h.why")),
              h("p", null, say(x, "why")),
            ),
          ),
        () => quiz?.destroy(),
      );
      quiz = mountQuiz(scr, x.f, { mode: "preview", lang: x.f.locale });
    };
    app = shell(
      h(
        "div",
        { class: "hd" },
        h("button", {
          type: "button",
          class: "ib",
          "aria-label": t("h.back"),
          title: t("h.back"),
          html: icon("back", 20),
          onclick: home,
        }),
        h("h1", null, t("h.gallery")),
      ),
      h(
        "p",
        { class: "hint", style: { "max-width": "62ch", "margin-top": "6px" } },
        t("h.galleryHelp"),
      ),
      chips,
      grid,
    );
    paint();
  }

  async function open(id, view) {
    const funnel = await api.load(id);
    if (!alive) return;
    clearInterval(poll);
    builder?.destroy();
    builder = mountBuilder(host, {
      funnel,
      view,
      lang: o.lang,
      words: o.words,
      theme,
      ownHosts: o.ownHosts,
      resolveVideo: o.resolveVideo,
      download: o.download,
      onBack: home,
      onSave: (f) => api.save(f),
      onPublish: (f) => api.publish(f),
      loadEvents: () => api.events(id),
      loadContacts: () => api.contacts(id),
      saveContact: (k, p) => api.saveContact(id, k, p),
      removeContact: (k) => api.removeContact(id, k),
      loadOrders: async () => api.orders?.(id),
      saveOrder: (n, p) => api.saveOrder?.(id, n, p),
      removeOrder: (n) => api.removeOrder?.(id, n),
      saveFile: o.saveFile,
      uploadImage: api.uploadImage,
      listVideos: api.listVideos,
      secrets: api.secrets?.(id),
      // Extension point, added by this host: carries onPreview through to the builder, so
      // Test can open the real page instead of the phone-shaped dialog.
      onPreview: o.onPreview ? () => o.onPreview(id) : undefined,
      renderVideo: o.renderVideo,
      onEvent: o.onTestEvent ? (e) => o.onTestEvent(id, e) : undefined,
    });
  }
  home();
  return {
    home,
    open,
    gallery,
    get builder() {
      return builder;
    },
    setTheme(x) {
      theme = x;
      host.dataset.theme = x;
    },
    destroy() {
      alive = false;
      clearInterval(poll);
      builder?.destroy();
      root.replaceChildren();
    },
  };
}
