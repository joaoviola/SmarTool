// The builder: phone editor, flow map, design, contacts, results and settings, in one element.
// Plain JavaScript in a shadow root, so it drops into React, Vue, Angular or a plain page unchanged.
import {
  h,
  renderBlock,
  topBar,
  applyTheme,
  mountQuiz,
  rich,
  stillCtx,
  QUIZ_CSS,
} from "../site/runtime.js";
import { stepById, isChoice, uid, firstStep } from "../shared/engine.js";
import {
  CATALOG,
  CATEGORIES,
  newBlock,
  newStep,
  variables,
  preflight,
  validTrackingId,
  validEvent,
  migrate,
  FONTS,
  EVENTS,
  MOMENTS,
} from "../shared/schema.js";
import {
  ports,
  setTarget,
  edges,
  reachable,
  autoLayout,
  removeStep,
  duplicateStep,
  cloneBlock,
  progress,
} from "../shared/flow.js";
import { summarize, leadsFrom, withFollowUp, toCsv, STATUSES } from "../shared/analytics.js";
import { parseVideo } from "../shared/video.js";
import { NETWORKS } from "../shared/social.js";
import { translator } from "../shared/i18n.js";
import { embedCode } from "../shared/publish.js";
import { icon } from "./icons.js";
import { formatBar } from "./toolbar.js";
import { stripMarks } from "../shared/format.js";
import { ordersView } from "./orders.js";
import { hasShop, money } from "../shared/shop.js";
import { ordersFrom } from "../shared/analytics.js";
import { openLibrary, checkLogo } from "./library.js";
import { BUILDER_CSS } from "./style.js";

const VIEWS = ["build", "flow", "design", "orders", "leads", "results", "settings"];
const OPS = ["eq", "ne", "gt", "gte", "lt", "lte", "contains", "empty", "filled"];
const debounce = (fn, ms) => {
  let id;
  const f = () => {
    clearTimeout(id);
    id = setTimeout(fn, ms);
  };
  f.now = () => {
    clearTimeout(id);
    return fn();
  };
  return f;
};

/**
 * mountBuilder(element, options) => { getFunnel, setView, setTheme, refresh, destroy }
 *  funnel                       the quiz to edit
 *  lang                         language of the host app ('pt', 'en', 'pt-PT'...)
 *  words                        extra dictionaries, { es: {...} }
 *  theme                        'light' | 'dark'
 *  onSave(funnel)               Promise. Resolve { revision }. Reject with { code: 'conflict' } when another window saved first
 *  loadEvents()                 Promise<events> for results and contacts. Asked again every 5 s while one of them is open
 *  onPublish(funnel)            Promise<{ url }>
 *  uploadImage(file)            Promise<url>
 *  listVideos()                 Promise<[{ title, url, unlock?, vertical?, poster? }]> from the host's VSL builder. unlock: second when its button appears
 *  ownHosts                     hosts of the host's VSL player
 *  resolveVideo(link)           optional: { kind: 'file' | 'embed', src, provider, origin? } for links only the host understands
 *  download(name, text)         how the host saves a file
 *  onEvent(event)               events of the Test window (normally ignored)
 *  onBack()                     shows a "back to all quizzes" button
 *  loadContacts()               Promise<{ [key]: { status, note, removed } }>, the owner's follow-up of each contact
 *  saveContact(key, patch), removeContact(key)
 *  loadOrders()                 Promise<{ [number]: { status, note, invoice, removed } }>, the owner's follow-up of each order
 *  saveOrder(number, patch), removeOrder(number)
 *  saveFile(file)               optional: how the host saves a PDF. Resolve a message to show, or nothing
 *  secrets                      { status(): Promise<{ 'meta:123': '1a2b' }>, save(channel, id, token), remove(channel, id), test(channel, id, testCode): Promise<{ ok, message }> }
 */
