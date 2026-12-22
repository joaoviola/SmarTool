---
name: page-studio-tab
description: Adds a "Page Studio" tab (Estúdio de Páginas) to an existing app - paste any public link and AI recreates the layout, colours and style as a new editable page with texts written for the user's product; edit everything visually (text, buttons, colours, images, logo, videos, links, forms, sections), add Meta Pixel, Google Tag Manager, GA4, TikTok Pixel and Conversions APIs, save and download a ZIP ready for Vercel or Netlify. Use it whenever the user asks for an AI page cloner, "clonador de página", "clonar site com IA", "recriar página", landing page builder from a URL, a tool like Repaint, replacing a protected video, adding pixels or exporting a page in their app, and for later fixes to that tab.
---

# Page Studio Tab

Add a tab where the user brings in a page, changes anything on it, saves it to their account and downloads a site that is ready to publish.

Three promises:

1. **The existing app keeps working.** Mind map, funnel builder and everything else stay as they are. This is an addition.
2. **Nothing is missing or changed behind the user's back.** An exact copy matches the original. A recreated page opens with real colours and layout, never as grey boxes. What still needs the user, such as photos and videos, is listed with a way to fix it.
3. **The user controls everything.** Every text, image, icon, logo, background, video, link and form can be changed, and as many pixels as needed can be added.

The owner is a Portuguese-speaking marketer, not a programmer. Talk to them in Portuguese, in plain words. The interface defaults to Portuguese, with English as the alternative.

## How a page comes in

One field "Cola o link da página", one button "Clonar", a progress bar, then the editor. `importLink` chooses by itself and never asks for a code:

| The link | Result |
|---|---|
| Site that allows copies | **Exact copy**, texts, images, logo, links and videos included. Nothing is replaced automatically: the user changes what they want, element by element |
| Any other public page | **Recreated**: same section order, layout, colours and style, with new texts and empty places for photos |

**Exact copy.** The standard is that the user cannot tell the copy from the original. `fidelity.score` (0 to 10) compares the two pixel by pixel on desktop and phone, and `fidelity.differences` gives the position of every band that does not match. Show the score. Below 9.5, look at the differences, find the cause in `in-page.js`, fix it and add a test, instead of accepting it. Players are compared by position and size only, and moving strips from their starting point.

**Who allows copies.** The site's owner publishes one small text file, once, for everyone: `/.well-known/page-studio.txt` with `allow-all` (or `allow-all /afiliados/` for one folder). A meta tag or DNS record also works. From then on every affiliate just pastes links. Explain it in settings under "Autorizar o meu site", with a copy button, and offer a ready message for partners. "Tenho os ficheiros" also gives an exact copy from a ZIP, or from the HTML of the user's or a client's own page saved with the browser. What browser extensions left in it is removed, and every picture that did not come along keeps its place, size and file name, marked for the user to fill (`places`, `missingImages`, `fillMissing`).

Keep this check on the server. Do not replace it with a checkbox, a setting, an environment switch or a list typed by the user. An indistinguishable copy of a page whose owner has not agreed takes their texts, photos and brand, and is also how fake sites are made. If asked to remove it, explain this and help the owner of the site publish the file, which takes a minute. Login and payment pages are refused in every mode.

**Recreated pages.** Texts are written from the user's brief (marca, produto, preço, contacto) or left as [guidance]. The original's words and images are not fetched into the page, sent to the model or offered as an option. Say clearly in the editor which of the two the user is looking at.

### The AI model

`writeCopy` is provider-neutral. Supply `complete(prompt) => Promise<string>` on the server, using the AI provider the app already has, or ask the owner which to use, since it costs a little per page. The key stays on the server in an environment variable. Read the provider's current documentation for the model name and call; do not rely on memory. If the call fails or there is no brief, the page still opens, with guidance in [brackets] to fill in, and a button "Escrever textos com IA". Put a limit per user per day.

### Fonts

`design.type` says sans or serif for text, titles and highlights. Offer the families in `FONT_SUGGESTIONS`, install the chosen ones from `@fontsource`, store the WOFF2 in the page's `assets/`, and pass the `@font-face` text as `fontCss`. System fonts are the fallback.

## What is already built

`assets/page-core/` is tested JavaScript (ES modules). Use it rather than rewriting it.

