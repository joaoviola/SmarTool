// Loads the owner's pixels, after consent unless they turned the question off.
// Only the event name and its fixed value leave. Answers, scores and profiles never do.
import { validTrackingId, EVENTS } from "../shared/schema.js";
import { safeStorage } from "./runtime.js";

const load = (src) => {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.append(s);
};
const GA = {
  PageView: "page_view",
  Lead: "generate_lead",
  InitiateCheckout: "begin_checkout",
  AddToCart: "add_to_cart",
  CompleteRegistration: "sign_up",
  ViewContent: "view_item",
};
const PIN = {
  PageView: "pagevisit",
  Lead: "lead",
  CompleteRegistration: "signup",
  AddToCart: "addtocart",
};

// server(name, data, id): also report from the server, for channels with a conversions API.
export function createPixels(funnel, { storage, server } = {}) {
  const T = funnel.settings.tracking || {},
    rows = (k) =>
      (T[k] || [])
        .filter((x) => validTrackingId(k, x.id))
        .map((x) => ({ ...x, id: String(x.id).trim() })),
    ids = (k) => rows(k).map((x) => x.id);
  const meta = ids("meta"),
    ga4 = ids("ga4"),
    gtm = ids("gtm"),
    tiktok = ids("tiktok"),
    pinterest = ids("pinterest"),
    ads = rows("googleAds"),
    any = [meta, ga4, gtm, tiktok, pinterest, ads].some((l) => l.length);
  const store = safeStorage(storage),
    key = `qz:${funnel.id}:consent`,
    saved = store.get(key);
  let on = false;
  const waiting = [];

  function start() {
    if (on || !any) return;
    on = true;
    const w = window;
    if (meta.length) {
      if (!w.fbq) {
        const f = (w.fbq = function () {
          f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments);
        });
        w._fbq ??= f;
        f.push = f;
        f.loaded = true;
        f.version = "2.0";
        f.queue = [];
        load("https://connect.facebook.net/en_US/fbevents.js");
      }
      for (const id of meta) w.fbq("init", id);
    }
    if (ga4.length || gtm.length || ads.length) w.dataLayer ??= [];
    const tags = [...ga4, ...new Set(ads.map((a) => a.id))];
    if (tags.length) {
      w.gtag ??= function () {
        w.dataLayer.push(arguments);
      };
      w.gtag("js", new Date());
      tags.forEach((id) => w.gtag("config", id, { send_page_view: false }));
      load("https://www.googletagmanager.com/gtag/js?id=" + tags[0]);
    }
    for (const id of gtm) {
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      load("https://www.googletagmanager.com/gtm.js?id=" + id);
    }
    if (tiktok.length) {
      const q = (w.ttq ??= []);
      w.TiktokAnalyticsObject = "ttq";
      q.methods = ["page", "track", "identify", "instances", "ready"];
      q._i ??= {};
      q._t ??= {};
      q._o ??= {};
      for (const m of q.methods) q[m] ??= (...a) => q.push([m, ...a]);
      for (const id of tiktok) {
        q._i[id] = [];
        q._i[id]._u = "https://analytics.tiktok.com/i18n/pixel/events.js";
        q._t[id] = Date.now();
        load(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${id}&lib=ttq`);
      }
    }
    if (pinterest.length) {
      if (!w.pintrk) {
        w.pintrk = function () {
          w.pintrk.queue.push([...arguments]);
        };
        w.pintrk.queue = [];
        w.pintrk.version = "3.0";
        load("https://s.pinimg.com/ct/core.js");
      }
      for (const id of pinterest) w.pintrk("load", id);
      w.pintrk("page");
    }
    fire("PageView", {}, "pv" + (crypto.randomUUID?.().replace(/-/g, "") || Date.now()));
    waiting.splice(0).forEach((a) => fire(...a));
  }
  function fire(name, data, id) {
    const w = window,
      custom = name !== "PageView" && !EVENTS.includes(name);
    if (meta.length) w.fbq(custom ? "trackCustom" : "track", name, data, { eventID: id });
    if (ga4.length)
      w.gtag("event", GA[name] || name.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase(), {
        ...data,
        send_to: ga4,
      });
    for (const a of ads)
      if (a.event === name && a.label)
        w.gtag("event", "conversion", { send_to: `${a.id}/${a.label}`, ...data });
    if (gtm.length) w.dataLayer.push({ event: "quiz_" + name, event_id: id, ...data });
    if (tiktok.length)
      name === "PageView" ? w.ttq.page() : w.ttq.track(name, data, { event_id: id });
    if (pinterest.length && name !== "PageView")
      w.pintrk("track", PIN[name] || "custom", { event_id: id, ...data });
    if (meta.length || tiktok.length) server?.(name, id); // same id on both sides, so Meta and TikTok count the event once
  }
  if (any && (funnel.settings.consent === "off" || saved === "yes")) start();
  return {
    ask: any && !on && !saved,
    accept() {
      store.set(key, "yes");
      start();
    },
    refuse() {
      store.set(key, "no");
      waiting.length = 0;
    },
    track(name, data = {}, id) {
      if (!any) return;
      if (on) fire(name, data, id);
      else if (store.get(key) !== "no") waiting.push([name, data, id]);
    },
  };
}
