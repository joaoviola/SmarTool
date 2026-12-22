-- Per-account settings: the white-label brand shown in the sidebar and on exported work.
-- One row per owner, created on first save. Nothing here is shared between accounts.
CREATE TABLE public.workspace_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  -- Empty means "use SmartMind's own name and mark".
  brand_name text NOT NULL DEFAULT '' CHECK (char_length(brand_name) <= 40),
  -- A link to the owner's logo. Checked in the app before it is stored.
  logo_url text NOT NULL DEFAULT '' CHECK (char_length(logo_url) <= 2048),
  -- Hex colour used for buttons and highlights, e.g. #B91C1C. Empty keeps the default.
  accent text NOT NULL DEFAULT '' CHECK (accent = '' OR accent ~ '^#[0-9a-fA-F]{6}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_settings TO authenticated;
GRANT ALL ON public.workspace_settings TO service_role;

ALTER TABLE public.workspace_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can read their settings" ON public.workspace_settings
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners can create their settings" ON public.workspace_settings
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can update their settings" ON public.workspace_settings
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can delete their settings" ON public.workspace_settings
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TRIGGER workspace_settings_set_updated_at
  BEFORE UPDATE ON public.workspace_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
