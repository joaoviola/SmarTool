-- Sales funnels live in their own table. The mind map's table is not touched, so a fault
-- here can never reach a map. Ownership and row-level security mirror public.mind_maps.
CREATE TABLE public.funnels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  is_favorite boolean NOT NULL DEFAULT false,
  content jsonb NOT NULL DEFAULT '{"schemaVersion":1,"nodes":[],"edges":[],"stages":[],"notes":[]}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX funnels_user_updated_idx ON public.funnels (user_id, updated_at DESC, id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.funnels TO authenticated;
GRANT ALL ON public.funnels TO service_role;

ALTER TABLE public.funnels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can read their funnels" ON public.funnels
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners can create their funnels" ON public.funnels
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can update their funnels" ON public.funnels
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can delete their funnels" ON public.funnels
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- public.set_updated_at already exists from 0000_create_mind_maps.sql.
CREATE TRIGGER funnels_set_updated_at
  BEFORE UPDATE ON public.funnels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
