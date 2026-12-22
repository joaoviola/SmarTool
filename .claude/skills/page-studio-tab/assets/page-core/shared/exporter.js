// Finished page -> folder ready for Vercel, Netlify or any static host. Works in Node and in the browser.
import { zipSync, strToU8 } from 'fflate';

// Every channel is a list: add as many as needed.
const ID = { meta: /^\d{8,20}$/, gtm: /^GTM-[A-Z0-9]{4,10}$/, ga4: /^G-[A-Z0-9]{6,12}$/, googleAds: /^AW-\d{6,14}$/, tiktok: /^[A-Z0-9]{10,30}$/, clarity: /^[a-z0-9]{6,20}$/i };
export const TRACKING_CHANNELS = Object.keys(ID);
/**
 * Saved form -> clean lists. Items may be strings or objects:
 *   meta, tiktok: { id, name, server }      server: also send through the Conversions API
 *   googleAds:    { id, label, event }      label: from the conversion in Google Ads; event: when to send it
 *   gtm, ga4, clarity: "ID"                 custom: { name, place: 'head' | 'body', code }
 */
export function readTracking(t = {}) {
  const list = (v, old) => [].concat(v ?? [], old ? { id: old[0], server: old[1] } : []).map((x) => (typeof x === 'string' ? { id: x } : x)).filter((x) => x?.id?.trim?.()).map((x) => ({ ...x, id: x.id.trim() })).filter((x, i, l) => l.findIndex((y) => y.id === x.id && y.label === x.label && y.event === x.event) === i);
  const many = Array.isArray(t.gtm) ? t.gtm : t.gtm ? [t.gtm] : [];
  return { meta: list(t.meta, t.metaPixel && [t.metaPixel, t.metaServer]), tiktok: list(t.tiktok, t.tiktokPixel && [t.tiktokPixel, t.tiktokServer]), gtm: list(many), ga4: list([].concat(t.ga4 || [])), googleAds: list([].concat(t.googleAds || [])), clarity: list([].concat(t.clarity || [])),
    custom: [...(t.custom || []), ...(t.customHead ? [{ place: 'head', code: t.customHead }] : []), ...(t.customBody ? [{ place: 'body', code: t.customBody }] : [])].filter((c) => c.code?.trim()), verification: t.verification || {}, consent: t.consent === 'not-required' ? 'not-required' : 'required', privacyUrl: t.privacyUrl || '' };
}
export function checkTracking(tracking = {}) {
  const t = readTracking(tracking), e = [];
  for (const k of TRACKING_CHANNELS) for (const x of t[k]) if (!ID[k].test(x.id)) e.push(`bad-id:${k}:${x.id.slice(0, 40)}`);
  for (const x of t.googleAds) if (x.label && !/^[\w-]{8,40}$/.test(x.label)) e.push('bad-id:googleAds:' + x.label.slice(0, 40));
  if (/EAA[A-Za-z0-9]{40,}/.test(JSON.stringify(tracking))) e.push('token-in-page');
  return e;
}
/** Problems to show before download. level "error" should block, "warning" should not. */
export function preflight(html, { tracking = {}, sourceHost = '' } = {}) {
  const out = [], add = (level, code, detail) => out.push({ level, code, detail }), vis = html.replace(/<style[\s\S]*?<\/style>/gi, ''), tags = (re) => vis.match(re) || [];
  const left = vis.replace(/<[^>]+>/g, '\n').match(/\[[^\]\n]{3,}\]/g) || []; if (left.length) add('error', 'placeholder-text', left.length);
  const img = tags(/alt="(Imagem a substituir|Image to replace)"/g).length; if (img) add('error', 'placeholder-image', img);
  const miss = tags(/<img\b[^>]*data-ps-missing/g).length; if (miss) add('error', 'image-missing', miss);
  const v = tags(/<div\b[^>]*data-ps-video[^>]*>/g).filter((t) => !/data-ps-src="[^"]+"/.test(t)).length; if (v) add('error', 'video-not-replaced', v);
  const f = tags(/<form\b[^>]*data-ps-form(?!="(whatsapp|webhook|netlify)")[^>]*>/g).length; if (f) add('error', 'form-not-connected', f);
  for (const e of checkTracking(tracking)) { const [code, where, id] = e.split(':'); add('error', where ? `${code}:${where}` : code, id); }
  const dead = tags(/<a\b[^>]*\shref="#?"[^>]*>/g).length; if (dead) add('warning', 'empty-link', dead);
  if (sourceHost) { const n = vis.split(sourceHost).length - 1; if (n) add('warning', 'still-points-to-source', n); }
  const remote = tags(/<(?:img|source|video)\b[^>]*\ssrc="https?:[^"]+"/g).length; if (remote) add('warning', 'remote-media', remote);
  const alt = tags(/<img\b[^>]*>/g).filter((t) => !/\salt=/.test(t)).length; if (alt) add('warning', 'image-without-alt', alt);
  if (!/<title>[^<]+<\/title>/i.test(html)) add('error', 'no-title'); if (!/name="description"/i.test(html)) add('warning', 'no-description');
  const t = readTracking(tracking);
  if (TRACKING_CHANNELS.some((k) => t[k].length) || t.custom.length) { if (!t.privacyUrl) add('warning', 'no-privacy-page'); if (!/data-ps-event=/.test(html)) add('warning', 'no-conversion-event'); } else add('warning', 'no-tracking');
  return out;
}

