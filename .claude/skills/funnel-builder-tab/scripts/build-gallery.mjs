#!/usr/bin/env node
// Visual reference: every icon with its name and meaning, plus the four templates.
// Usage: node build-gallery.mjs <funnel-core folder> <output.html> [pt|en]
import { writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [core, out, locale = 'pt'] = process.argv.slice(2);
if (!core || !out) { console.error('Usage: build-gallery.mjs <funnel-core folder> <output.html> [pt|en]'); process.exit(1); }
const F = await import(pathToFileURL(join(resolve(core), 'index.js')));
const icons = F.CATEGORIES.map((c) => `<h2>${F.esc(c[locale])}</h2><div class="g">${F.ELEMENTS.filter((e) => e.category === c.id).map((e) =>
  `<figure>${F.iconSvg(e.id, { locale })}<figcaption><b>${F.esc(e.name[locale])}</b>${F.esc(e.hint[locale])}</figcaption></figure>`).join('')}</div>`).join('');
const tpl = F.TEMPLATES.map((t) => `<section class="t" id="${t.id}"><h2>${F.esc(t.name[locale])}</h2><p>${F.esc(t.goal[locale])}</p>${F.renderFunnelSvg(F.instantiateTemplate(t.id, { locale }))}</section>`).join('');
writeFileSync(out, `<!doctype html><html lang="${locale}"><meta charset="utf-8"><title>Funnel elements</title><style>body{font:14px system-ui;color:#1B2A41;margin:32px;background:#F6F7F9}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px}figure{margin:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;text-align:center;gap:8px}figcaption{font-size:12px;color:#5B6B82;min-height:64px}b{display:block;color:#1B2A41;font-size:13px}.t svg{max-width:100%;height:auto}</style>${icons}${tpl}</html>`);
console.log('wrote ' + out);
