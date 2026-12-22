---
name: funnel-builder-tab
description: Adds a visual sales-funnel builder (Funnelytics-style canvas with page, traffic, action, message and payment icons, percentages on arrows, revenue forecast and 4 ready-made templates) as a NEW TAB inside an existing mind-map or diagram app, without changing what already works. Use it whenever the user asks for a funnel builder, funnel tab, "construtor de funil", "aba de funil", "funil de vendas", funnel mapping, funnel simulation or Funnelytics-like features in their app, and for later changes to that tab such as new icons, templates or forecast fixes.
---

# Funnel Builder Tab

Add a funnel canvas beside the user's existing mind-map builder. The user draws a funnel with recognisable icons, types traffic and percentages, and sees people, sales, cost and profit update live.

Two promises matter equally:

1. **The mind map keeps working exactly as before.** The owner uses it today. This is an addition, not a refactor.
2. **Every element is recognisable at a glance.** A checkout looks like a checkout, WhatsApp looks like WhatsApp.

The owner is a Portuguese-speaking marketer, not a programmer. Talk to them in Portuguese, in plain words. The interface defaults to Portuguese with English as the alternative.

## What is already built

`assets/funnel-core/` is tested, dependency-free JavaScript (ES modules). Use it instead of rewriting it: the icon drawing, forecast maths and templates are the parts that are easiest to get subtly wrong.

| File | Gives you |
|---|---|
| `catalog.js` | 92 elements in 6 categories, names and hints in pt/en, accent-insensitive search |
| `icons.js`, `glyphs.js` | `nodeMarkup(type)` for the canvas, `iconSvg(type)` for the palette, `DEFAULT_THEME` |
| `brand-icons.generated.js` | Empty until you run the script in step 3 |
| `schema.js` | Document format, `createFunnel`, `validateFunnel`, `removeNodes` |
| `forecast.js` | `forecast`, `findLevers`, `trafficForGoal`, `compareActuals` |
| `geometry.js`, `render.js` | `edgePath`, `bounds`, `renderFunnelSvg` for export and thumbnails |
| `templates.js` | 4 funnels, `instantiateTemplate(id, { locale, currency })` |
| `test/` | `node --test` suite |

What you build is the part that depends on the host app: the tab, the interactive canvas, the panels, persistence and translations.

## Workflow

### 1. Understand the host before touching it

Read `references/integration.md` and follow its discovery list. Find out the framework, how tabs or routes work, which canvas technology the mind map uses, where documents are saved, how translation and theming work, and how to run the app and its tests.

Record a baseline: current tests, build result, and screenshots of the mind map. If something already fails, say so now, so it is not later confused with your change.

If git is in use, work on a new branch and leave uncommitted work alone. If there is no git, make a dated copy of the project folder first.

### 2. Share a short plan

In a few Portuguese sentences say where the tab will appear, which existing files need a small edit and why, and which new folder holds everything else. Continue unless something is destructive or truly ambiguous.

### 3. Install the core and the platform icons

Copy `assets/funnel-core/` into the new feature folder, for example `src/features/funnel/core/`. Then generate the platform icons from maintained open libraries:

```bash
npm i -D simple-icons @fortawesome/free-brands-svg-icons
node <skill>/scripts/build-brand-icons.mjs <project root> <path to funnel-core>
(cd <path to funnel-core> && node --test)
node <skill>/scripts/build-gallery.mjs <path to funnel-core> /tmp/funnel-gallery.html pt
```

Open the gallery and look at it: it is the visual target for the palette and templates. Expect `14/14 brand icons written`. If a library drops a logo, the fallback glyph and the name still identify the element. Do not redraw logos by hand, and do not copy icons, code or screens from Funnelytics; the look here is deliberately the owner's own.

If the host has no npm or build step, run the script in a temporary folder and copy the generated file in. If it is strict TypeScript, add a `.d.ts` or convert the files, keeping the tests passing.

### 4. Build in slices that each work

Read `references/canvas-ux.md` before starting this step.

1. Tab with an empty canvas, pan and zoom. Check the mind map again.
2. Palette, drag or tap to add, move, select, delete.
3. Connections with type and percentage, then labels and inspector.
4. Save, load, undo and redo.
5. Forecast bar, number chips, levers and goal (`references/forecast.md`).
6. Template picker, export and import, translations, mobile.

### 5. Verify and hand over

Run the checklist at the end of `references/integration.md`. Then tell the owner in plain Portuguese what was added, what existing files changed, how to undo it, and anything you could not test.

## Design rules

Shape gives the category, the symbol gives the meaning, colour gives the platform or outcome. This is what makes a crowded funnel readable, so keep it when adding elements.

| Category | Shape | Example |
|---|---|---|
| Pages | Browser window with a different wireframe each | Checkout: cart, fields, green button |
| Traffic | Circle in the platform colour; coin badge = paid | Facebook, Facebook Ads |
| Actions | Hexagon; green = sale, amber = contact, red = lost, violet = neutral | Purchase, abandoned cart |
| Messages | Rounded square | Email sequence, WhatsApp message |
| Payments | Ticket outline | Multicaixa Express, bank transfer |
| Other | Outlined tile | Delivery, CRM, custom image |

- Arrows: solid = main path, dashed = follow-up, dashed red = said no, dotted = visual only.
- Always show the name under the icon. Colour alone never carries meaning.
- Map the host's own colours and font onto the `theme` option, so the tab looks native. Keep platform colours and the good/lead/bad meanings.
- The owner can override name, colour and image on every node.

To add an element, add one line to `catalog.js` with both languages. A new symbol also needs `scripts/build-glyphs.mjs` (with `lucide-static` installed). The test suite rejects missing glyphs and two elements that look the same.

## Limits to respect

- Template numbers are examples. Label them so in the interface, and never present them as market averages.
- This is a planning tool. Live visitor tracking needs a server, consent handling and access to the user's pages. Do not fake it. Manual "actual" numbers are supported through `compareActuals`.
- Keep the icon licences: `LICENSE-LUCIDE.txt` stays with the core, and an About or credits area mentions Font Awesome Free (CC BY 4.0) when its icons are used.
