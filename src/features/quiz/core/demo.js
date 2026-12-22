import { mountBuilder } from './client/builder.js';
import { translator } from './shared/i18n.js';
import { fromTemplate, templateName, TEMPLATES, sampleEvents } from './shared/templates.js';
const $ = (id) => document.getElementById(id), read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked */ } };
let builder, mine = [], sample = [];
const dark = () => { const a = document.documentElement.dataset.theme; return a ? a === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; };
function open(funnel, lang) {
  builder?.destroy(); mine = []; sample = sampleEvents(funnel);
  const pt = lang === 'pt'; document.documentElement.lang = lang; $('lang').value = lang;
  $('note').textContent = pt ? 'Demonstração: visitas e contactos são exemplos. O que montares fica só neste navegador.' : 'Demo: visits and contacts are examples. What you build stays in this browser only.';
  $('tpl').replaceChildren(new Option(pt ? 'Abrir um modelo…' : 'Open a template…', ''), ...TEMPLATES.map((x) => new Option(templateName(x, lang), x)));
  write('qf-demo', funnel);
  builder = mountBuilder($('b'), { funnel, lang, theme: dark() ? 'dark' : 'light', view: 'flow', onSave: async (f) => { write('qf-demo', f); return {}; }, loadEvents: async () => [...sample, ...mine], onEvent: (e) => mine.push(e),
    uploadImage: async (file) => { const im = await createImageBitmap(file), k = Math.min(1, 700 / Math.max(im.width, im.height)), c = Object.assign(document.createElement('canvas'), { width: im.width * k, height: im.height * k }); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82); },
    download: async (_name, text) => { try { await navigator.clipboard.writeText(text); $('note').textContent = pt ? 'CSV copiado. Na tua ferramenta, este botão descarrega o ficheiro.' : 'CSV copied. In your tool this button downloads the file.'; } catch { /* refused */ } },
    onPublish: async (f) => ({ url: `https://o-teu-dominio.example/q/${f.slug || 'quiz'}` }) });
  window.__builder = builder;
}
const lang = read('qf-lang') || 'pt', saved = read('qf-demo');
open(saved?.steps?.length ? saved : fromTemplate('diagnosis', translator(lang)), lang);
$('tpl').onchange = (e) => { if (e.target.value) open(fromTemplate(e.target.value, translator($('lang').value)), $('lang').value); };
$('lang').onchange = (e) => { write('qf-lang', e.target.value); open(builder.getFunnel(), e.target.value); };
new MutationObserver(() => builder.setTheme(dark() ? 'dark' : 'light')).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => builder.setTheme(dark() ? 'dark' : 'light'));
