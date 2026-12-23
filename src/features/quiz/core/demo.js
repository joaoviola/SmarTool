// Demonstration: the whole tab with invented visits, kept in this browser only.
import { mountQuizApp } from "./client/app.js";
import { translator } from "./shared/i18n.js";

import { migrate } from "./shared/schema.js";
import { fromTemplate, sampleEvents } from "./shared/templates.js";
import { summarize } from "./shared/analytics.js";
const $ = (id) => document.getElementById(id),
  read = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  };
const CLIP = "https://exemplo.local/video-de-exemplo";
// On claude.ai a page asks before it saves a file. Anywhere else it is a normal download.
const saveFile = async (file) => {
  const pt = document.documentElement.lang === "pt",
    d = await Promise.race([
      window.claude?.use?.("downloads") ?? null,
      new Promise((r) => setTimeout(() => r(null), 4000)),
    ]).catch(() => null);
  if (d) {
    try {
      await d.save({ filename: file.name, data: file });
      return pt ? "Ficheiro guardado." : "File saved.";
    } catch {
      return pt ? "O ficheiro não foi guardado." : "The file was not saved.";
    }
  }
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(file),
    download: file.name,
  });
  a.click();
  return "";
};
let app,
  db,
  mine = {},
  samples = new Map(),
  tokens = {};
