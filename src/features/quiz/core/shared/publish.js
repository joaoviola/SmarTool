import { migrate } from "./schema.js";
// Builds the public page. runtimeUrl is site/entry.js bundled by the host's own build.
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const json = (v) =>
  JSON.stringify(v)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

// What visitors may receive: no webhook addresses, positions or editor data.
export function publicFunnel(f) {
  const { webhooks, matchContacts, ...settings } = f.settings;
  const { coupons, ...shop } = f.shop || {}; // coupon codes stay on the server
  return {
    ...f,
    shop,
    settings,
    revision: undefined,
    steps: f.steps.map(({ x, y, note, ...s }) => s),
  };
}
export function buildPage(funnel, { runtimeUrl, collectUrl, couponUrl, ownHosts, pageUrl }) {
  funnel = migrate(structuredClone(funnel));
  const s = funnel.settings,
    title = s.title || funnel.name,
    img = /^https:\/\//.test(s.image || "") ? s.image : "";
  return `<!DOCTYPE html>
<html lang="${esc(funnel.locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(s.description)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(s.description)}">${img ? `<meta property="og:image" content="${esc(img)}">` : ""}${pageUrl ? `<link rel="canonical" href="${esc(pageUrl)}">` : ""}
<style>html,body{margin:0;min-height:100%;background:${/^#[0-9a-f]{3,8}$/i.test(funnel.theme.bg) ? funnel.theme.bg : "#fff"}}#quiz{min-height:100vh;min-height:100dvh;display:grid}</style></head>
<body><div id="quiz"></div><script type="application/json" id="quiz-data">${json({ funnel: publicFunnel(funnel), collectUrl, couponUrl, ownHosts })}</script>
<script type="module" src="${esc(runtimeUrl)}"></script></body></html>`;
}
export const embedCode = (url, title = "Quiz") =>
  `<iframe src="${esc(url)}" title="${esc(title)}" style="width:100%;height:760px;border:0" allow="autoplay; fullscreen"></iframe>`;
