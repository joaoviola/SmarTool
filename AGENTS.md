<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Architecture

- Keep all interface copy in the typed PT/EN dictionaries under `src/lib/i18n/` and read it through `useI18n`; this prevents mixed-language screens and keeps user-created content out of the translation system.
- Mind maps live in `public.mind_maps`, one row per map with the topic tree in the `content` JSON column (topics point to their parent; positions are never stored); every read and write goes through the server functions in `src/lib/mind-maps.functions.ts`, validated by the schemas in `src/lib/mind-maps.ts`, so the size and consistency rules cannot be bypassed from the browser.
- Signed-in pages live under `src/routes/_authenticated/` and sign-in at `/auth`; `/` only redirects to the dashboard because the app has no public landing page.
- `buildScene` in `src/lib/mind-map-layout.ts` is the single source of topic sizes, positions and colors; the editor canvas, the list miniature and the PNG/PDF export all draw from it, so a map looks the same everywhere.
- The map canvas (`src/components/mind-map/mind-map-canvas.tsx`, `@xyflow/react` v12 for pan and zoom only) is controlled: it receives `content` and reports changes upward, and without `onChange` it is read-only; saving and undo history belong to `map-editor.tsx`.
- Public links read a map only through the `get_shared_mind_map(token)` database function called by the public `getSharedMindMap` server function; `mind_maps` has no policy for signed-out visitors, so a link can never expose other maps or columns.
- Exports are drawn on a browser canvas (`src/lib/mind-map-export.ts`), not captured from the page, because page capture breaks on the theme's oklch colors and web fonts.
