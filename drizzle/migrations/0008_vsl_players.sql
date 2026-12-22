-- VSL players: a YouTube video wrapped in the owner's own player, with YouTube's chrome gone.
-- The row is readable by anyone, because the published player is embedded on public pages;
-- only the owner can create, change or delete it.
CREATE TABLE public.vsl_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  -- Just the YouTube id, never a full URL: it is what goes into the embed.
  video_id text NOT NULL DEFAULT '' CHECK (char_length(video_id) <= 32),
  -- { volumeNotice, noticeText, fakeLoading, loadingSeconds, progress, progressColour,
  --   ctaSeconds, ctaText, ctaUrl, background, autoplay }
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX vsl_players_user_updated_idx ON public.vsl_players (user_id, updated_at DESC, id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vsl_players TO authenticated;
GRANT SELECT ON public.vsl_players TO anon;
GRANT ALL ON public.vsl_players TO service_role;

ALTER TABLE public.vsl_players ENABLE ROW LEVEL SECURITY;

-- The player is embedded on pages the visitor has not signed in to, so reading is open.
CREATE POLICY "Anyone can read a player" ON public.vsl_players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owners can create their players" ON public.vsl_players
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can update their players" ON public.vsl_players
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can delete their players" ON public.vsl_players
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TRIGGER vsl_players_set_updated_at
  BEFORE UPDATE ON public.vsl_players
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
