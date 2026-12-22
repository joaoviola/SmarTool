// Loads the owner's pixels, after consent unless they turned the question off.
// Only the event name and value leave. Answers, scores, profiles and contacts never do.
import { validTrackingId } from '../shared/schema.js';
import { safeStorage } from './runtime.js';

const load = (src) => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s); };

export function createPixels(funnel, { storage, server } = {}) {
  const T = funnel.settings.tracking, ids = (k) => (T[k] || []).map((x) => String(x.id).trim()).filter((id) => validTrackingId(k, id));
  const meta = ids('meta'), ga4 = ids('ga4'), gtm = ids('gtm'), tiktok = ids('tiktok'), any = meta.length + ga4.length + gtm.length + tiktok.length > 0;
  const store = safeStorage(storage), key = `qz:${funnel.id}:consent`, saved = store.get(key);
  let on = false; const waiting = [];

  function start() {
    if (on || !any) return; on = true;
    const w = window;
    if (meta.length) {
      if (!w.fbq) { const f = (w.fbq = function () { f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments); }); w._fbq ??= f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = []; load('https://connect.facebook.net/en_US/fbevents.js'); }
      for (const id of meta) w.fbq('init', id);
    }
    if (ga4.length || gtm.length) w.dataLayer ??= [];
    if (ga4.length) { w.gtag ??= function () { w.dataLayer.push(arguments); }; w.gtag('js', new Date()); ga4.forEach((id) => w.gtag('config', id, { send_page_view: false })); load('https://www.googletagmanager.com/gtag/js?id=' + ga4[0]); }
    for (const id of gtm) { w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); load('https://www.googletagmanager.com/gtm.js?id=' + id); }
    if (tiktok.length) {
      const q = (w.ttq ??= []); w.TiktokAnalyticsObject = 'ttq';
      q.methods = ['page', 'track', 'identify', 'instances', 'ready']; q._i ??= {}; q._t ??= {}; q._o ??= {};
      for (const m of q.methods) q[m] ??= (...a) => q.push([m, ...a]);
      for (const id of tiktok) { q._i[id] = []; q._i[id]._u = 'https://analytics.tiktok.com/i18n/pixel/events.js'; q._t[id] = Date.now(); load(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${id}&lib=ttq`); }
    }
    fire('PageView', {}, crypto.randomUUID?.() || String(Date.now()));
    waiting.splice(0).forEach((a) => fire(...a));
  }
  const GA = { PageView: 'page_view', Lead: 'generate_lead', InitiateCheckout: 'begin_checkout', AddToCart: 'add_to_cart', CompleteRegistration: 'sign_up', ViewContent: 'view_item' };
  function fire(name, data, id) {
    const w = window;
    if (meta.length) w.fbq('track', name, data, { eventID: id });
    if (ga4.length) w.gtag('event', GA[name] || name.toLowerCase(), data);
    if (gtm.length) w.dataLayer.push({ event: 'quiz_' + name, event_id: id, ...data });
    if (tiktok.length) name === 'PageView' ? w.ttq.page() : w.ttq.track(name, data, { event_id: id });
    server?.(name, data, id); // same id on the server, so Meta and TikTok count the event once
  }
  if (any && (funnel.settings.consent === 'off' || saved === 'yes')) start();
  return {
    ask: any && !on && !saved,
    accept() { store.set(key, 'yes'); start(); },
    refuse() { store.set(key, 'no'); waiting.length = 0; },
    track(name, data = {}, id) { if (!any) return; if (on) fire(name, data, id); else if (store.get(key) !== 'no') waiting.push([name, data, id]); },
  };
}
