## Architecture

- Keep all interface copy in the typed PT/EN dictionaries under `src/lib/i18n/` and read it through `useI18n`; this prevents mixed-language screens and keeps user-created content out of the translation system.
- Mind maps live in `public.mind_maps`, one row per map with the topic tree in the `content` JSON column (topics point to their parent; positions are never stored); every read and write goes through the server functions in `src/lib/mind-maps.functions.ts`, validated by the schemas in `src/lib/mind-maps.ts`, so the size and consistency rules cannot be bypassed from the browser.
- Signed-in pages live under `src/routes/_authenticated/` and sign-in at `/auth`; `/` only redirects to the dashboard because the app has no public landing page.
- `buildScene` in `src/lib/mind-map-layout.ts` is the single source of topic sizes, positions and colors; the editor canvas, the list miniature and the PNG/PDF export all draw from it, so a map looks the same everywhere.
- The map canvas (`src/components/mind-map/mind-map-canvas.tsx`, `@xyflow/react` v12 for pan and zoom only) is controlled: it receives `content` and reports changes upward, and without `onChange` it is read-only; saving and undo history belong to `map-editor.tsx`.
- Public links read a map only through the `get_shared_mind_map(token)` database function called by the public `getSharedMindMap` server function; `mind_maps` has no policy for signed-out visitors, so a link can never expose other maps or columns.
- Exports are drawn on a browser canvas (`src/lib/mind-map-export.ts`), not captured from the page, because page capture breaks on the theme's oklch colors and web fonts.
