# Fitting into the host app

## Discovery list

- Framework, language, bundler, package manager (from the lockfile). How tabs or routes are registered.
- Is there a backend? Which runtime, where is it hosted, how long may a request run, how much memory?
- Accounts: how is the logged-in user identified on the server? Plans or limits?
- Storage: database, files or object storage, or only the browser?
- Translations, theme, dialogs, toasts, buttons to reuse.
- Global keyboard or paste listeners that could react while the user types in the editor.

## Where Chromium runs

| Host | Approach |
|---|---|
| Node server or container | Run Playwright in a worker process with a queue |
| Serverless only (Vercel functions, for instance) | A small separate container for imports. Chromium rarely fits the size and time limits |
| Desktop app or local tool | Run it locally |
| Browser only, no backend | Offer blocks and editing without import, and explain that importing needs a small server. Let the owner decide |

Start one browser and reuse it. `importPage` opens a separate context each time. Allow 1 or 2 imports at once, 90 seconds at most, and a limit per user per hour. Run the worker as a normal user, without secrets in its environment, on a network that cannot reach internal services. `safe-url.js` checks every host, but DNS can change between the check and the connection, so the network limit is the real barrier.

## API routes

Every route checks login **and** that the page belongs to that user. Return 404 for pages of others.

| Route | Does |
|---|---|
| `GET /studio/permission?url=` | Optional helper for "Autorizar o meu site": says whether the site already allows copies |
| `POST /studio/import` | `{ url, brief, brand }` or an uploaded file. Calls `importLink` or `importFiles`. Returns a job id |
| `GET /studio/jobs/:id` | Progress, then page id and report |
| `GET/PUT/DELETE /studio/pages/:id` | Load, save, delete |
| `GET /studio/pages/:id/files/assets/:name` | Serves a file; this folder is the editor's `baseHref` |
| `POST /studio/pages/:id/assets` | Upload an image, font or video |
| `GET /studio/pages/:id/zip` | Preflight, then download |

If private codes are used, build `code` from the server secret and the session, never from the request. Never pass `allowHosts` outside tests.

Uploads: check the real file type, not just the extension. Limits of about 10 MB per image and 50 MB per ZIP, 200 MB unpacked, 2,000 files; reject `..` and absolute paths. Name files by content hash as `assets/<hash>.<ext>`. Serve SVG with `Content-Security-Policy: sandbox; default-src 'none'; style-src 'unsafe-inline'` and all files with `nosniff`. Never serve stored page HTML from the app's own domain: it is edited through `srcdoc`, and previewed as described in `editor-ui.md`.

## Page record

```json
{ "schemaVersion": 1, "id": "", "userId": "", "name": "", "html": "", "assets": [{ "path": "assets/ab12.png", "type": "image/png", "size": 1234 }],
  "source": { "mode": "verified", "url": "", "permission": {}, "outline": [], "design": {}, "brief": {} }, "report": {}, "tracking": {}, "createdAt": "", "updatedAt": "", "revision": 1 }
```

- New table or key only. Do not change mind-map or funnel data.
- Keep `source`: it shows when and how permission was given.
- Save with `revision`, so two open tabs do not overwrite each other silently.
- Keep the last 20 versions, and one named "Original" from right after the import.
- Autosave 1.5 s after the last change and on leaving. Show the true status.
- Duplicate, rename and delete with confirmation. Deleting also removes files not used by other pages.

## Isolation

New code in one folder; existing files get registration edits only. No renaming, reformatting or upgrades elsewhere. Lazy-load the tab. Scope CSS. Destroy the editor when the tab closes. Optional, only if the funnel tab exists: a link from a funnel page element to a studio page.

## Error texts

| Code | Portuguese |
|---|---|
| `permission-not-found` | Este site não autoriza cópias exatas. Usa "Recriar". |
| `login-or-payment-page` | Páginas de login ou pagamento não podem ser importadas. |
| `blocked-address`, `invalid-url` | Este endereço não é válido. |
| `host-not-found` | Não encontrámos esse site. |
| `page-did-not-open`, `http-403`, `http-429` | O site não abriu ou recusou o acesso. Experimenta "Tenho os ficheiros". |
| `declaration-required` | Confirma que tens direito a usar estes ficheiros. |
| `no-html-file` | Não encontrámos nenhum ficheiro HTML. |

Translate all of them to English too.

## Final checklist

**Nothing broke**
- [ ] Baseline tests and build are the same or better; mind map and funnel open, edit and save
- [ ] Changes outside the feature folder are registration only, and each is explained

**Security**
- [ ] A recreated page holds no text, image or address from the original, also when calling the API directly
- [ ] User B cannot read, save, download or list files of user A
- [ ] Addresses such as `http://127.0.0.1` and `http://169.254.169.254` are refused
- [ ] A page containing `<script>` and `onerror` runs nothing in the editor

**It works, in a real browser**
- [ ] Core tests pass inside the project
- [ ] Clone two real pages from a site that publishes `allow-all`: score 9.5 or more, and nothing replaced
- [ ] Every text, image, icon, background, video and link on them can be changed
- [ ] Three Meta pixels, two with Conversions API, all fire once each in Meta's test tool
- [ ] Recreate three different real public pages (light, dark, long sales page): right section order, matching colours, readable, finished texts, good at 390 px
- [ ] With the AI provider switched off, the page still opens with guidance texts side by side on desktop and phone width
- [ ] Every item in the report leads to the element and a way to fix it
- [ ] Change text, button, colour, image, background, video, link, form; save; reload; all still there
- [ ] Undo and redo cover all of it
- [ ] Download, unzip, serve `public/` locally: no missing files, no console errors, no requests to the old site
- [ ] Pixels load only after consent; browser and server events share the same id
- [ ] Readable and usable at 380 px and by keyboard, in both languages
