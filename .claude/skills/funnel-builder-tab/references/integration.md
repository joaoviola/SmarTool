# Integrating without breaking the mind map

## Discovery list

Answer each from the code, not from assumption.

- **Stack:** framework, language, bundler, package manager (use the lockfile's), or a single HTML file?
- **Navigation:** tabs in state, a router, or separate pages? What does the tab component expect?
- **Canvas:** React Flow, Konva, Fabric, GoJS, D3, plain SVG or canvas? Which version?
- **Documents:** localStorage, IndexedDB, file, API or database? What are the keys, tables and load/save functions? Is there autosave?
- **Global listeners:** does the mind map listen on `window` or `document` for Delete, Ctrl+Z, wheel or paste?
- **Translations:** library, file locations, how the language is chosen.
- **Theme:** CSS variables, Tailwind config, dark mode, fonts, button and dialog components.
- **Access:** logins, plans or limits that the new tab should also respect.

## Choosing the canvas

1. **Host library fits** (React Flow, for instance): use the same one. Wrap `nodeMarkup` in a custom node. Give the funnel its own provider and store. In React Flow set `nodeOrigin={[0.5, 0.5]}`, because funnel `x,y` are icon centres.
2. **Host canvas is custom:** build a separate SVG canvas in the funnel folder: one `<g>` with the pan/zoom transform, edges first, nodes after, chips on top. Do not generalise the mind-map canvas to serve both. That refactor is the most likely way to break it.
3. **No library and a framework is present:** option 2 is enough for a few hundred nodes. Add a dependency only if it clearly saves work and its licence allows the owner's use.

`nodeMarkup` output is safe to inject as HTML: user image links are checked and escaped. Render labels, notes and URLs as text through the framework, never as HTML. Open node URLs only if they start with `http://` or `https://`, with `rel="noopener noreferrer"`.

## Isolation rules

- All new code lives in one feature folder. Existing files get only the registration edits: tab, route, translation keys, and possibly a document-type entry.
- Do not rename, reformat, upgrade or "tidy" existing code. If you spot a bug there, report it to the owner.
- Lazy-load the tab if the bundler allows it, so a fault there cannot stop the mind map from opening. Add an error boundary where the framework has one.
- Prefix or scope CSS. No new global element selectors or resets.
- Attach keyboard and wheel handlers to the funnel canvas element. If the mind map uses global ones, make sure only the visible tab responds, ideally through the host's existing unmount or active flag.
- Keep each tab's state when switching. Do not lose unsaved mind-map work.

## Saving

- Use the host's storage mechanism with a **separate** key, store or table, such as `funnels:v1`. Never write to or migrate the mind-map data.
- Database host: add a new table or a new type value with the same owner and access rules as mind maps. Show the migration to the owner and get a yes before running it on real data.
- Store the document as defined in `schema.js`, not the canvas library's internal objects. Convert at the edges.
- On load or import run `validateFunnel`. On errors keep the original data, explain, and do not overwrite it.
- Autosave with a short delay, flush on tab change, and show "Guardado", "A guardar" or "Não foi possível guardar" truthfully. Catch quota and network errors.
- Uploaded images: accept PNG, JPEG, WebP or GIF, shrink to about 256 px on the long side before storing, so local storage does not fill up.

## Translations

Element, category and template names are already bilingual in the core. Put all other text in the host's translation files for both Portuguese and English. Follow the host's active language, with Portuguese as the default. Changing language updates the interface, not labels the user typed. Format numbers with `formatPeople` and `formatMoney`. Match the Portuguese variant the host already uses.

## Final checklist

**Mind map unchanged**
- [ ] Baseline tests and build give the same or better result
- [ ] An existing mind map opens, edits, saves and reloads
- [ ] Delete, undo, zoom and paste work in each tab and never affect the other
- [ ] Mind-map storage has the same content before and after using the funnel tab
- [ ] `git diff --stat` shows only registration edits outside the feature folder, and each one is explained

**Funnel works (in a real browser)**
- [ ] Core tests pass inside the project
- [ ] Every palette element can be added and is recognisable, with platform icons present
- [ ] All 4 templates open in Portuguese and English and fit the screen
- [ ] Editing a percentage updates people, revenue and profit immediately
- [ ] Create, connect, reload: everything is still there
- [ ] Undo restores a deleted node together with its arrows
- [ ] Exported PNG matches the canvas; exported JSON imports back
- [ ] A damaged JSON file shows a message and leaves the open funnel intact
- [ ] Usable on a 380 px screen and by keyboard; light and dark themes readable
- [ ] No console errors

Report any box you could not tick.