export function mountBuilder(host, o) {
  const t = translator(o.lang, o.words),
    root = host.shadowRoot || host.attachShadow({ mode: "open" }),
    $ = (s) => root.querySelector(s),
    $$ = (s) => [...root.querySelectorAll(s)];
  let F = migrate(structuredClone(o.funnel)),
    view = o.view || "build",
    stepId = firstStep(F).id,
    blockId = null,
    alive = true;
  let undo = [],
    redo = [],
    mark = JSON.stringify(F),
    lastKey = "",
    lastAt = 0,
    range = 7,
    cam = null,
    videos = [],
    events = [],
    drag = null,
    panel = "",
    dirty = false,
    saving = false;
  if (o.theme) host.dataset.theme = o.theme;
  o.listVideos?.()
    .then((v) => {
      videos = v;
    })
    .catch(() => {});

  // ------------------------------------------------------------ changes, undo, saving
  const status = h("span", { class: "st", role: "status" });
  const say = (k, bad) => {
    status.textContent = k ? t(k) : "";
    status.classList.toggle("bad", !!bad);
  };
  let retry = 0;
  const save = debounce(async () => {
    if (!o.onSave || saving || !dirty) return;
    saving = true;
    dirty = false;
    say("s.saving");
    try {
      const r = await o.onSave(structuredClone(F));
      if (r?.revision !== undefined) {
        F.revision = r.revision;
      }
      retry = 0;
      say("s.saved");
    } catch (e) {
      if (e?.code === "conflict") {
        say("s.conflict", true);
        saving = true;
        return;
      }
      dirty = true;
      say("s.failed", true);
      if (alive) setTimeout(save, Math.min(60_000, 3000 * 2 ** retry++));
    }
    saving = false;
    if (dirty && !retry) save();
  }, 1200);
  // key: typing in one field makes a single undo step
  function commit(key = "") {
    const now = JSON.stringify(F);
    if (now === mark) return;
    if (!key || key !== lastKey || Date.now() - lastAt > 1500) {
      undo.push(mark);
      if (undo.length > 100) undo.shift();
    }
    redo = [];
    mark = now;
    lastKey = key;
    lastAt = Date.now();
    dirty = true;
    save();
    marks();
  }
  function travel(from, to) {
    if (!from.length) return;
    const rev = F.revision;
    to.push(mark);
    mark = from.pop();
    F = JSON.parse(mark);
    F.revision = rev;
    lastKey = "";
    dirty = true;
    if (!stepById(F, stepId)) stepId = firstStep(F).id;
    if (!block()) blockId = null;
    save();
    draw();
  }
  const video_ = (s) => o.resolveVideo?.(s) || parseVideo(s, { ownHosts: o.ownHosts });
  const step = () => stepById(F, stepId),
    block = () => step()?.blocks.find((b) => b.id === blockId);
  const marks = () => {
    const u = $("[data-u]"),
      r = $("[data-r]");
    if (u) {
      u.disabled = !undo.length;
      r.disabled = !redo.length;
    }
  };
  const ib = (name, label, onclick, extra = {}) =>
    h("button", {
      type: "button",
      class: "ib",
      title: label,
      "aria-label": label,
      onclick,
      html: icon(name, extra.size || 19),
      ...extra.attrs,
    });
  const bt = (label, onclick, cls = "", ic) =>
    h(
      "button",
      { type: "button", class: "bt " + cls, onclick },
      ic ? h("span", { html: icon(ic, 17), style: { display: "grid" } }) : null,
      label,
    );

  // ------------------------------------------------------------ shell
  const body = h("div", { class: "view" }),
    app = h("div", { class: "app" });
  root.replaceChildren(h("style", null, BUILDER_CSS + QUIZ_CSS), app);
  app.append(
    h(
      "div",
      { class: "bar" },
      o.onBack
        ? ib("back", t("h.back"), async () => {
            await save.now();
            o.onBack();
          })
        : null,
      h("input", {
        class: "name",
        "aria-label": t("x.title"),
        value: F.name,
        oninput: (e) => {
          F.name = e.target.value;
          commit("name");
        },
      }),
      ib("undo", t("a.undo"), () => travel(undo, redo), { attrs: { "data-u": "" } }),
      ib("redo", t("a.redo"), () => travel(redo, undo), { attrs: { "data-r": "" } }),
      h(
        "div",
        { class: "tabs", role: "tablist" },
        VIEWS.map((v) =>
          h(
            "button",
            { type: "button", role: "tab", "data-v": v, onclick: () => setView(v) },
            t("v." + v),
          ),
        ),
      ),
      status,
      // Extension point, added by this host: when the app gives onPreview, Test opens the
      // real page in a new tab instead of the phone-shaped dialog. Keep this line if a newer
      // version of the skill replaces this folder.
      bt(t("a.preview"), () => (o.onPreview ? o.onPreview() : test()), "", "play"),
      bt(t("a.publish"), publish, "go"),
    ),
    body,
  );
  const setView = (v) => {
    view = v;
    panel = "";
    draw();
  };

  function draw() {
    if (!alive) return;
    stopPoll();
    $(".name").value = F.name;
    marks();
    const shop = hasShop(F);
    if (view === "orders" && !shop) view = "build";
    $$("[data-v]").forEach((b) => {
      b.setAttribute("aria-selected", String(b.dataset.v === view));
      if (b.dataset.v === "orders") b.hidden = !shop;
    });
    ({
      build: drawBuild,
      flow: drawFlow,
      design: drawDesign,
      leads: drawLeads,
      orders: drawOrders,
      results: drawResults,
      settings: drawSettings,
    })[view]();
  }

  // ------------------------------------------------------------ dragging (mouse, pen and finger)
  // what: { kind: 'new', type } | { kind: 'move', id } | { kind: 'step', id }
  function startDrag(e, what, label, ic, cat, tap) {
    if (e.button) return;
    // With a finger the list must still scroll, so a component is picked up by holding it for a moment.
    const touch = e.pointerType === "touch" && what.kind === "new";
    let ready = !touch;
    if (!touch) e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX,
      y0 = e.clientY;
    let ghost, spot, scroll;
    const hold =
      touch &&
      setTimeout(() => {
        ready = holding = true;
        navigator.vibrate?.(12);
      }, 260);
    const move = (ev) => {
      if (!ready) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 9) {
          spot = null;
          end({ type: "pointercancel" });
        }
        return;
      }
      if (!ghost) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        ghost = h(
          "div",
          { class: "ghost", "data-c": cat },
          h("span", { class: "tile", html: icon(ic, 20) }),
          label,
        );
        app.append(ghost);
        drag = what;
        $$(".side.open").forEach((s) => {
          if (what.kind === "new") s.classList.remove("open");
        });
      }
      ghost.style.left = ev.clientX + "px";
      ghost.style.top = ev.clientY + "px";
      clearDrop();
      spot = findDrop(ev.clientX, ev.clientY, what);
      const st = $(".stage"),
        box = st?.getBoundingClientRect();
      clearInterval(scroll);
      if (box && what.kind !== "step") {
        const d = ev.clientY < box.top + 50 ? -14 : ev.clientY > box.bottom - 50 ? 14 : 0;
        if (d)
          scroll = setInterval(() => {
            st.scrollTop += d;
          }, 16);
      }
    };
    const end = (ev) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      removeEventListener("keydown", esc, true);
      clearTimeout(hold);
      holding = false;
      clearInterval(scroll);
      clearDrop();
      ghost?.remove();
      drag = null;
      if (!ghost) {
        if (ev.type === "pointerup") tap?.();
        return;
      }
      if (ev.type === "pointerup" && spot) spot.go();
    };
    const esc = (ev) => {
      if (ev.key === "Escape") {
        spot = null;
        end(ev);
      }
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    addEventListener("keydown", esc, true);
  }
  let holding = false;
  app.addEventListener(
    "touchmove",
    (e) => {
      if (holding) e.preventDefault();
    },
    { passive: false },
  );
  // Pull the page with the mouse, like a map. A short click still selects the component under it.
  function pull(e) {
    if (e.button || e.pointerType !== "mouse" || e.target.closest(".tools,input,textarea,select,a"))
      return;
    const st = e.currentTarget,
      y0 = e.clientY,
      top = st.scrollTop;
    let on = false;
    const move = (ev) => {
      if (!on && Math.abs(ev.clientY - y0) < 6) return;
      if (!on) {
        on = true;
        st.classList.add("pull");
      }
      st.scrollTop = top - (ev.clientY - y0);
    };
    const end = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      st.classList.remove("pull");
      if (on) {
        const stop = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        app.addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => app.removeEventListener("click", stop, { capture: true }), 60);
      }
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }
  const clearDrop = () => {
    $$(".line").forEach((l) => l.remove());
    $$(".into").forEach((n) => n.classList.remove("into"));
  };
  function findDrop(x, y, what) {
    const at = root.elementFromPoint(x, y);
    if (what.kind === "step") {
      const li = at?.closest(".steps li");
      if (!li) return null;
      const r = li.getBoundingClientRect(),
        after = y > r.top + r.height / 2,
        line = h("div", { class: "line" });
      after ? li.after(line) : li.before(line);
      return {
        go: () => {
          const from = F.steps.findIndex((s) => s.id === what.id),
            [s] = F.steps.splice(from, 1);
          let i = F.steps.findIndex((q) => q.id === li.dataset.s);
          if (i < 0) i = from;
          else if (after) i++;
          F.steps.splice(i, 0, s);
          commit();
          draw();
        },
      };
    }
    const node = at?.closest(".node");
    if (view === "flow") {
      if (node) {
        node.classList.add("into");
        return {
          go: () => {
            addBlock(what.type, node.dataset.s);
            drawFlow();
          },
        };
      }
      if (at?.closest(".flow") && !at.closest(".dock"))
        return {
          go: () => {
            const p = toWorld(x, y),
              s = newStep(t, `${t("d.step")} ${F.steps.length + 1}`, [newBlock(what.type, t)]);
            s.x = p.x - 118;
            s.y = p.y - 20;
            s.last = true;
            F.steps.push(s);
            stepId = s.id;
            commit();
            drawFlow();
          },
        };
      return null;
    }
    const main = $(".phone .qz-main");
    if (!main || !at?.closest(".stage")) return null;
    const items = [...main.querySelectorAll(".ed")].filter((el) => el.dataset.id !== what.id);
    let before = null;
    for (const el of items) {
      const r = el.getBoundingClientRect();
      if (
        y < r.top + r.height / 2 &&
        (!el.classList.contains("half") || x < r.left + r.width / 2 || y < r.top)
      ) {
        before = el;
        break;
      }
    }
    const line = h("div", { class: "line" });
    before ? before.before(line) : main.append(line);
    return {
      go: () => {
        const list = step().blocks,
          b =
            what.kind === "new"
              ? newBlock(what.type, t)
              : list.splice(
                  list.findIndex((q) => q.id === what.id),
                  1,
                )[0];
        const i = before ? list.findIndex((q) => q.id === before.dataset.id) : list.length;
        list.splice(i, 0, b);
        blockId = b.id;
        commit();
        draw();
      },
    };
  }
  function addBlock(type, sid = stepId) {
    const s = stepById(F, sid),
      b = newBlock(type, t),
      last = s.blocks.at(-1),
      at = last?.type === "button" && type !== "button" ? s.blocks.length - 1 : s.blocks.length;
    s.blocks.splice(at, 0, b);
    stepId = sid;
    blockId = b.id;
    commit();
    return b;
  }
  const palette = (tap) =>
    CATEGORIES.map((c) =>
      h(
        "div",
        null,
        h("p", { class: "cat" }, t("c." + c)),
        h(
          "div",
          { class: "pal", "data-c": c },
          Object.entries(CATALOG)
            .filter(([, d]) => d.cat === c)
            .map(([type]) =>
              h(
                "button",
                {
                  type: "button",
                  "data-type": type,
                  onpointerdown: (e) =>
                    startDrag(e, { kind: "new", type }, t("b." + type), type, c, () => tap(type)),
                  onkeydown: (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      tap(type);
                    }
                  },
                },
                h("span", { class: "tile", html: icon(type, 21) }),
                t("b." + type),
              ),
            ),
        ),
      ),
    );

  // ------------------------------------------------------------ builder view
  function drawBuild(keep) {
    const scroll = keep ? $(".stage")?.scrollTop : 0,
      left = keep ? $(".side")?.scrollTop : 0;
    const left_ = h(
      "aside",
      { class: "side" + (panel === "add" ? " open" : "") },
      h(
        "div",
        { class: "sec" },
        t("fl.steps"),
        ib("plus", t("a.addStep"), () => {
          const s = newStep(t, `${t("d.step")} ${F.steps.length + 1}`),
            i = F.steps.indexOf(step());
          F.steps.splice(i + 1, 0, s);
          if (step().last) {
            step().last = false;
            s.last = true;
          }
          s.x = (step().x || 0) + 320;
          s.y = step().y || 0;
          stepId = s.id;
          blockId = null;
          commit();
          draw();
        }),
      ),
      h(
        "ol",
        { class: "steps" },
        F.steps.map((s) =>
          h(
            "li",
            { "data-s": s.id, "aria-current": String(s.id === stepId) },
            h("button", {
              type: "button",
              class: "gr",
              "aria-label": `${t("a.drag")}: ${s.title}`,
              html: icon("grip", 16),
              onpointerdown: (e) =>
                startDrag(e, { kind: "step", id: s.id }, s.title, "metrics", "content"),
              onkeydown: (e) => {
                const d = { ArrowUp: -1, ArrowDown: 1 }[e.key],
                  i = F.steps.indexOf(s);
                if (d && F.steps[i + d]) {
                  e.preventDefault();
                  F.steps.splice(i, 1);
                  F.steps.splice(i + d, 0, s);
                  commit();
                  draw();
                  $(`.steps [data-s="${s.id}"] .gr`)?.focus();
                }
              },
            }),
            h(
              "button",
              {
                type: "button",
                class: "s",
                onclick: () => {
                  stepId = s.id;
                  blockId = null;
                  draw();
                },
              },
              s.title || "…",
            ),
            h("span", { class: "n" }, s.blocks.length),
          ),
        ),
      ),
      h("div", { class: "sec" }, t("fl.components")),
      palette((type) => {
        addBlock(type);
        panel = "edit";
        draw();
        $(".ed.on")?.scrollIntoView({ block: "center", behavior: "smooth" });
      }),
    );
    const right = h("aside", { class: "side r" + (panel === "edit" ? " open" : "") });
    const stage = h(
      "div",
      {
        class: "stage",
        tabindex: -1,
        onpointerdown: pull,
        onclick: (e) => {
          if (!e.target.closest(".ed") && blockId) {
            blockId = null;
            draw();
          }
        },
      },
      phone(),
    );
    body.replaceChildren(
      h(
        "div",
        { class: "build" },
        left_,
        stage,
        right,
        h(
          "div",
          { class: "menu" },
          bt(t("fl.components"), () => toggle("add"), "", "plus"),
          bt(t("v.settings"), () => toggle("edit"), "", "slider"),
        ),
      ),
    );
    stage.scrollTop = scroll || 0;
    left_.scrollTop = left || 0;
    drawProps(right);
  }
  const toggle = (p) => {
    panel = panel === p ? "" : p;
    $(".build .side:not(.r)").classList.toggle("open", panel === "add");
    $(".build .side.r").classList.toggle("open", panel === "edit");
  };
  // In the editor a variable shows by its name, so nobody wonders where the text went.
  // Extension point, added by this host: renderVideo travels into the editor's phone too,
  // so what the owner configures is what the owner sees. Keep it if the folder is replaced.
  const editCtx = () =>
    stillCtx(F, t, editorVars(), { resolveVideo: (s) => video_(s), renderVideo: o.renderVideo });
  function editable(b) {
    const ctx = editCtx();
    const el = h(
      "div",
      {
        class: "ed" + (b.width === 50 ? " half" : "") + (b.id === blockId ? " on" : ""),
        "data-id": b.id,
        tabindex: 0,
        role: "button",
        "aria-label": t("b." + b.type),
        onclick: (e) => {
          e.stopPropagation();
          if (blockId !== b.id) {
            blockId = b.id;
            panel = innerNarrow() ? "edit" : panel;
            drawBuild(true);
          }
        },
        onkeydown: (e) => {
          if (e.target !== el) return;
          if (e.key === "Enter") {
            blockId = b.id;
            drawBuild(true);
          }
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            drop(b);
          }
          if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            shift(b, e.key === "ArrowUp" ? -1 : 1);
          }
        },
      },
      renderBlock(ctx, b),
    );
    if (b.showIf?.when?.length || Number(b.delay))
      el.append(
        h(
          "span",
          { class: "cond" },
          [b.showIf?.when?.length ? t("fl.rule") + "…" : "", Number(b.delay) ? b.delay + "s" : ""]
            .filter(Boolean)
            .join(" · "),
        ),
      );
    if (b.id === blockId)
      el.append(
        h(
          "div",
          { class: "tools" },
          h("button", {
            type: "button",
            class: "gr",
            "aria-label": t("a.drag"),
            html: icon("grip", 16),
            onpointerdown: (e) =>
              startDrag(
                e,
                { kind: "move", id: b.id },
                t("b." + b.type),
                b.type,
                CATALOG[b.type].cat,
              ),
          }),
          [
            ["up", () => shift(b, -1)],
            ["down", () => shift(b, 1)],
            [
              "duplicate",
              () => {
                const c = cloneBlock(b),
                  l = step().blocks;
                l.splice(l.indexOf(b) + 1, 0, c);
                blockId = c.id;
                commit();
                drawBuild(true);
              },
            ],
            ["delete", () => drop(b)],
          ].map(([k, fn]) =>
            h("button", {
              type: "button",
              title: t("a." + k),
              "aria-label": t("a." + k),
              onclick: (e) => {
                e.stopPropagation();
                fn();
              },
              html: icon({ duplicate: "copy", delete: "trash" }[k] || k, 16),
            }),
          ),
        ),
      );
    return el;
  }
  const editorVars = () => Object.fromEntries(variables(F).map((v) => [v, `{${v}}`]));
  const innerNarrow = () => app.clientWidth <= 800;
  const drop = (b) => {
    step().blocks = step().blocks.filter((x) => x !== b);
    blockId = null;
    commit();
    drawBuild(true);
  };
  const shift = (b, d) => {
    const l = step().blocks,
      i = l.indexOf(b);
    if (!l[i + d]) return;
    l.splice(i, 1);
    l.splice(i + d, 0, b);
    commit();
    drawBuild(true);
  };
  function phone(live = true) {
    const s = step(),
      qz = h("div", { class: "qz" });
    applyTheme(qz, F.theme);
    const main = h(
      "div",
      { class: "qz-main" },
      live
        ? s.blocks.map(editable)
        : s.blocks.map((b) => {
            return renderBlock(editCtx(), b);
          }),
    );
    if (!s.blocks.length) main.append(h("div", { class: "drop" }, t("p.empty")));
    const st = { history: [s.id], stepId: s.id },
      bar = topBar(F, s, { value: progress(F, st), canBack: s.id !== F.startId, onBack() {}, t });
    if (bar) bar.inert = true;
    qz.append(
      ...[
        bar,
        main,
        F.theme.credit ? h("footer", { class: "qz-foot" }, F.theme.credit) : null,
      ].filter(Boolean),
    );
    return h("div", { class: "phone" }, h("div", { class: "screen" }, qz));
  }
  // Redraws only what changed, so typing in a panel never loses the cursor.
  function refreshBlock() {
    const b = block(),
      el = b && $(`.ed[data-id="${b.id}"]`);
    if (el) el.replaceWith(editable(b));
  }

  // ------------------------------------------------------------ property panel
  let n = 0;
  const field = (label, input, more) => {
    const id = "f" + ++n;
    if (input.matches?.("input,select,textarea")) input.id = id;
    return h(
      "div",
      { class: "f" },
      input.id ? h("label", { for: id }, label) : h("span", { class: "lb" }, label),
      input,
      more,
    );
  };
  const input = (value, on, attrs = {}) =>
    h(attrs.tall !== undefined || attrs.area ? "textarea" : "input", {
      class: "in" + (attrs.tall ? " tall" : ""),
      value: value ?? "",
      oninput: (e) => on(e.target.value, e.target),
      type: attrs.type,
      min: attrs.min,
      max: attrs.max,
      step: attrs.step,
      placeholder: attrs.placeholder,
      "aria-label": attrs.label,
      spellcheck: attrs.spellcheck,
    });
  const select = (value, list, on, label) => {
    const el = h(
      "select",
      { class: "in", "aria-label": label, onchange: (e) => on(e.target.value) },
      list.map(([v, w]) => h("option", { value: v }, w)),
    );
    el.value = value ?? "";
    return el;
  };
  const switcher = (label, value, on) =>
    h(
      "label",
      { class: "tg" },
      label,
      h("input", {
        type: "checkbox",
        role: "switch",
        checked: !!value,
        onchange: (e) => on(e.target.checked),
      }),
    );

  function imageInput(value, on) {
    const wrap = h(
      "div",
      { class: "row" },
      input(/^(data|art):/.test(value) ? "" : value, (v) => on(v.trim()), {
        placeholder: "https://",
        label: t("f.image"),
      }),
    );
    wrap.append(
      ib("library", t("a.library"), () =>
        openLibrary({
          t,
          dialog,
          value,
          pick: (v) => {
            on(v);
            drawBuildOrDesign();
          },
        }),
      ),
    );
    if (o.uploadImage) {
      const file = h("input", {
        type: "file",
        accept: "image/png,image/jpeg,image/webp,image/gif",
        hidden: true,
        onchange: async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          say("s.saving");
          try {
            on(await o.uploadImage(f));
            say("");
            drawBuildOrDesign();
          } catch {
            say("s.failed", true);
          }
        },
      });
      wrap.append(
        file,
        ib("image", t("a.upload"), () => file.click()),
      );
    }
    if (value)
      wrap.append(
        ib("trash", t("a.delete"), () => {
          on("");
          drawBuildOrDesign();
        }),
      );
    return wrap;
  }
  const drawBuildOrDesign = () => (view === "design" ? drawDesign() : drawBuild(true));
  function videoInput(value, on, whole) {
    const note = h("span", { class: "warn" }),
      test_ = (v) => {
        note.textContent = v && !video_(v) ? t("p.badVideo") : "";
      };
    test_(value);
    const box = input(
      value,
      (v) => {
        test_(v);
        on(v.trim());
      },
      { placeholder: "YouTube, Vimeo, VSL, .mp4", label: t("f.src") },
    );
    return h(
      "div",
      null,
      videos.length
        ? h(
            "div",
            { style: { "margin-bottom": "6px" } },
            select(
              videos.some((v) => v.url === value) ? value : "",
              [["", t("p.myVideos")], ...videos.map((v) => [v.url, v.title])],
              (v) => {
                if (v) {
                  box.value = v;
                  test_(v);
                  on(v);
                  whole?.(videos.find((x) => x.url === v));
                }
              },
              t("p.myVideos"),
            ),
          )
        : null,
      box,
      note,
    );
  }
  function targetInput(value, on, { own = false } = {}) {
    const wrap = h("div", { class: "tgt" }),
      redraw = (v) => {
        on(v);
        value = v;
        paint();
      };
    const paint = () => {
      const kind = value?.type || "",
        kids = [
          select(
            kind,
            [
              ["", t(own ? "t.next" : "t.none")],
              ["step", t("t.step")],
              ["url", t("t.url")],
              ["whatsapp", t("t.whatsapp")],
              ["end", t("t.end")],
            ],
            (k) =>
              redraw(
                k === ""
                  ? null
                  : k === "step"
                    ? { type: "step", id: F.steps.find((s) => s.id !== stepId)?.id || stepId }
                    : k === "url"
                      ? { type: "url", url: "", newTab: false, sidParam: "" }
                      : k === "whatsapp"
                        ? { type: "whatsapp", phone: "", message: "" }
                        : { type: "end" },
              ),
            t("f.target"),
          ),
        ];
      const set = (k) => (v) => {
        value[k] = v;
        on(value, k);
      };
      if (kind === "step")
        kids.push(
          select(
            value.id,
            F.steps.map((s) => [s.id, s.title || "…"]),
            set("id"),
            t("t.step"),
          ),
        );
      if (kind === "url")
        kids.push(
          input(value.url, set("url"), { placeholder: "https://", label: t("t.url") }),
          switcher(t("t.newTab"), value.newTab, set("newTab")),
          field(t("t.sidParam"), input(value.sidParam, set("sidParam"), { placeholder: "sck" })),
        );
      if (kind === "whatsapp")
        kids.push(
          input(value.phone, set("phone"), { placeholder: "+244 …", label: t("t.phone") }),
          input(value.message, set("message"), {
            area: true,
            placeholder: t("t.message"),
            label: t("t.message"),
          }),
        );
      wrap.replaceChildren(...kids.map((k) => h("div", { style: { "margin-bottom": "6px" } }, k)));
    };
    paint();
    return wrap;
  }
  function ruleInput(rule, on) {
    const wrap = h("div"),
      vars = variables(F);
    const paint = () => {
      rule ??= { match: "all", when: [] };
      wrap.replaceChildren(
        ...[
          rule.when.length > 1
            ? h(
                "div",
                { class: "row", style: { "margin-bottom": "6px" } },
                h("span", { class: "hint" }, t("p.match")),
                select(
                  rule.match,
                  [
                    ["all", t("p.all")],
                    ["any", t("p.any")],
                  ],
                  (v) => {
                    rule.match = v;
                    on(rule);
                  },
                  t("p.match"),
                ),
              )
            : null,
          ...rule.when.map((c, i) =>
            h(
              "div",
              { style: { "margin-bottom": "8px" } },
              h(
                "div",
                { class: "row" },
                select(
                  c.var,
                  [...new Set([c.var, ...vars])].map((v) => [v, v]),
                  (v) => {
                    c.var = v;
                    on(rule);
                    paint();
                  },
                  t("f.name"),
                ),
                ib("trash", t("a.delete"), () => {
                  rule.when.splice(i, 1);
                  on(rule.when.length ? rule : null);
                  if (!rule.when.length) rule = null;
                  paint();
                }),
              ),
              h(
                "div",
                { class: "row", style: { "margin-top": "5px" } },
                select(
                  c.op,
                  OPS.map((x) => [x, t("op." + x)]),
                  (v) => {
                    c.op = v;
                    on(rule);
                    paint();
                  },
                  t("fl.rule"),
                ),
                ["empty", "filled"].includes(c.op)
                  ? null
                  : c.var === "profile" && F.profiles.length
                    ? select(
                        c.value,
                        [["", "…"], ...F.profiles.map((p) => [p.name, p.name])],
                        (v) => {
                          c.value = v;
                          on(rule);
                        },
                        t("f.value"),
                      )
                    : input(
                        c.value,
                        (v) => {
                          c.value = v;
                          on(rule);
                        },
                        { label: t("f.value") },
                      ),
              ),
            ),
          ),
          bt(
            t("p.addCond"),
            () => {
              rule.when.push({ var: "score", op: "gte", value: "10" });
              on(rule);
              paint();
            },
            "",
            "plus",
          ),
        ].filter(Boolean),
      );
    };
    paint();
    return wrap;
  }
  function items(list, spec, on, open) {
    const wrap = h("div");
    let opened = open ?? -1;
    const paint = () =>
      wrap.replaceChildren(
        ...list.map((it, i) => {
          const name = h(
            "span",
            null,
            [
              it.emoji,
              stripMarks(it.label) ||
                it.name ||
                it.code ||
                stripMarks(it.text) ||
                it.q ||
                it.value ||
                NETWORKS[it.network]?.name ||
                `${i + 1}`,
            ]
              .filter(Boolean)
              .join(" "),
          );
          const d = h(
            "details",
            { class: "it", open: opened === i },
            h(
              "summary",
              null,
              name,
              ib(
                "up",
                t("a.up"),
                (e) => {
                  e.preventDefault();
                  if (i) {
                    list.splice(i - 1, 0, list.splice(i, 1)[0]);
                    opened = -1;
                    on();
                    paint();
                  }
                },
                { size: 15 },
              ),
              ib(
                "down",
                t("a.down"),
                (e) => {
                  e.preventDefault();
                  if (i < list.length - 1) {
                    list.splice(i + 1, 0, list.splice(i, 1)[0]);
                    opened = -1;
                    on();
                    paint();
                  }
                },
                { size: 15 },
              ),
              ib(
                "trash",
                t("a.delete"),
                (e) => {
                  e.preventDefault();
                  list.splice(i, 1);
                  opened = -1;
                  on();
                  paint();
                },
                { size: 15 },
              ),
            ),
          );
          const fill = () => {
            if (d.children.length < 2)
              d.append(
                h(
                  "div",
                  null,
                  spec.item.map((f) =>
                    propInput(f, it, () => {
                      name.textContent = [
                        it.emoji,
                        stripMarks(it.label) ||
                          it.name ||
                          it.code ||
                          stripMarks(it.text) ||
                          it.q ||
                          it.value ||
                          NETWORKS[it.network]?.name ||
                          `${i + 1}`,
                      ]
                        .filter(Boolean)
                        .join(" ");
                      on(f.key);
                    }),
                  ),
                ),
              );
          };
          if (opened === i) fill();
          d.addEventListener("toggle", () => {
            if (d.open) {
              fill();
              opened = i;
            }
          });
          return d;
        }),
        bt(
          t("a.add"),
          () => {
            list.push(spec.make(t));
            opened = list.length - 1;
            on();
            paint();
          },
          "",
          "plus",
        ),
      );
    paint();
    return wrap;
  }
  const fmt = { t, primary: () => F.theme.primary };
  function propInput(f, p, on) {
    if (f.if) {
      const [k, ...v] = [].concat(f.if);
      if (v.length ? !v.includes(p[k]) : !p[k]) return null;
    }
    const set = (v) => {
        p[f.key] = v;
        on(f.key);
      },
      label = t("f." + (f.label || f.key)),
      v = p[f.key];
    switch (f.kind) {
      case "toggle":
        return switcher(label, v, set);
      case "select":
        return field(
          label,
          select(
            v,
            f.values.map((x) => [
              x,
              f.key === "network"
                ? NETWORKS[x].name
                : f.key === "ratio" && x !== "auto"
                  ? x
                  : t("o." + x),
            ]),
            set,
          ),
        );
      case "number":
        return field(
          label,
          input(v, (x) => set(x === "" ? 0 : Number(x)), { type: "number", step: "any" }),
        );
      case "image":
        return field(label, imageInput(v, set));
      case "video":
        return field(
          label,
          videoInput(v, set, (o_) => {
            for (const k of ["unlock", "vertical", "poster"])
              if (o_[k] !== undefined && k in p) p[k] = o_[k];
            if (Number(o_.unlock) > 0 && "gate" in p) p.gate = true;
            on(f.key);
            drawProps();
          }),
        );
      case "time": {
        const mm = Math.floor(v / 60),
          ss = Math.round(v % 60),
          put = () => set((Number(a.value) || 0) * 60 + (Number(z.value) || 0)),
          a = input(mm, put, { type: "number", min: 0, label: t("p.min") }),
          z = input(ss, put, { type: "number", min: 0, max: 59, label: t("p.sec") });
        return field(
          label,
          h("div", { class: "row" }, a, t("p.min"), z, t("p.sec")),
          h("p", { class: "hint" }, t("p.unlockHelp")),
        );
      }
      case "color":
        return field(
          label,
          h(
            "div",
            { class: "row" },
            h("input", {
              type: "color",
              class: "in",
              style: { flex: "0 0 56px" },
              "aria-label": label,
              value: v || F.theme.primary,
              oninput: (e) => set(e.target.value),
            }),
            h("span", { class: "hint", style: { flex: 1 } }, v ? v : t("p.themeColor")),
            v
              ? ib(
                  "undo",
                  t("p.themeColor"),
                  () => {
                    set("");
                    drawProps();
                  },
                  { size: 16 },
                )
              : null,
          ),
        );
      case "target":
        return field(
          label,
          targetInput(v, (x) => set(x)),
        );
      case "profile":
        return F.profiles.length
          ? field(
              label,
              select(v, [["", t("p.none")], ...F.profiles.map((x) => [x.id, x.name])], set),
            )
          : null;
      case "items":
        return field(
          label,
          items(v, f, () => on(f.key)),
        );
      case "var":
        return field(
          label,
          input(
            v,
            (x, el) => {
              const clean = x
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^\w]/g, "_")
                .replace(/^(\d)/, "_$1");
              if (clean !== x) el.value = clean;
              set(clean);
            },
            { spellcheck: "false" },
          ),
        );
      case "day":
        return field(label, input(v, set, { type: "date" }));
      case "datetime":
        return field(label, input(v, set, { type: "datetime-local" }));
      case "event":
        return field(label, eventInput(v, set, true));
      case "code":
        return field(label, input(v, set, { tall: true, spellcheck: "false" }));
      case "textarea": {
        const el = input(v, set, { area: true, tall: !!f.tall });
        const pick = select(
          "",
          [["", t("p.insertVar")], ...variables(F).map((x) => [x, x])],
          (x) => {
            if (x) {
              el.setRangeText(`{{${x}}}`, el.selectionStart, el.selectionEnd, "end");
              set(el.value);
              pick.value = "";
              el.focus();
            }
          },
          t("p.insertVar"),
        );
        return field(label, el, h("div", null, f.rich ? formatBar(el, set, fmt) : null, pick));
      }
      default: {
        const el = input(v, set);
        return field(label, el, f.rich ? formatBar(el, set, fmt) : null);
      }
    }
  }
  const listId = "ev" + uid();
  function eventInput(value, on, optional) {
    const el = input(
      value,
      (v) => {
        const c = v.replace(/\W/g, "");
        if (c !== v) el.value = c;
        el.classList.toggle("bad", c ? !validEvent(c) : !optional);
        on(c);
      },
      { label: t("x.event"), placeholder: "Lead", spellcheck: "false" },
    );
    el.setAttribute("list", listId);
    el.classList.toggle("bad", value ? !validEvent(value) : !optional);
    return el;
  }
  app.append(
    h(
      "datalist",
      { id: listId },
      EVENTS.map((x) => h("option", { value: x })),
    ),
  );

  function drawProps(box = $(".side.r")) {
    if (!box) return;
    const b = block(),
      s = step();
    if (b) {
      const def = CATALOG[b.type],
        on = (key) => {
          commit(b.id + key);
          refreshBlock();
          if (["multiple", "mode", "style", "gate"].includes(key) && def.fields.some((f) => f.if))
            drawProps();
        };
      box.replaceChildren(
        ...[
          h(
            "div",
            { class: "row", "data-c": def.cat, style: { "margin-bottom": "16px" } },
            h("span", { class: "tile", html: icon(b.type, 21) }),
            h("h2", null, t("b." + b.type)),
          ),
          ...def.fields.map((f) => propInput(f, b.props, on)),
          h("hr"),
          h("h3", { style: { "margin-bottom": "10px" } }, t("p.common")),
          field(
            t("p.width"),
            select(
              String(b.width),
              [
                ["100", "100%"],
                ["50", "50%"],
              ],
              (v) => {
                b.width = Number(v);
                commit();
                drawBuild(true);
              },
            ),
          ),
          field(
            t("p.delay"),
            input(
              b.delay,
              (v) => {
                b.delay = Number(v) || 0;
                commit(b.id + "delay");
                refreshBlock();
              },
              { type: "number", min: 0 },
            ),
          ),
          field(
            t("p.delayFrom"),
            select(
              b.delayFrom,
              [
                ["step", t("p.fromStep")],
                ["video", t("p.fromVideo")],
              ],
              (v) => {
                b.delayFrom = v;
                commit();
              },
            ),
          ),
          field(
            t("p.showIf"),
            ruleInput(b.showIf, (r) => {
              b.showIf = r;
              commit(b.id + "rule");
              refreshBlock();
            }),
          ),
        ].filter(Boolean),
      );
    } else {
      box.replaceChildren(
        h("h2", { style: { "margin-bottom": "4px" } }, t("p.step")),
        h("p", { class: "hint", style: { "margin-bottom": "16px" } }, t("p.pick")),
        s.note
          ? h(
              "div",
              { class: "tip" },
              h(
                "div",
                { class: "row" },
                h("b", { style: { flex: 1 } }, t("h.tip")),
                ib(
                  "close",
                  t("a.close"),
                  () => {
                    delete s.note;
                    commit();
                    drawProps();
                  },
                  { size: 15 },
                ),
              ),
              h("p", null, s.note),
            )
          : "",
        ...stepProps(s),
        h(
          "div",
          { class: "row" },
          bt(
            t("a.duplicate"),
            () => {
              stepId = duplicateStep(F, s.id).id;
              commit();
              draw();
            },
            "",
            "copy",
          ),
          F.steps.length > 1
            ? bt(
                t("a.delete"),
                () => {
                  const i = F.steps.indexOf(s);
                  removeStep(F, s.id);
                  stepId = F.steps[Math.max(0, i - 1)].id;
                  commit();
                  draw();
                },
                "",
                "trash",
              )
            : null,
        ),
        F.startId !== s.id
          ? h(
              "div",
              { style: { "margin-top": "8px" } },
              bt(
                t("a.start"),
                () => {
                  F.startId = s.id;
                  commit();
                  draw();
                },
                "",
                "flag",
              ),
            )
          : "",
      );
    }
  }
  function stepProps(s) {
    const over = (k) =>
      switcher(
        t({ logo: "ds.showLogo", progress: "ds.showProgress", back: "ds.showBack" }[k]),
        s.header?.[k] ?? F.header[k],
        (v) => {
          s.header = { ...(s.header || {}), [k]: v };
          commit();
          drawBuild(true);
        },
      );
    return [
      field(
        t("p.title"),
        input(s.title, (v) => {
          s.title = v;
          commit(s.id + "title");
          const el = $(`.steps [data-s="${s.id}"] .s`);
          if (el) el.textContent = v || "…";
        }),
      ),
      over("logo"),
      over("progress"),
      over("back"),
      h("hr"),
      h("h3", { style: { "margin-bottom": "10px" } }, t("p.routes")),
      ...(s.routes || []).map((r, i) =>
        h(
          "details",
          { class: "it", open: true },
          h(
            "summary",
            null,
            h("span", null, `${t("fl.rule")} ${i + 1}`),
            ib(
              "trash",
              t("a.delete"),
              (e) => {
                e.preventDefault();
                s.routes.splice(i, 1);
                commit();
                drawProps();
              },
              { size: 15 },
            ),
          ),
          h(
            "div",
            null,
            ruleInput(r.rule, (x) => {
              r.rule = x;
              commit(r.id);
            }),
            h("div", { style: { height: "8px" } }),
            field(
              t("f.target"),
              targetInput(r.target, (x) => {
                r.target = x;
                commit(r.id + "t");
              }),
            ),
          ),
        ),
      ),
      h(
        "div",
        { style: { "margin-bottom": "14px" } },
        bt(
          t("p.addRoute"),
          () => {
            (s.routes ??= []).push({
              id: uid("r"),
              rule: { match: "all", when: [{ var: "score", op: "gte", value: "10" }] },
              target: null,
            });
            commit();
            drawProps();
          },
          "",
          "plus",
        ),
      ),
      field(
        t("p.default"),
        targetInput(
          s.next,
          (x) => {
            s.next = x;
            commit(s.id + "next");
          },
          { own: true },
        ),
      ),
      switcher(t("p.last"), s.last, (v) => {
        s.last = v;
        commit();
      }),
    ];
  }

  // ------------------------------------------------------------ flow view
  const toWorld = (x, y) => {
    const r = $(".flow").getBoundingClientRect();
    return { x: (x - r.left - cam.x) / cam.z, y: (y - r.top - cam.y) / cam.z };
  };
  const place = () => {
    const w = $(".world");
    if (!w) return;
    w.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
    const f = $(".flow");
    f.style.backgroundPosition = `${cam.x}px ${cam.y}px`;
    f.style.backgroundSize = `${22 * cam.z}px ${22 * cam.z}px`;
    $("[data-z]").textContent = Math.round(cam.z * 100) + "%";
  };
  function zoom(k, x, y) {
    const r = $(".flow").getBoundingClientRect();
    x ??= r.left + r.width / 2;
    y ??= r.top + r.height / 2;
    const p = toWorld(x, y);
    cam.z = Math.max(0.2, Math.min(2, cam.z * k));
    cam.x = x - r.left - p.x * cam.z;
    cam.y = y - r.top - p.y * cam.z;
    place();
  }
  function fit() {
    const f = $(".flow"),
      nodes = $$(".node");
    if (!nodes.length) return;
    const xs = F.steps.map((s) => s.x),
      ys = F.steps.map((s) => s.y),
      x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      x1 = Math.max(...xs) + 250,
      y1 = Math.max(
        ...F.steps.map((s) => s.y + ($(`.node[data-s="${s.id}"]`)?.offsetHeight || 150)),
      );
    const narrow = innerNarrow(),
      W = f.clientWidth - (narrow ? 30 : 270),
      H = f.clientHeight - (narrow ? 190 : 140);
    cam = { z: Math.max(0.2, Math.min(1, W / (x1 - x0), H / (y1 - y0))) };
    cam.x = 24 + (W - (x1 - x0) * cam.z) / 2 - x0 * cam.z;
    cam.y = 66 + Math.max(0, (H - (y1 - y0) * cam.z) / 2) - y0 * cam.z;
    place();
  }
  // A long quiz opens readable at its first step instead of tiny.
  function openAtStart() {
    const f = $(".flow"),
      s = firstStep(F);
    cam.z = 0.8;
    cam.x = 28 - s.x * 0.8;
    cam.y = f.clientHeight * 0.42 - (s.y + 80) * 0.8;
    place();
  }
  function drawFlow() {
    if (F.steps.length > 1 && F.steps.every((s) => !s.x && !s.y)) autoLayout(F);
    const seen = reachable(F),
      world = h("div", { class: "world" });
    const wires = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    wires.setAttribute("class", "wires");
    world.append(wires, ...F.steps.map((s) => node(s, seen)));
    const flow = h(
      "div",
      {
        class: "flow",
        onpointerdown: pan,
        onwheel: (e) => {
          if (e.target.closest(".dock")) return;
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY / 300), e.clientX, e.clientY);
          else {
            cam.x -= e.deltaX;
            cam.y -= e.deltaY;
            place();
          }
        },
      },
      world,
      h(
        "div",
        { class: "dock tl" },
        bt(
          t("a.addStep"),
          () => {
            const r = $(".flow").getBoundingClientRect(),
              p = toWorld(r.left + r.width / 2 - 100, r.top + r.height / 2),
              s = newStep(t, `${t("d.step")} ${F.steps.length + 1}`);
            s.x = p.x - 118;
            s.y = p.y;
            s.last = true;
            F.steps.push(s);
            stepId = s.id;
            commit();
            drawFlow();
          },
          "go",
          "plus",
        ),
        bt(
          t("a.arrange"),
          () => {
            autoLayout(F);
            commit();
            drawFlow();
            fit();
          },
          "",
          "arrange",
        ),
      ),
      h(
        "div",
        { class: "dock bl" },
        ib("minus", t("a.zoomOut"), () => zoom(0.8)),
        h("span", {
          "data-z": "",
          style: { width: "44px", "text-align": "center", "font-size": "13px" },
        }),
        ib("plus", t("a.zoomIn"), () => zoom(1.25)),
        ib("fit", t("a.fit"), fit),
      ),
      h(
        "div",
        { class: "dock pl" },
        h("div", { class: "sec" }, t("fl.components")),
        palette((type) => {
          addBlock(type);
          drawFlow();
        }),
      ),
      F.steps.length < 4 ? h("div", { class: "dock hi" }, t("fl.hint")) : null,
    );
    body.replaceChildren(flow);
    if (cam) place();
    else {
      cam = { x: 0, y: 0, z: 1 };
      fit();
      if (cam.z < 0.7) openAtStart();
    }
    wire();
  }
  function node(s, seen) {
    const all = ports(s),
      port = (p, cat) =>
        h("button", {
          type: "button",
          class: "pt" + (p.target ? " set" : ""),
          "data-c": cat,
          "data-p": p.key,
          "aria-label": `${t("f.target")}: ${p.label || t("fl.default")}`,
          onpointerdown: (e) => connect(e, s, p),
          onkeydown: (e) => {
            if (e.key === "Enter") {
              stepId = s.id;
              blockId = p.blockId || null;
              setView("build");
            }
          },
        });
    const tail = (p) =>
      p.target && p.target.type !== "step"
        ? " → " +
          (p.target.type === "url"
            ? (p.target.url || "…").replace(/^https?:\/\//, "")
            : t("t." + p.target.type))
        : "";
    return h(
      "div",
      {
        class: "node" + (s.id === stepId ? " on" : "") + (seen.has(s.id) ? "" : " lost"),
        "data-s": s.id,
        style: { left: s.x + "px", top: s.y + "px" },
        onpointerdown: (e) => moveNode(e, s),
        ondblclick: () => {
          stepId = s.id;
          blockId = null;
          setView("build");
        },
      },
      h(
        "header",
        null,
        F.startId === s.id ? h("span", { class: "pill" }, t("fl.start")) : null,
        h("b", { title: s.title }, s.title || "…"),
        ib(
          "edit",
          t("a.edit"),
          () => {
            stepId = s.id;
            blockId = null;
            setView("build");
          },
          { size: 16 },
        ),
        F.steps.length > 1
          ? ib(
              "trash",
              t("a.delete"),
              () => {
                removeStep(F, s.id);
                if (stepId === s.id) stepId = F.steps[0].id;
                commit();
                drawFlow();
              },
              { size: 16 },
            )
          : null,
      ),
      s.blocks.map((b) => [
        h(
          "div",
          { class: "nb", "data-c": CATALOG[b.type].cat },
          h("span", { style: { flex: "none", display: "grid" }, html: icon(b.type, 16) }),
          h("span", null, plain(b)),
          all.filter((p) => p.key === "b:" + b.id).map((p) => port(p, "action")),
        ),
        isChoice(b) && !b.props.multiple
          ? b.props.options.map((op) => {
              const p = all.find((x) => x.key === `o:${b.id}:${op.id}`);
              return h(
                "div",
                { class: "no" },
                h(
                  "span",
                  null,
                  [op.emoji, stripMarks(op.label)].filter(Boolean).join(" ") + tail(p),
                ),
                port(p, "question"),
              );
            })
          : null,
      ]),
      all
        .filter((p) => p.route)
        .map((p) =>
          h(
            "div",
            { class: "no", style: { "padding-inline-start": "12px" } },
            h(
              "span",
              null,
              `${t("fl.rule")} ${(p.rule?.when || []).map((c) => `${c.var} ${t("op." + c.op)} ${c.value ?? ""}`).join(p.rule?.match === "any" ? " / " : " + ")}`,
            ),
            port(p, "result"),
          ),
        ),
      h(
        "div",
        { class: "no def" },
        h(
          "span",
          null,
          seen.has(s.id)
            ? s.last && !s.next
              ? t("fl.end")
              : t("fl.default") + tail(all.at(-1))
            : h("span", { class: "warn" }, t("fl.unreachable")),
        ),
        port(all.at(-1)),
      ),
    );
  }
  const plain = (b) => {
    const p = b.props,
      x = p.question || p.text || p.title;
    const div = document.createElement("div");
    div.innerHTML = rich(x || "", editorVars());
    return div.textContent.trim() || t("b." + b.type);
  };
  function portAt(sid, key) {
    const el = $(`.node[data-s="${sid}"] [data-p="${key}"]`),
      n = el?.closest(".node");
    if (!el) return null;
    let y = 14,
      q = el;
    while (q && q !== n) {
      y += q.offsetTop;
      q = q.offsetParent;
    }
    return { x: parseFloat(n.style.left) + 238, y: parseFloat(n.style.top) + y };
  }
  const curve = (a, b) => {
    const back = b.x < a.x + 30,
      d = back ? 90 : Math.max(40, (b.x - a.x) / 2);
    return `M${a.x} ${a.y}C${a.x + d} ${a.y + (back ? 70 : 0)} ${b.x - d} ${b.y + (back ? 70 : 0)} ${b.x} ${b.y}`;
  };
  function wire(temp) {
    const svg = $(".wires");
    if (!svg) return;
    svg.replaceChildren();
    const color = { o: "question", b: "action", r: "result" };
    for (const e of edges(F)) {
      const a = portAt(e.from, e.key),
        n = $(`.node[data-s="${e.to}"]`);
      if (!a || !n) continue;
      const d = curve(a, { x: parseFloat(n.style.left) - 2, y: parseFloat(n.style.top) + 22 });
      svg.append(
        h(
          "g",
          { "data-c": color[e.key[0]] },
          h("path", { class: "w" + (e.implicit ? " imp" : ""), d }),
          h("circle", {
            cx: parseFloat(n.style.left),
            cy: parseFloat(n.style.top) + 22,
            r: 4,
            style: { fill: "var(--k,var(--mute))" },
          }),
          e.implicit
            ? null
            : h(
                "path",
                {
                  class: "hit",
                  d,
                  onclick: () => {
                    setTarget(F, e.from, e.key, null);
                    commit();
                    drawFlow();
                  },
                },
                h("title", null, t("a.disconnect")),
              ),
        ),
      );
    }
    if (temp)
      svg.append(
        h("path", { class: "w", d: curve(...temp), style: { stroke: "var(--acc)", opacity: 1 } }),
      );
  }
  function track(e, move, up) {
    e.stopPropagation();
    let moved = false;
    const x0 = e.clientX,
      y0 = e.clientY;
    const m = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      moved = true;
      move(ev, ev.clientX - x0, ev.clientY - y0);
    };
    const u = (ev) => {
      removeEventListener("pointermove", m);
      removeEventListener("pointerup", u);
      removeEventListener("pointercancel", u);
      up(ev, moved && ev.type === "pointerup");
    };
    addEventListener("pointermove", m);
    addEventListener("pointerup", u);
    addEventListener("pointercancel", u);
  }
  const fingers = new Map();
  function pan(e) {
    if (e.target.closest(".dock,.node,.hit")) return;
    fingers.set(e.pointerId, e);
    const c = { ...cam };
    let gap = 0;
    $(".flow").classList.add("pan");
    track(
      e,
      (ev, dx, dy) => {
        // two fingers zoom, one moves
        fingers.set(ev.pointerId, ev);
        if (fingers.size > 1) {
          const [a, b] = [...fingers.values()],
            g = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          if (gap) zoom(g / gap, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
          gap = g;
          return;
        }
        cam.x = c.x + dx;
        cam.y = c.y + dy;
        place();
      },
      (ev) => {
        fingers.delete(ev.pointerId);
        $(".flow")?.classList.remove("pan");
      },
    );
  }
  function moveNode(e, s) {
    if (e.target.closest("button") || e.button) return;
    const el = e.target.closest(".node"),
      x = s.x,
      y = s.y;
    $$(".node.on").forEach((n_) => n_.classList.remove("on"));
    el.classList.add("on");
    stepId = s.id;
    track(
      e,
      (_ev, dx, dy) => {
        s.x = Math.round(x + dx / cam.z);
        s.y = Math.round(y + dy / cam.z);
        el.style.left = s.x + "px";
        el.style.top = s.y + "px";
        wire();
      },
      () => commit(),
    );
  }
  function connect(e, s, p) {
    if (e.button) return;
    e.preventDefault();
    const a = portAt(s.id, p.key);
    track(
      e,
      (ev) => {
        const to = root.elementFromPoint(ev.clientX, ev.clientY)?.closest(".node");
        $$(".into").forEach((x) => x.classList.remove("into"));
        if (to && to.dataset.s !== s.id) to.classList.add("into");
        wire([a, toWorld(ev.clientX, ev.clientY)]);
      },
      (ev, moved) => {
        if (!moved) {
          wire();
          return;
        }
        const at = root.elementFromPoint(ev.clientX, ev.clientY),
          to = at?.closest(".node");
        if (to && to.dataset.s !== s.id) {
          setTarget(F, s.id, p.key, { type: "step", id: to.dataset.s });
          if (p.key === "next") s.last = false;
          commit();
        } else if (!to && at?.closest(".flow") && !at.closest(".dock")) {
          const w = toWorld(ev.clientX, ev.clientY),
            q = newStep(t, `${t("d.step")} ${F.steps.length + 1}`);
          q.x = w.x;
          q.y = w.y - 22;
          q.last = true;
          F.steps.push(q);
          setTarget(F, s.id, p.key, { type: "step", id: q.id });
          if (p.key === "next") s.last = false;
          stepId = q.id;
          commit();
        }
        drawFlow();
      },
    );
  }

  // ------------------------------------------------------------ design view
  const lum = (c) => {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
    if (!m) return 1;
    const [r, g, b] = m.slice(1).map((x) => {
      const v = parseInt(x, 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  function logoInput(T, upd) {
    const err = h("p", { class: "warn", role: "alert" });
    const take = async (f) => {
      if (!f) return;
      const bad = await checkLogo(f);
      if (bad) {
        err.textContent = t(bad);
        return;
      }
      try {
        T.logo = await o.uploadImage(f, "logo");
        F.header.logo = true;
        upd("logo");
        drawDesign();
      } catch {
        err.textContent = t("s.failed");
      }
    };
    const file = h("input", {
      type: "file",
      accept: ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp",
      hidden: true,
      "data-logo": "",
      onchange: (e) => take(e.target.files[0]),
    });
    const box = h(
      "div",
      {
        class: "logo" + (T.logo ? " has" : ""),
        ondragover: (e) => {
          e.preventDefault();
          box.classList.add("over");
        },
        ondragleave: () => box.classList.remove("over"),
        ondrop: (e) => {
          e.preventDefault();
          box.classList.remove("over");
          take(e.dataTransfer.files[0]);
        },
      },
      T.logo ? h("img", { src: T.logo, alt: t("ds.logo") }) : null,
      h(
        "div",
        { class: "row" },
        bt(
          t(T.logo ? "logo.change" : "logo.pick"),
          () => file.click(),
          T.logo ? "" : "go",
          "image",
        ),
        T.logo
          ? ib("trash", t("a.delete"), () => {
              T.logo = "";
              upd("logo");
              drawDesign();
            })
          : null,
      ),
      file,
      h("p", { class: "hint" }, t("logo.help")),
      err,
    );
    return box;
  }
  function drawDesign() {
    const T = F.theme,
      warn = h("p", { class: "warn", style: { "margin-bottom": "10px" } }),
      stage = h("div", { class: "stage", onpointerdown: pull });
    const top = $(".split .side")?.scrollTop || 0,
      upd = (k) => {
        commit("ds" + k);
        stage.replaceChildren(phone(false));
        warn.textContent = contrast(T.primary, T.onPrimary) < 4 ? t("ds.contrast") : "";
      };
    const color = (k) =>
      field(
        t("ds." + k),
        h(
          "div",
          { class: "row" },
          h("input", {
            type: "color",
            class: "in",
            style: { flex: "0 0 56px" },
            "aria-label": t("ds." + k),
            value: T[k],
            oninput: (e) => {
              T[k] = e.target.value;
              e.target.nextSibling.value = T[k];
              upd(k);
            },
          }),
          input(
            T[k],
            (v) => {
              if (/^#[0-9a-f]{6}$/i.test(v)) {
                T[k] = v;
                upd(k);
              }
            },
            { label: t("ds." + k), spellcheck: "false" },
          ),
        ),
      );
    const range_ = (k, min, max) =>
      field(
        `${t("ds." + k)}`,
        h("input", {
          type: "range",
          min,
          max,
          value: T[k],
          style: { width: "100%", "accent-color": "var(--acc)" },
          oninput: (e) => {
            T[k] = Number(e.target.value);
            upd(k);
          },
        }),
      );
    const pick_ = (k, l) =>
      field(
        t("ds." + k),
        select(
          T[k],
          l.map((x) => [x, t("o." + x)]),
          (v) => {
            T[k] = v;
            upd(k);
          },
        ),
      );
    const head = (k, l) =>
      switcher(t(l), F.header[k], (v) => {
        F.header[k] = v;
        upd(k);
      });
    body.replaceChildren(
      h(
        "div",
        { class: "split" },
        h(
          "aside",
          { class: "side" },
          h("h2", { style: { "margin-bottom": "12px" } }, t("ds.colors")),
          ["primary", "onPrimary", "bg", "text", "surface"].map(color),
          warn,
          h("hr"),
          h("h2", { style: { "margin-bottom": "12px" } }, t("ds.type")),
          field(
            t("ds.font"),
            select(
              T.font,
              Object.keys(FONTS).map((k) => [k, t("o." + k)]),
              (v) => {
                T.font = v;
                upd("font");
              },
            ),
          ),
          range_("radius", 0, 28),
          range_("width", 360, 720),
          pick_("cards", ["flat", "shadow", "relief"]),
          pick_("motion", ["slide", "side", "fade", "zoom", "none"]),
          h("hr"),
          h("h2", { style: { "margin-bottom": "12px" } }, t("ds.header")),
          field(t("ds.logo"), logoInput(T, upd)),
          T.logo ? range_("logoHeight", 20, 140) : "",
          pick_("logoAlign", ["center", "left"]),
          pick_("bar", ["inside", "top"]),
          head("logo", "ds.showLogo"),
          head("progress", "ds.showProgress"),
          head("back", "ds.showBack"),
          hasShop(F) ? head("cart", "ds.showCart") : "",
          field(
            t("ds.credit"),
            input(T.credit, (v) => {
              T.credit = v;
              upd("credit");
            }),
          ),
        ),
        stage,
      ),
    );
    upd("");
    $(".split .side").scrollTop = top;
  }

  // ------------------------------------------------------------ contacts and results
  let poll;
  const stopPoll = () => clearInterval(poll);
  function watch(paint) {
    const load = async () => {
      try {
        events = (await o.loadEvents?.()) || [];
        if (alive) paint();
      } catch {
        say("s.failed", true);
      }
    };
    paint();
    load();
    poll = setInterval(() => {
      if (!document.hidden) load();
    }, 5000);
  }
  const date = (ms) =>
      new Intl.DateTimeFormat(t.lang, { dateStyle: "short", timeStyle: "short" }).format(ms),
    pc = (x) => Math.round(x * 100) + "%";
  const source = (s) => (s === "direct" ? t("r.direct") : s);
  let notes = {};
  function drawLeads() {
    let query = "",
      opened = "",
      last = "",
      only = "";
    const list = h("div"),
      chips = h("div", { class: "chips" }),
      all = () => withFollowUp(leadsFrom(F, events), notes);
    const patch = debounceMap((key, p) => o.saveContact?.(key, p)),
      set = (l, p, wait) => {
        notes[l.key] = { ...notes[l.key], ...p };
        patch(l.key, p, wait);
      };
    const page = h(
      "div",
      { class: "page" },
      h(
        "div",
        { class: "wrap" },
        h(
          "div",
          { class: "hd" },
          h("h2", null, t("v.leads")),
          h("input", {
            class: "in",
            type: "search",
            style: { width: "220px" },
            placeholder: t("l.search"),
            "aria-label": t("l.search"),
            oninput: (e) => {
              query = e.target.value.toLowerCase();
              last = "";
              paint();
            },
          }),
          bt(
            t("a.export"),
            () => {
              const csv = toCsv(all().map((l) => ({ ...l, status: t("s2." + l.status) })));
              saveCsv(`${F.slug || "quiz"}.csv`, csv);
            },
            "",
            "down",
          ),
        ),
        chips,
        list,
      ),
    );
    body.replaceChildren(page);
    const digits = (v) => String(v || "").replace(/\D/g, "");
    const statusSelect = (l) => {
      const el = select(
        l.status,
        STATUSES.map((x) => [x, t("s2." + x)]),
        (v) => {
          set(l, { status: v });
          last = "";
          paint();
        },
        `${t("l.status")}: ${l.fields.name || ""}`,
      );
      el.dataset.st = l.status;
      el.addEventListener("click", (e) => e.stopPropagation());
      return el;
    };
    const paint = () => {
      const rows = all(),
        shown = rows.filter(
          (l) =>
            (!only || l.status === only) &&
            (!query ||
              JSON.stringify([l.fields, l.profile, l.source, l.note])
                .toLowerCase()
                .includes(query)),
        );
      const sig = JSON.stringify([shown.map(({ note, ...l }) => l), rows.length, opened, only]);
      if (sig === last) return;
      last = sig;
      chips.replaceChildren(
        ...["", ...STATUSES].map((x) =>
          h(
            "button",
            {
              type: "button",
              "aria-pressed": String(only === x),
              "data-st": x,
              onclick: () => {
                only = x;
                paint();
              },
            },
            x ? t("s2." + x) : t("k.all"),
            h("b", null, x ? rows.filter((l) => l.status === x).length : rows.length),
          ),
        ),
      );
      if (!shown.length) {
        list.replaceChildren(h("div", { class: "none" }, t(rows.length ? "g.none" : "l.empty")));
        return;
      }
      list.replaceChildren(
        h(
          "table",
          { style: { "margin-top": "12px" } },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", null, t("l.contact")),
              h("th", null, t("l.status")),
              h("th", { class: "num x" }, t("l.score")),
              h("th", { class: "x" }, t("l.profile")),
              h("th", { class: "x" }, t("l.source")),
              h("th", { class: "x" }, t("l.date")),
            ),
          ),
          h(
            "tbody",
            null,
            shown.flatMap((l) => {
              const tel = digits(l.fields.phone),
                mail = /^[^\s@<>"]+@[^\s@<>"]+$/.test(l.fields.email || "") ? l.fields.email : "";
              return [
                h(
                  "tr",
                  {
                    class: "c",
                    tabindex: 0,
                    "aria-expanded": String(opened === l.key),
                    onclick: () => {
                      opened = opened === l.key ? "" : l.key;
                      paint();
                    },
                    onkeydown: (e) => {
                      if (e.key === "Enter" && e.target === e.currentTarget)
                        e.currentTarget.click();
                    },
                  },
                  h(
                    "td",
                    null,
                    h("b", null, l.fields.name || l.fields.email || l.fields.phone || "—"),
                    h("small", null, [l.fields.phone, l.fields.email].filter(Boolean).join(" · ")),
                  ),
                  h("td", null, statusSelect(l)),
                  h("td", { class: "num x" }, l.score),
                  h("td", { class: "x" }, l.profile || "—"),
                  h(
                    "td",
                    { class: "x" },
                    source(l.source),
                    l.campaign ? h("small", null, l.campaign) : null,
                  ),
                  h("td", { class: "x" }, date(l.at)),
                ),
                opened === l.key
                  ? h(
                      "tr",
                      { class: "open" },
                      h(
                        "td",
                        { colspan: 6 },
                        h(
                          "div",
                          { class: "two" },
                          h(
                            "div",
                            null,
                            h(
                              "div",
                              {
                                class: "row",
                                style: { "flex-wrap": "wrap", "margin-bottom": "14px" },
                              },
                              tel.length >= 9
                                ? h(
                                    "a",
                                    {
                                      class: "bt go",
                                      href: "https://wa.me/" + tel,
                                      target: "_blank",
                                      rel: "noopener",
                                    },
                                    "WhatsApp",
                                  )
                                : null,
                              tel.length >= 7
                                ? h("a", { class: "bt", href: "tel:+" + tel }, t("l.call"))
                                : null,
                              mail
                                ? h("a", { class: "bt", href: "mailto:" + mail }, t("l.email"))
                                : null,
                            ),
                            field(
                              t("l.note"),
                              input(l.note, (v) => set(l, { note: v }, true), {
                                area: true,
                                placeholder: t("l.notePh"),
                              }),
                            ),
                            h(
                              "p",
                              { class: "hint", style: { "margin-bottom": "10px" } },
                              [
                                l.completed && t("l.finished"),
                                l.clicked && t("l.clicked"),
                                `${t("l.score")}: ${l.score}`,
                                l.profile,
                                date(l.at),
                                source(l.source),
                              ]
                                .filter(Boolean)
                                .join(" · "),
                            ),
                            bt(
                              t("l.delete"),
                              () =>
                                confirm_(t("l.deleteQ"), () => {
                                  notes[l.key] = { removed: true };
                                  o.removeContact?.(l.key);
                                  opened = "";
                                  paint();
                                }),
                              "",
                              "trash",
                            ),
                          ),
                          h(
                            "div",
                            null,
                            h("h3", { style: { "margin-bottom": "8px" } }, t("r.answers")),
                            l.answers.map((a) =>
                              h(
                                "p",
                                { style: { "margin-bottom": "8px" } },
                                h("small", null, a.question),
                                a.answer,
                              ),
                            ),
                          ),
                        ),
                      ),
                    )
                  : null,
              ].filter(Boolean);
            }),
          ),
        ),
      );
    };
    o.loadContacts?.()
      .then((n_) => {
        notes = n_ || {};
        last = "";
        paint();
      })
      .catch(() => say("s.failed", true));
    watch(paint);
  }
  const saveCsv = (name, csv) => {
    if (o.download) {
      o.download(name, csv);
      return;
    }
    h("a", {
      href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
      download: name,
    }).click();
  };

  // ------------------------------------------------------------ orders
  let orderNotes = {};
  const badge = (n_) => {
    const b = $("[data-v=orders]");
    if (b) b.replaceChildren(t("v.orders"), n_ ? h("b", { class: "cnt" }, n_) : "");
  };
  function drawOrders() {
    const patch = debounceMap((k, p) => o.saveOrder?.(k, p));
    const v = ordersView({
      t,
      words: o.words,
      funnel: () => F,
      events: () => events,
      notes: () => orderNotes,
      badge,
      field,
      input,
      select,
      bt,
      date,
      source,
      dialog,
      confirm: confirm_,
      download: saveCsv,
      saveFile: o.saveFile,
      setup: () => setView("settings"),
      save: (k, p, wait) => {
        orderNotes[k] = { ...orderNotes[k], ...p };
        patch(k, p, wait);
      },
      remove: (k) => {
        orderNotes[k] = { removed: true };
        o.removeOrder?.(k);
      },
    });
    body.replaceChildren(v.el);
    o.loadOrders?.()
      .then((x) => {
        orderNotes = x || {};
        v.again();
      })
      .catch(() => say("s.failed", true));
    watch(v.paint);
  }
  // Notes are saved a moment after the last key; each contact keeps its own timer.
  function debounceMap(fn) {
    const timers = new Map();
    return (key, p, wait) => {
      const old = timers.get(key);
      clearTimeout(old?.id);
      const all = { ...old?.p, ...p },
        go = () => {
          timers.delete(key);
          Promise.resolve(fn(key, all)).catch(() => say("s.failed", true));
        };
      if (wait) timers.set(key, { id: setTimeout(go, 700), p: all });
      else go();
    };
  }
  const confirm_ = (words, yes) =>
    dialog((close) =>
      h(
        "div",
        { class: "dlg" },
        h("p", { style: { "margin-bottom": "16px" } }, words),
        h(
          "div",
          { class: "row" },
          bt(t("a.cancel"), close),
          bt(
            t("a.delete"),
            () => {
              close();
              yes();
            },
            "danger",
          ),
        ),
      ),
    );

  function drawResults() {
    const page = h("div", { class: "page" }),
      open = new Set();
    body.replaceChildren(page);
    const paint = () => {
      const now = Date.now(),
        r = summarize(F, events, { from: range ? now - range * 86_400_000 : 0, now }),
        top = page.scrollTop,
        focus = root.activeElement?.dataset?.g;
      const kpi = (k, v, cls, help) =>
          h("div", { class: cls, title: help }, h("span", null, t("r." + k)), h("b", null, v)),
        mins = `${Math.floor(r.avgSeconds / 60)}:${String(r.avgSeconds % 60).padStart(2, "0")}`;
      const table = (list, names) =>
        h(
          "table",
          null,
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", null, ""),
              h("th", { class: "num" }, t("r.visits")),
              h("th", { class: "num" }, t("r.leads")),
              h("th", { class: "num" }, t("l.finished")),
            ),
          ),
          h(
            "tbody",
            null,
            list.map((g) =>
              h(
                "tr",
                null,
                h("td", null, names(g.name)),
                h("td", { class: "num" }, g.visits),
                h("td", { class: "num" }, g.leads),
                h("td", { class: "num" }, g.completed),
              ),
            ),
          ),
        );
      const worst = Math.max(...r.steps.slice(0, -1).map((s) => s.dropRate));
      page.replaceChildren(
        h(
          "div",
          { class: "wrap" },
          h(
            "div",
            { class: "hd" },
            h("h2", null, t("v.results")),
            h(
              "div",
              { class: "seg" },
              [
                [1, "24h"],
                [7, "7d"],
                [30, "30d"],
                [0, "all"],
              ].map(([d, k]) =>
                h(
                  "button",
                  {
                    type: "button",
                    "data-g": k,
                    "aria-pressed": String(range === d),
                    onclick: () => {
                      range = d;
                      paint();
                    },
                  },
                  t("r." + k),
                ),
              ),
            ),
          ),
          !r.visits
            ? h("div", { class: "none" }, t("r.empty"))
            : [
                h(
                  "div",
                  { class: "kp" },
                  kpi("live", r.live, "live"),
                  kpi("visits", r.visits),
                  kpi("interaction", pc(r.interactionRate), "", t("r.interactionHelp")),
                  kpi("leads", r.leads),
                  hasShop(F)
                    ? [kpi("orders", r.orders), kpi("orderValue", money(r.orderValue, F))]
                    : null,
                  kpi("completion", pc(r.completionRate)),
                  kpi("clicks", r.clicks),
                  kpi("time", mins),
                  kpi("steps", r.avgSteps.toFixed(1)),
                ),
                h("h2", null, t("r.perStep")),
                h(
                  "div",
                  { class: "fn" },
                  r.steps.map((s) => {
                    const d = h(
                      "details",
                      { open: open.has(s.id) },
                      h(
                        "summary",
                        null,
                        h("b", null, s.title),
                        h(
                          "div",
                          { class: "tr" },
                          h("i", { style: { width: s.share * 100 + "%" } }),
                        ),
                        h("span", { class: "num" }, s.views),
                        h(
                          "span",
                          { class: "drop1" + (s.dropped && s.dropRate === worst ? " bad" : "") },
                          s.dropped ? `${pc(s.dropRate)} ${t("r.dropped")}` : "",
                        ),
                      ),
                      h(
                        "div",
                        { class: "qa" },
                        s.questions.map((q) => [
                          h("h3", null, q.text),
                          q.options.map((x) =>
                            x.average
                              ? h("p", null, `${t("r.avg")}: ${x.count}`)
                              : h(
                                  "div",
                                  null,
                                  h("span", null, [x.emoji, x.label].filter(Boolean).join(" ")),
                                  h(
                                    "span",
                                    { class: "tr" },
                                    h("i", {
                                      style: {
                                        width: (q.answers ? (x.count / q.answers) * 100 : 0) + "%",
                                      },
                                    }),
                                  ),
                                  h(
                                    "span",
                                    { class: "num" },
                                    `${x.count} · ${pc(q.answers ? x.count / q.answers : 0)}`,
                                  ),
                                ),
                          ),
                        ]),
                      ),
                    );
                    d.addEventListener("toggle", () =>
                      d.open ? open.add(s.id) : open.delete(s.id),
                    );
                    return d;
                  }),
                ),
                h(
                  "div",
                  { class: "two" },
                  h(
                    "div",
                    null,
                    h("h2", { style: { "margin-bottom": "10px" } }, t("r.sources")),
                    table(r.sources, source),
                  ),
                  h(
                    "div",
                    null,
                    h("h2", { style: { "margin-bottom": "10px" } }, t("r.devices")),
                    table(r.devices, (d) => (d && d !== "—" ? t("r." + d) : d)),
                  ),
                ),
              ],
        ),
      );
      page.scrollTop = top;
      if (focus) $(`[data-g="${focus}"]`)?.focus();
    };
    watch(paint);
  }

  // ------------------------------------------------------------ settings
  function drawSettings() {
    const S = F.settings,
      box = h("div", { class: "set" });
    const again = () => {
      commit();
      drawSettings();
    };
    let on = {}; // which pixels have a token on the server; only the last characters are known here
    const api = (ch, p) => {
      const wrap = h("div", { class: "api" }),
        out = h("p", { class: "hint", role: "status" });
      const paint = () => {
        const last4 = on[`${ch}:${p.id}`];
        if (!o.secrets) {
          wrap.replaceChildren(h("p", { class: "hint" }, `${t("x.api")}: ${t("x.noApi")}`));
          return;
        }
        if (last4 !== undefined) {
          const code = input("", () => {}, {
            placeholder: "TEST12345",
            label: t("x.testCode"),
            spellcheck: "false",
          });
          wrap.replaceChildren(
            h(
              "div",
              { class: "row" },
              h("span", { class: "okp" }, `${t("x.apiOn")} ••••${last4}`),
              h("span", { style: { flex: 1 } }),
              bt(t("a.remove"), async () => {
                await o.secrets.remove(ch, p.id);
                delete on[`${ch}:${p.id}`];
                paint();
              }),
            ),
            field(
              t("x.testCode"),
              h(
                "div",
                { class: "row" },
                code,
                bt(t("a.sendTest"), async () => {
                  out.textContent = "…";
                  try {
                    const r = await o.secrets.test(ch, p.id, code.value.trim());
                    out.textContent = r.ok ? t("x.testOk") : `${t("x.testBad")} ${r.message || ""}`;
                  } catch {
                    out.textContent = t("s.failed");
                  }
                }),
              ),
            ),
            out,
          );
        } else {
          const tok = h("input", {
            class: "in",
            type: "password",
            autocomplete: "off",
            placeholder: t("x.token"),
            "aria-label": `${t("x.api")}: ${t("x.token")}`,
          });
          wrap.replaceChildren(
            h(
              "div",
              { class: "row" },
              tok,
              bt(t("a.save"), async () => {
                const v = tok.value.trim();
                if (!validTrackingId(ch, p.id)) {
                  out.textContent = t("x.idFirst");
                  return;
                }
                if (v.length < 20) {
                  tok.classList.add("bad");
                  return;
                }
                try {
                  await o.secrets.save(ch, p.id, v);
                  on[`${ch}:${p.id}`] = v.slice(-4);
                  paint();
                } catch {
                  out.textContent = t("s.failed");
                }
              }),
            ),
            h("p", { class: "hint" }, `${t("x.api")}. ${t("x.tokenHelp")}`),
            out,
          );
        }
      };
      paint();
      return { wrap, paint };
    };
    const redo_ = [];
    const pixels = (ch, sample, server) =>
      h(
        "div",
        { class: "chan" },
        h("h3", null, t("x." + ch)),
        h("p", { class: "hint" }, t(`x.${ch}Help`)),
        S.tracking[ch].map((p, i) => {
          const note = h("span", { class: "warn" }),
            A = server ? api(ch, p) : null;
          if (A) redo_.push(A.paint);
          const test_ = () => {
            const no = p.id && !validTrackingId(ch, p.id);
            el.classList.toggle("bad", !!no);
            note.textContent = no ? t("x.badId") : "";
          };
          const el = input(
            p.id,
            (v) => {
              p.id = v.trim();
              test_();
              A?.paint();
              commit(ch + i);
            },
            { placeholder: sample, label: "ID " + t("x." + ch), spellcheck: "false" },
          );
          test_();
          return h(
            "div",
            { class: "px" },
            h(
              "div",
              { class: "row" },
              el,
              ib("trash", t("a.delete"), () => {
                S.tracking[ch].splice(i, 1);
                again();
              }),
            ),
            note,
            ch === "googleAds"
              ? h(
                  "div",
                  { class: "row", style: { "margin-top": "6px" } },
                  input(
                    p.label,
                    (v) => {
                      p.label = v.trim();
                      commit("gl" + i);
                    },
                    { placeholder: t("x.label"), label: t("x.label"), spellcheck: "false" },
                  ),
                  h("span", { class: "hint" }, t("x.countEvent")),
                  eventInput(p.event, (v) => {
                    p.event = v;
                    commit("ge" + i);
                  }),
                )
              : null,
            A?.wrap,
          );
        }),
        bt(
          t("a.add"),
          () => {
            S.tracking[ch].push(
              ch === "googleAds" ? { id: "", label: "", event: "Lead" } : { id: "" },
            );
            again();
          },
          "",
          "plus",
        ),
      );
    o.secrets
      ?.status()
      .then((x) => {
        on = x || {};
        redo_.forEach((f) => f());
      })
      .catch(() => {});
    const sec = (title, help, ...kids) =>
      h(
        "section",
        null,
        h("h2", null, t(title)),
        help ? h("p", { class: "hint" }, t(help)) : null,
        kids,
      );
    const top = $(".page")?.scrollTop || 0;
    const shopField = (k, attrs = {}, key = "sh." + k) =>
      field(
        t(key),
        input(
          F.shop[k],
          (v) => {
            F.shop[k] = attrs.type === "number" ? Number(v) || 0 : v;
            commit("shop" + k);
          },
          attrs,
        ),
      );
    if (hasShop(F))
      box.append(
        sec(
          "sh.coupons",
          "sh.couponsHelp",
          items(
            F.shop.coupons,
            {
              item: [
                { key: "code", kind: "text" },
                { key: "type", kind: "select", values: ["percent", "fixed", "delivery"] },
                {
                  key: "value",
                  label: "couponValue",
                  kind: "number",
                  if: ["type", "percent", "fixed"],
                },
                { key: "min", label: "minBuy", kind: "number" },
                { key: "until", label: "untilDay", kind: "day" },
                { key: "limit", kind: "number" },
              ],
              make: () => ({
                id: uid("k"),
                code: "",
                type: "percent",
                value: 10,
                min: 0,
                until: "",
                limit: 0,
              }),
            },
            (k) => {
              commit("cup" + k);
              if (k === "type") drawSettings();
            },
          ),
        ),
        sec(
          "sh.title",
          "sh.help",
          shopField("seller"),
          shopField("phone", { placeholder: "+244 …" }),
          shopField("taxId"),
          shopField("address"),
          shopField("email"),
          shopField("payment", { placeholder: t("doc.onDelivery") }),
          h(
            "div",
            { class: "two2" },
            shopField("currency"),
            shopField("iso", { placeholder: "AOA" }),
            shopField("prefix"),
            shopField("validDays", { type: "number", min: 0 }),
          ),
          switcher(t("sh.service"), F.shop.service, (v) => {
            F.shop.service = v;
            commit();
          }),
          switcher(t("sh.before"), F.shop.before, (v) => {
            F.shop.before = v;
            commit();
          }),
          shopField("docNote", { area: true }),
          h("p", { class: "hint" }, t("sh.legal")),
        ),
      );
    box.append(
      sec(
        "x.general",
        "",
        field(
          t("x.title"),
          input(S.title, (v) => {
            S.title = v;
            commit("title");
          }),
        ),
        field(
          t("x.description"),
          input(
            S.description,
            (v) => {
              S.description = v;
              commit("desc");
            },
            { area: true },
          ),
        ),
        field(
          t("x.slug"),
          input(
            F.slug,
            (v, el) => {
              const c = v
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9-]+/g, "-")
                .replace(/^-/, "");
              if (c !== v) el.value = c;
              F.slug = c;
              commit("slug");
            },
            { spellcheck: "false" },
          ),
        ),
        field(
          t("x.privacy"),
          input(
            S.privacyUrl,
            (v) => {
              S.privacyUrl = v.trim();
              commit("priv");
            },
            { placeholder: "https://" },
          ),
        ),
      ),
      sec(
        "x.tracking",
        "x.trackingHelp",
        pixels("meta", "123456789012345", true),
        pixels("tiktok", "C4XXXXXXXXXXXXXXXXXX", true),
        pixels("googleAds", "AW-123456789"),
        pixels("ga4", "G-XXXXXXXXXX"),
        pixels("gtm", "GTM-XXXXXXX"),
        pixels("pinterest", "2612345678901"),
        h("hr"),
        field(
          t("x.consent"),
          select(
            S.consent,
            [
              ["ask", t("x.ask")],
              ["off", t("x.off")],
            ],
            (v) => {
              S.consent = v;
              commit();
            },
          ),
        ),
        switcher(t("x.match"), S.matchContacts, (v) => {
          S.matchContacts = v;
          commit();
        }),
        h("p", { class: "hint" }, t("x.matchHelp")),
      ),
      sec(
        "x.events",
        "x.eventsHelp",
        S.events.map((r, i) =>
          h(
            "div",
            { class: "px" },
            h(
              "div",
              { class: "row" },
              select(
                r.when,
                MOMENTS.map((m) => [m, t("w." + m)]),
                (v) => {
                  r.when = v;
                  r.stepId = v === "step" ? F.steps[0].id : "";
                  again();
                },
                t("x.when"),
              ),
              ib("trash", t("a.delete"), () => {
                S.events.splice(i, 1);
                again();
              }),
            ),
            r.when === "step"
              ? h(
                  "div",
                  { style: { "margin-top": "6px" } },
                  select(
                    r.stepId,
                    F.steps.map((q) => [q.id, q.title || "…"]),
                    (v) => {
                      r.stepId = v;
                      commit();
                    },
                    t("t.step"),
                  ),
                )
              : null,
            h(
              "div",
              { class: "row", style: { "margin-top": "6px" } },
              eventInput(r.event, (v) => {
                r.event = v;
                commit("ev" + i);
              }),
              h(
                "div",
                { style: { flex: "0 0 92px" } },
                input(
                  r.value,
                  (v) => {
                    r.value = v;
                    commit("evv" + i);
                  },
                  {
                    type: "number",
                    min: 0,
                    step: "any",
                    placeholder: t("x.value"),
                    label: t("x.value"),
                  },
                ),
              ),
              h(
                "div",
                { style: { flex: "0 0 92px" } },
                input(
                  r.currency,
                  (v, el) => {
                    const c = v
                      .toUpperCase()
                      .replace(/[^A-Z]/g, "")
                      .slice(0, 3);
                    if (c !== v) el.value = c;
                    r.currency = c;
                    commit("evc" + i);
                  },
                  { placeholder: "USD", label: t("x.currency") },
                ),
              ),
            ),
          ),
        ),
        bt(
          t("a.add"),
          () => {
            S.events.push({
              id: uid("e"),
              when: "complete",
              stepId: "",
              event: "CompleteRegistration",
              value: "",
              currency: "",
            });
            again();
          },
          "",
          "plus",
        ),
        h("p", { class: "hint", style: { "margin-top": "12px" } }, t("x.purchase")),
      ),
      sec(
        "x.profiles",
        "x.profilesHelp",
        items(
          F.profiles,
          {
            item: [
              { key: "name", kind: "text" },
              { key: "text", kind: "textarea" },
            ],
            make: () => ({ id: uid("p"), name: "", text: "" }),
          },
          (k) => commit("prof" + k),
        ),
      ),
      sec(
        "x.formulas",
        "x.formulasHelp",
        items(
          F.formulas,
          {
            item: [
              { key: "name", kind: "var" },
              { key: "formula", kind: "text" },
            ],
            make: () => ({ id: uid("c"), name: "", formula: "" }),
          },
          (k) => commit("form" + k),
        ),
      ),
      sec(
        "x.webhooks",
        "x.webhooksHelp",
        S.webhooks.map((w, i) =>
          h(
            "div",
            { class: "row", style: { "margin-bottom": "8px", "flex-wrap": "wrap" } },
            input(
              w.url,
              (v) => {
                w.url = v.trim();
                commit("wh" + i);
              },
              { placeholder: "https://", label: t("x.url") },
            ),
            h(
              "div",
              { style: { flex: "0 0 190px" } },
              select(
                w.when,
                ["lead", "order", "complete", "click"].map((x) => [x, t("x." + x)]),
                (v) => {
                  w.when = v;
                  commit();
                },
                t("x.when"),
              ),
            ),
            ib("trash", t("a.delete"), () => {
              S.webhooks.splice(i, 1);
              commit();
              drawSettings();
            }),
          ),
        ),
        bt(
          t("a.add"),
          () => {
            S.webhooks.push({ url: "", when: "lead" });
            commit();
            drawSettings();
          },
          "",
          "plus",
        ),
      ),
    );
    body.replaceChildren(h("div", { class: "page" }, h("div", { class: "wrap" }, box)));
    $(".page").scrollTop = top;
  }

  // ------------------------------------------------------------ test and publish
  function dialog(content, onClose) {
    const back = root.activeElement,
      veil = h("div", {
        class: "veil",
        role: "dialog",
        "aria-modal": "true",
        onclick: (e) => {
          if (e.target === veil) close();
        },
        onkeydown: (e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
          }
          if (e.key === "Tab") {
            const f = [
                ...veil.querySelectorAll("button,a[href],input,select,textarea,iframe,summary"),
              ].filter((x) => x.offsetParent),
              i = f.indexOf(root.activeElement);
            if (e.shiftKey && i <= 0) {
              e.preventDefault();
              f.at(-1)?.focus();
            } else if (!e.shiftKey && i === f.length - 1) {
              e.preventDefault();
              f[0]?.focus();
            }
          }
        },
      });
    const close = () => {
      veil.remove();
      onClose?.();
      back?.focus?.();
    };
    veil.append(content(close));
    app.append(veil);
    veil.querySelector("button")?.focus();
    return close;
  }
  function test(startAt) {
    let quiz;
    const screen = h("div", { class: "scr" }),
      start = (at) => {
        quiz?.destroy();
        quiz = mountQuiz(screen, structuredClone(F), {
          mode: "preview",
          lang: F.locale,
          startAt: at,
          params: { utm_source: "teste" },
          onEvent: o.onEvent,
          storage: o.storage,
          saveFile: o.saveFile,
          resolveVideo: (s) => video_(s),
        });
      };
    dialog(
      (close) =>
        h(
          "div",
          { class: "dlg tst" },
          h(
            "div",
            { class: "bar" },
            h("b", { style: { flex: 1 } }, t("a.preview")),
            ib("undo", t("a.restart"), () => start()),
            ib("close", t("a.close"), close),
          ),
          screen,
        ),
      () => quiz?.destroy(),
    );
    start(startAt);
  }
  function publish() {
    const list = preflight(F),
      errors = list.filter((x) => x.level === "error"),
      warnings = list.filter((x) => x.level === "warning");
    const go = (x, close) => {
      close();
      if (x.stepId) {
        stepId = x.stepId;
        blockId = x.blockId || null;
        setView("build");
        panel = "edit";
      } else setView("settings");
    };
    const ul = (l, cls, close) =>
      h(
        "ul",
        { class: "iss " + cls },
        l.map((x) =>
          h(
            "li",
            null,
            h(
              "span",
              null,
              t("e." + x.code),
              x.stepId ? h("small", null, stepById(F, x.stepId).title) : null,
            ),
            bt(t("a.goThere"), () => go(x, close)),
          ),
        ),
      );
    dialog((close) => {
      const out = h("div"),
        box = h(
          "div",
          { class: "dlg" },
          h(
            "div",
            { class: "hd" },
            h("h2", null, t("pub.title")),
            ib("close", t("a.close"), close),
          ),
          errors.length
            ? [h("h3", null, t("pub.errors")), ul(errors, "bad", close)]
            : h("p", { style: { "margin-bottom": "14px" } }, t("pub.ready")),
          warnings.length ? [h("h3", null, t("pub.warnings")), ul(warnings, "", close)] : null,
          out,
        );
      if (!errors.length && o.onPublish) {
        const b = bt(
          t("a.publish"),
          async () => {
            b.disabled = true;
            try {
              await save.now();
              const { url } = await o.onPublish(structuredClone(F));
              const line = (l, v) =>
                field(
                  l,
                  h(
                    "div",
                    { class: "row" },
                    h("input", { class: "in", readonly: true, value: v, "aria-label": l }),
                    bt(t("a.copy"), async (e) => {
                      const el = e.currentTarget;
                      try {
                        await navigator.clipboard.writeText(v);
                        el.textContent = t("a.copied");
                      } catch {
                        el.previousSibling.select();
                      }
                    }),
                  ),
                );
              out.replaceChildren(
                h("h3", { style: { "margin-bottom": "10px" } }, t("pub.done")),
                line(t("pub.link"), url),
                line(t("pub.embed"), embedCode(url, F.name)),
              );
            } catch {
              b.disabled = false;
              say("s.failed", true);
            }
          },
          "go",
        );
        out.append(b);
      }
      return box;
    });
  }

  // ------------------------------------------------------------ keys: only when the focus is inside the builder
  app.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.target.matches("input,textarea,select")) return;
    const k = e.key.toLowerCase();
    if (k === "z") {
      e.preventDefault();
      e.shiftKey ? travel(redo, undo) : travel(undo, redo);
    }
    if (k === "y") {
      e.preventDefault();
      travel(redo, undo);
    }
  });
  const leaving = () => {
    if (dirty) save.now();
  };
  addEventListener("pagehide", leaving);
  draw();
  if (hasShop(F) && o.loadEvents && view !== "orders")
    Promise.all([o.loadEvents(), o.loadOrders?.()])
      .then(([ev, no]) => {
        if (alive)
          badge(ordersFrom(F, ev || [], no || {}).filter((x) => x.status === "new").length);
      })
      .catch(() => {});
  return {
    getFunnel: () => structuredClone(F),
    setView,
    setTheme: (x) => {
      host.dataset.theme = x;
    },
    refresh: draw,
    test,
    destroy() {
      leaving();
      alive = false;
      stopPoll();
      removeEventListener("pagehide", leaving);
      root.replaceChildren();
    },
  };
}