/** Images and fonts embedded in the page become files in assets/, so the page loads fast. */
export function splitInline(html, assets = new Map()) {
  const out = new Map(assets), EXT = { jpeg: 'jpg', 'svg+xml': 'svg', 'x-icon': 'ico' };
  html = html.replace(/data:(image|font|video)\/([\w.+-]+);base64,([A-Za-z0-9+/=]{1500,})/g, (all, kind, type, b64) => {
    let h = 2166136261, g = 5381; for (let i = 0; i < b64.length; i++) { const c = b64.charCodeAt(i); h = Math.imul(h ^ c, 16777619); g = (Math.imul(g, 33) + c) | 0; }
    const path = `assets/${(h >>> 0).toString(16).padStart(8, '0')}${(g >>> 0).toString(16).padStart(8, '0')}.${EXT[type] || type.replace(/\W/g, '')}`;
    if (!out.has(path)) out.set(path, { type: `${kind}/${type}`, body: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }); return path;
  });
  return { html, assets: out };
}

/** files: { runtime, conversions } = text of site/runtime.js and site/conversions.mjs. assets: Map path -> { body } */
export function buildSite({ html, assets = new Map(), tracking = {}, files, name = 'landing' }) {
  const bad = checkTracking(tracking); if (bad.length) throw new Error(bad.join(', '));
  const slug = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'landing';
  ({ html, assets } = splitInline(html, assets));
  const t = readTracking(tracking), metaApi = t.meta.filter((x) => x.server), tiktokApi = t.tiktok.filter((x) => x.server), server = metaApi.length + tiktokApi.length > 0;
  const ids = Object.fromEntries(['meta', 'gtm', 'ga4', 'tiktok', 'clarity'].map((k) => [k, t[k].map((x) => x.id)]));
  const config = { ...ids, googleAds: t.googleAds.map(({ id, label, event }) => ({ id, label: label || '', event: event || '' })), serverEvents: server, hasTracking: TRACKING_CHANNELS.some((k) => t[k].length) || t.custom.length > 0, consent: t.consent, privacyUrl: t.privacyUrl };
  const code = (place) => t.custom.filter((c) => (c.place === 'body') === (place === 'body')).map((c) => c.code).join('\n');
  const attr = (v) => String(v).replace(/^.*content=["']([^"']+).*$/s, '$1').replace(/[^\w=.-]/g, '').slice(0, 200), proof = [['facebook-domain-verification', t.verification.meta], ['google-site-verification', t.verification.google]].filter((x) => x[1]).map(([n, v]) => `<meta name="${n}" content="${attr(v)}">`).join('');
  const tpl = (id, code) => (code ? `<template id="${id}">${code.replace(/<\/?template[^>]*>/gi, '')}</template>` : '');
  const before = (s, tag, add) => { const i = s.toLowerCase().lastIndexOf(tag); return i < 0 ? s + add : s.slice(0, i) + add + s.slice(i); };
  let page = before(html, '</head>', proof + '<style>[data-ps-hidden]{display:none!important}</style>');
  page = before(page, '</body>', `${tpl('ps-custom-head', code('head'))}${tpl('ps-custom-body', code('body'))}<script src="config.js"></script><script src="runtime.js"></script>`);
  const out = { 'public/index.html': page, 'public/config.js': `window.PS_CONFIG=${JSON.stringify(config).replace(/</g, '\\u003c')};`, 'public/runtime.js': files.runtime };
  for (const [p, f] of assets) if (/^assets\/[\w.-]+$/.test(p) && page.includes(p)) out['public/' + p] = new Uint8Array(f.body || f);
  const headers = [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }], cache = { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' };
  out['vercel.json'] = JSON.stringify({ $schema: 'https://openapi.vercel.sh/vercel.json', framework: null, buildCommand: null, outputDirectory: 'public', cleanUrls: true, headers: [{ source: '/(.*)', headers }, { source: '/assets/(.*)', headers: [cache] }] }, null, 2);
  out['netlify.toml'] = `[build]\n  publish = "public"\n  command = ""\n${server ? '  functions = "netlify/functions"\n' : ''}\n[[headers]]\n  for = "/*"\n  [headers.values]\n    X-Content-Type-Options = "nosniff"\n    Referrer-Policy = "strict-origin-when-cross-origin"\n\n[[headers]]\n  for = "/assets/*"\n  [headers.values]\n    Cache-Control = "${cache.value}"\n`;
  out['package.json'] = JSON.stringify({ name: slug, private: true, type: 'module', engines: { node: '>=20' } }, null, 2);
  if (server) {
    out['lib/conversions.mjs'] = files.conversions;
    out['api/events.js'] = `import { handleEvent } from '../lib/conversions.mjs';\n\nexport default async function handler(req, res) {\n  if (req.method !== 'POST') return res.status(405).end();\n  let body = req.body;\n  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }\n  const h = req.headers;\n  const r = await handleEvent({ body, origin: h.origin, host: h['x-forwarded-host'] || h.host, ip: String(h['x-forwarded-for'] || '').split(',')[0].trim(), userAgent: h['user-agent'] });\n  res.status(r.status).json(r.json);\n}\n`;
    out['netlify/functions/events.mjs'] = `import { handleEvent } from '../../lib/conversions.mjs';\n\nexport default async (req, context) => {\n  if (req.method !== 'POST') return new Response(null, { status: 405 });\n  const body = await req.json().catch(() => null);\n  const r = await handleEvent({ body, origin: req.headers.get('origin'), host: new URL(req.url).host, ip: context.ip, userAgent: req.headers.get('user-agent') });\n  return Response.json(r.json, { status: r.status });\n};\n\nexport const config = { path: '/api/events' };\n`;
    out['.env.example'] = [...metaApi.map((x) => `META_CAPI_TOKEN_${x.id}=`), ...(metaApi.length ? ['META_API_VERSION=v26.0', 'META_TEST_EVENT_CODE='] : []), ...tiktokApi.map((x) => `TIKTOK_ACCESS_TOKEN_${x.id}=`), ...(tiktokApi.length ? ['TIKTOK_TEST_EVENT_CODE='] : [])].join('\n') + '\n';
  }
  out['.gitignore'] = '.env\n.vercel\n.netlify\nnode_modules\n';
  out['LEIA-ME.md'] = `# ${name}\n\n## Publicar\n\n- **Vercel:** abre um terminal nesta pasta e corre \`npx vercel --prod\`, ou envia a pasta para o GitHub e importa-a na Vercel. Não é preciso escolher nenhuma framework. O plano gratuito (Hobby) é só para uso pessoal e não comercial; uma página de vendas precisa do plano Pro.\n- **Netlify:** corre \`npx netlify-cli deploy --prod\`, ou importa do GitHub.${server ? '' : ' Também podes arrastar a pasta `public` para app.netlify.com/drop.'}\n- **Outro alojamento (cPanel, FTP):** envia o conteúdo da pasta \`public\`.${server ? ' A API de conversões não funciona aí, porque precisa de um servidor; os pixels continuam a funcionar.' : ''}\n${server ? `\n## API de conversões\n\nNas definições do projeto (Environment Variables) cria as variáveis do ficheiro \`.env.example\`, uma por cada pixel, e publica outra vez. Nunca ponhas os tokens dentro da página. Testa com o código de teste da plataforma e apaga-o no fim.\n\nA compra (Purchase) não é enviada pela página: deve vir da confirmação do teu sistema de pagamento.\n` : ''}`;
  return out;
}
export const zipSite = (site) => zipSync(Object.fromEntries(Object.entries(site).map(([k, v]) => [k, typeof v === 'string' ? strToU8(v) : v])), { level: 6 });