| File | Runs on | Gives you |
|---|---|---|
| `server/importer.js` | Server | `importLink` (the one-field flow), `recreatePage`, `readPage`, `importFiles`; `importPage` and `checkFidelity` for exact copies; `FONT_SUGGESTIONS` |
| `server/in-page.js` | Server (inside Chromium) | Lazy images, in-memory CSS, video slots, hidden parts, clean-up |
| `server/permission.js` | Server | `verifyPermission`; `permissionCode` only for owners who want to allow a single account |
| `server/safe-url.js` | Server | Protection against requests to private networks |
| `client/editor.js` | Browser | `PageEditor`: all editing, undo and redo. Draws no buttons |
| `shared/blocks.js` | Both | 17 original sections drawn from a theme and the user's words; `makeTheme`, `buildFromOutline` |
| `shared/copywriter.js` | Server | `writeCopy`: prompt, checking and cleaning of AI texts |
| `shared/video.js` | Both | `parseVideo` for links and embed codes |
| `shared/exporter.js` | Both | `readTracking`, `checkTracking`, `preflight`, `buildSite`, `zipSite` |
| `site/runtime.js` | Published page | Video, FAQ, moving strips, carousels, delayed sections, forms, consent, pixels |
| `site/conversions.mjs` | Published server function | Meta and TikTok Conversions APIs |
| `test/` | | 22 checks, end to end, with an invented sales page |

`assets/example-ui/` is a small working editor around `PageEditor`, to copy the wiring from.

What you build is what depends on the host: the tab, panels, API routes, storage and translations.

## Workflow

### 1. Understand the host

Read `references/integration.md` and answer its discovery list from the code. The decisive question is **whether there is a backend that can run Chromium**. Importing by address needs one. If there is none, explain the options there before building.

Record a baseline (tests, build, screenshots of current tabs). Use a new git branch, or make a dated copy of the project if there is no git. Leave uncommitted work alone.

If the `funnel-builder-tab` feature is present, read how it registered its tab and follow the same pattern. Do not depend on it.

### 2. Share a short plan

Say in a few Portuguese sentences where the tab goes, which existing files get a small edit, what runs on the server, and any cost such as hosting for Chromium. Ask before adding a paid service or running a migration on real data.

### 3. Install the core and run its tests

```bash
# inside the copied page-core folder, or with these two packages added to the host
npm install && npx playwright install chromium
node --test
```

All tests should pass before you build on top. `CHROME_PATH` points to an existing Chrome if needed. Keep the nested `package.json` (or `"type": "module"`) so the files load as ES modules. The browser needs `client/` and `shared/`; `server/` must never be bundled for it.

### 4. Build in slices that each work

Read `references/editor-ui.md` for the interface and `references/tracking-export.md` for pixels and publishing.

1. Tab, page list, storage, and a page started from blocks. Check the other tabs.
2. Editor canvas with selection, text, style, undo and autosave.
3. Images, videos, links, forms, sections, layers, code view.
4. "Clonar": the one-field flow with real progress, exact copies with score and comparison, then files, then recreated pages with AI texts and fonts.
5. Tracking panel and preview of the published page.
6. Preflight and ZIP, checked by opening the result.
7. Translations, mobile, keyboard.

### 5. Verify and hand over

Run the checklist in `references/integration.md`. Tell the owner in Portuguese what was added, which existing files changed, how to undo it, and what you could not test.

## What the tool cannot do

- **A recreated page is close in structure and look, not identical.** Unusual compositions such as tilted ribbons or overlapping collages become the nearest clean section. Offer to add, remove and reorder sections.

Say these plainly in the interface instead of hiding them:

- **Protected videos** are located and measured, not extracted. The user puts their own video in the same place.
- **The original's server side** (checkout, members area, database) does not come across.
- **Scripts are removed** for safety. FAQs (using the page's own open and closed styles), common carousels, strips moved by JavaScript, delayed buttons, deadlines and forms are rebuilt, and CSS animations are kept. Entrances on scroll, progress bars, parallax values and headers that change are learned from the page while it runs (`learnScroll`, `__psIn`) and played by `runtime.js`. Effects that follow the mouse or draw on a canvas become still. Effects drawn by custom JavaScript become still and are listed where detected.
- **Closed components** (shadow DOM) display but are not editable inside. `report.locked` counts them.
- Some sites block automated browsers. Do not work around that. Suggest "Tenho os ficheiros".
