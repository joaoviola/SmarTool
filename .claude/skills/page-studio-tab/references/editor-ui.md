# Interface

## Screens

**Pages:** cards with thumbnail, name, last change, status (Rascunho, Pronta). Buttons: "Importar página", "Começar do zero". Menu: open, duplicate, rename, download, delete.

**Clonar:** one field "Cola o link da página" and the button "Clonar". Below, closed by default, the product details used only when a page has to be recreated.

Progress shows real steps sent by the server, never a timer: A abrir a página, A percorrer a página, A guardar imagens e letras, A comparar com o original. Pass `onStep` in the options of `importLink`; it is called with `opening`, `reading`, `saving` and `comparing`. Then open the editor directly.

For an exact copy show "Semelhança: 10 em 10" and a button "Comparar" with original and copy side by side and a slider, for desktop and phone, marking `fidelity.differences`. Do not replace anything.

For a recreated page say: "Este site não autoriza cópias exatas. Recriámos o layout e as cores, com textos novos." with a link to "Autorizar o meu site".

For recreated pages, offer "Outra versão dos textos" (calls `writeCopy` again with the stored outline) for the whole page or one section, and "Cores": the colours read, the user's brand colours, or a pick of their own.

Under the main button, a small link "Tenho os ficheiros" (ZIP or HTML, with the tick "Tenho direito a usar este conteúdo", stored with user and date). When a link belongs to a site with `allow-all`, the exact page opens instead, with the report below.

**Autorizar o meu site** (for producers and companies, reached from settings): the file content with a copy button, where to put it, the meta tag alternative, the option to allow only one folder, a button "Testar", and how to withdraw permission (delete the file). A message ready to send to a partner: "Para os teus afiliados copiarem as tuas páginas com um clique, publica este ficheiro uma única vez no teu site."

Show real steps: A abrir a página, A guardar imagens e estilos, A verificar a cópia.

**Report after an exact copy:** a side-by-side comparison (`screenshots.desktop` and `fidelity.desktop`) and a to-do list.

| From | Show | Action |
|---|---|---|
| `fidelity` | "98% do texto, 14 de 14 imagens" | Open comparison |
| `missing` | Files that could not be saved | Replace |
| `videos` | Each video, its size, "protegido" if so | Put my video |
| `forms` | Where each one used to send data | Connect form |
| `links` | External links, grouped by address | Replace all |
| `hidden` | Parts hidden at load, often delayed buttons | Show, or set a time |
| `behaviours` | Carousels rebuilt, to check; countdowns that need a deadline | Go to element |
| `trackers` | Old pixels removed, with ids | Information only |

Present `textKept` below 0.95, `heightRatio` outside 0.9 to 1.1, `brokenImages` or `stillRemote` as "needs checking", never as success.

## Editor layout

- **Top:** back, name, save status, undo, redo, Computador/Tablet/Telemóvel (1280, 768, 390), Editar/Visualizar, Pixels e rastreio, Verificar e descarregar.
- **Left:** Camadas (`layers()`), Adicionar secção (`insertBlock`), Imagens (`images()`), Vídeos, Links, Cores (`colours()`).
- **Centre:** the iframe at the chosen width, scaled to fit. Reserve the zoom for the wrapper, not the page.
- **Right:** inspector for the selection, with a breadcrumb from `describe().path` so the parent box is one click away.

The device choice also sets the `device` passed to `setStyle`. Say so: "A editar só no telemóvel". On phones, panels become bottom sheets; text, image, link and colour editing must work there.

## Wiring

```js
const ed = new PageEditor(iframe, { baseHref: `/api/studio/pages/${id}/files/`, locale });
ed.on('select', (info) => renderInspector(info));   // null when nothing is selected
ed.on('change', () => saveLater(() => ed.getHtml()));
ed.on('history', ({ canUndo, canRedo }) => updateButtons(canUndo, canRedo));
await ed.load(page.html);
```

Keep one instance and one iframe outside framework re-rendering. The editor handles Ctrl/Cmd+Z, Y, D, Delete, Enter (edit text) and Escape (parent) while focus is in the page; add the same for the panels, never while typing in a field. If `baseHref` needs authentication, use a same-site cookie, because images cannot send headers.

## Inspector by `kind`

| kind | Fields and method |
|---|---|
| text | Double-click to type; bold, italic, colour, link: `format`. Font, size, weight, spacing, alignment: `setStyle` |
| button | Text, link, new tab: `setLink`. Conversion event: `setEvent`. Colour, corners, padding |
| image | Upload or choose, "replace everywhere", alt text: `replaceImage` |
| video | Link, embed code or upload, proportion, cover: `replaceVideo`. Error if it returns false |
| form | WhatsApp, webhook or Netlify, thank-you page: `setForm`; event |
| field | Label, hint, name, required: `setElementHtml` through a small form |
| section, box | Background colour, own background image (`replaceImage`), spacing, width, alignment |
| icon, text logo | Colour (`fill`, `stroke`), or the user's image in its place: `replaceWithImage` |
| embed | Address shown; keep, remove or replace with HTML |
| all | Duplicate, move up or down, delete, show after N seconds (`setReveal`), reset style, code view |

**Missing pictures.** When `missingImages()` is not empty, show "Imagens em falta: N" first, with name and size. Accept many files at once: `fillMissing` puts each one in every place with the same file name. Clicking an entry goes to that place.

**Nothing may be out of reach.** "Elementos neste ponto" lists everything under the click (`elementsHere`), for photos behind other layers. "Mostrar respostas fechadas" opens every FAQ for editing (`openPanels`). Test by walking every element of a cloned page: each text must open for typing and each image, icon and video must be replaceable.

Also needed: find and replace text (`replaceText`), replace one colour everywhere (`replaceColour`), page font (`setFont`), custom CSS (`setCustomCss`), title, description, share image, icon and language (`setSeo`), "Mostrar elementos escondidos" (`showHidden`), and a real deadline (`setCountdown`).

Fonts: let the user upload WOFF2 or pick from a list of open fonts that the server stores in `assets/`. Pass the `@font-face` text as `importCss`. Remind them that fonts of an imported page may need their own licence.

Code view: use the host's code editor or a plain textarea. Scripts do not belong in page HTML; they go in "Código personalizado" under Rastreio, where they are kept for the published page only.

Testimonials and deadlines: the blocks ask for real ones. Do not generate invented reviews or timers that restart.

## Preview

"Visualizar" shows the published result from `buildSite`: scripts run there, so keep it away from the app. Either serve it from a separate domain with a short-lived link, or inline `config.js`, `runtime.js` and the assets into one HTML string and load it in `<iframe sandbox="allow-scripts allow-forms allow-popups" srcdoc>` **without** `allow-same-origin`. Add a switch "Simular rastreio" that lists events instead of sending them; off by default, so previews do not pollute ad accounts.