const keep = () => {
  try {
    localStorage.setItem("qf-app", JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
};
const dark = () => {
  const a = document.documentElement.dataset.theme;
  return a ? a === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
};
const row = (funnel, live = false, sample = 0) => ({
  id: funnel.id,
  live,
  sample,
  updatedAt: Date.now(),
  funnel,
  contacts: {},
});
function start(lang) {
  const t = translator(lang);
  if (!db) {
    db = read("qf-app");
    const sell = (id) => {
      const f = fromTemplate(id, t);
      Object.assign(f.shop, {
        seller: lang === "pt" ? "Loja de exemplo" : "Sample shop",
        taxId: "0000000000",
        address: lang === "pt" ? "Rua de exemplo, 1, Luanda" : "1 Sample Street, Luanda",
        phone: "244900000000",
      });
      return f;
    };
    if (db?.quizzes && !db.v) {
      db.quizzes.unshift(row(sell("cod"), true, 130), row(sell("store"), true, 110));
      db.v = 4;
    } // keeps what was built in earlier versions of this demo
    if (!db?.quizzes) {
      const vsl = fromTemplate("vslquiz", t);
      Object.assign(vsl.steps[0].blocks.find((b) => b.type === "video").props, {
        src: CLIP,
        unlock: 8,
      });
      db = {
        v: 4,
        quizzes: [
          row(fromTemplate("diagnosis", t), true, 240),
          row(vsl, true, 90),
          row(sell("cod"), true, 130),
          row(sell("store"), true, 110),
          row(fromTemplate("beauty", t), true, 0),
          row(fromTemplate("import", t), false, 0),
        ],
      };
      const old = read("qf-demo");
      if (old?.steps?.length) db.quizzes.unshift(row(migrate(old), false, 60)); // a quiz edited in the first version of this demo
    }
  }
  const pt = lang === "pt";
  document.documentElement.lang = lang;
  $("lang").value = lang;
  $("note").textContent = pt
    ? "Demonstração: visitas e contactos são exemplos. O que montares fica só neste navegador."
    : "Demo: visits and contacts are examples. What you build stays in this browser only.";
  const find = (id) => db.quizzes.find((q) => q.id === id),
    events = (id) => {
      const q = find(id);
      if (!samples.has(id)) samples.set(id, q.sample ? sampleEvents(q.funnel, q.sample) : []);
      return [...samples.get(id), ...(mine[id] || [])];
    };
  const api = {
    list: async () =>
      db.quizzes.map((q) => {
        const r = summarize(q.funnel, events(q.id), { from: Date.now() - 7 * 86_400_000 });
        return {
          id: q.id,
          live: q.live,
          updatedAt: q.updatedAt,
          funnel: q.funnel,
          stats: {
            visits: r.visits,
            leads: r.leads,
            orders: r.orders,
            completionRate: r.completionRate,
            interactionRate: r.interactionRate,
            now: r.live,
          },
        };
      }),
    load: async (id) => structuredClone(find(id).funnel),
    create: async (f) => {
      db.quizzes.unshift(row(f));
      keep();
      return f;
    },
    remove: async (id) => {
      db.quizzes = db.quizzes.filter((q) => q.id !== id);
      keep();
    },
    save: async (f) => {
      const q = find(f.id);
      q.funnel = f;
      q.updatedAt = Date.now();
      if (!keep()) throw new Error("full");
      return {};
    },
    publish: async (f) => {
      find(f.id).live = true;
      keep();
      return { url: `https://o-teu-dominio.example/q/${f.slug || "quiz"}` };
    },
    events: async (id) => events(id),
    contacts: async (id) => structuredClone(find(id).contacts),
    saveContact: async (id, key, p) => {
      const c = find(id).contacts;
      c[key] = { ...c[key], ...p };
      keep();
    },
    removeContact: async (id, key) => {
      find(id).contacts[key] = { removed: true };
      keep();
    },
    orders: async (id) => {
      const q = find(id),
        old = {};
      if (q.sample)
        for (const e of events(id))
          if (e.type === "order" && String(e.sid).startsWith("demo-")) {
            const days = (Date.now() - e.at) / 864e5;
            old[e.data.order.number] = {
              status:
                days > 3.5 ? "delivered" : days > 2 ? "shipping" : days > 1 ? "confirmed" : "new",
            };
          }
      return { ...old, ...structuredClone(q.orders || {}) };
    },
    saveOrder: async (id, n, p) => {
      const q = find(id),
        c = (q.orders ??= {});
      c[n] = { ...c[n], ...p };
      keep();
    },
    removeOrder: async (id, n) => {
      (find(id).orders ??= {})[n] = { removed: true };
      keep();
    },
    listVideos: async () => [
      {
        title: pt ? "Vídeo de exemplo, 15 segundos" : "Sample video, 15 seconds",
        url: CLIP,
        unlock: 8,
      },
    ],
    uploadImage: async (file, purpose) => {
      if (purpose === "logo")
        return new Promise((ok, no) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = no;
          r.readAsDataURL(file);
        });
      const im = await createImageBitmap(file),
        k = Math.min(1, 700 / Math.max(im.width, im.height)),
        c = Object.assign(document.createElement("canvas"), {
          width: im.width * k,
          height: im.height * k,
        });
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      return c.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.82);
    },
    // Here the token is thrown away and only its last characters are kept in memory. The real one goes to the server.
    secrets: (id) => ({
      status: async () => ({ ...(tokens[id] || {}) }),
      save: async (ch, px, token) => {
        (tokens[id] ??= {})[`${ch}:${px}`] = token.slice(-4);
      },
      remove: async (ch, px) => {
        delete tokens[id]?.[`${ch}:${px}`];
      },
      test: async () => ({
        ok: false,
        message: pt
          ? "isto é uma demonstração, nada foi enviado."
          : "this is a demo, nothing was sent.",
      }),
    }),
  };
  app?.destroy();
  app = mountQuizApp($("b"), {
    lang,
    theme: dark() ? "dark" : "light",
    api,
    resolveVideo: (s) => (s === CLIP ? { kind: "file", provider: "file", src: "clip.mp4" } : null),
    onTestEvent: (id, e) => (mine[id] ??= []).push(e),
    download: (name, text) =>
      saveFile(new File([text], name, { type: "text/csv" })).then((m) => {
        if (m) $("note").textContent = m;
      }),
    saveFile,
  });
  window.__app = app;
}
start(read("qf-lang") || "pt");
$("lang").onchange = (e) => {
  try {
    localStorage.setItem("qf-lang", JSON.stringify(e.target.value));
  } catch {
    /* blocked */
  }
  start(e.target.value);
};
new MutationObserver(() => app.setTheme(dark() ? "dark" : "light")).observe(
  document.documentElement,
  { attributes: true, attributeFilter: ["data-theme"] },
);
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () =>
  app.setTheme(dark() ? "dark" : "light"),
);
