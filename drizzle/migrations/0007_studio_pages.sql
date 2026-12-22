-- Pages brought in by the Page Studio. One row per page, owned by one account.
-- `html` is the page itself; `assets` holds the pictures and fonts that came with it, as
-- base64, so a page is read and written in a single request. `source` records how the page
-- arrived — which matters, because an exact copy is only allowed when the site said so.
CREATE TABLE public.studio_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 160),
  html text NOT NULL DEFAULT '',
  -- [{ path, type, size, body }] — body is base64. Capped in the app, not here.
  assets jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- { mode: 'verified' | 'files' | 'recreated', url, permission, outline, design, brief }
  source jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- What the import could not bring across, and the fidelity score when there is one.
  report jsonb NOT NULL DEFAULT '{}'::jsonb,
  tracking jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Bumped on every save, so two open tabs cannot overwrite each other without noticing.
  revision integer NOT NULL DEFAULT 1,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX studio_pages_user_updated_idx
  ON public.studio_pages (user_id, updated_at DESC, id)
  WHERE deleted_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_pages TO authenticated;
GRANT ALL ON public.studio_pages TO service_role;

ALTER TABLE public.studio_pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can read their pages" ON public.studio_pages
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners can create their pages" ON public.studio_pages
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can update their pages" ON public.studio_pages
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can delete their pages" ON public.studio_pages
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TRIGGER studio_pages_set_updated_at
  BEFORE UPDATE ON public.studio_pages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
