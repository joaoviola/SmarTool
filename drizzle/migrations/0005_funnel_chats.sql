-- Conversations with the funnel assistant. One row per thread; the turns live in `messages`
-- so a thread is read and written in a single request. Ownership and row-level security
-- mirror public.funnels, and a thread never reaches across to another account.
CREATE TABLE public.funnel_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  -- [{ role, text, at, funnelId?, funnelTitle?, strategy?, raw? }]
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- The funnel this conversation last produced. Kept even if the funnel is later deleted.
  funnel_id uuid REFERENCES public.funnels (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX funnel_chats_user_updated_idx ON public.funnel_chats (user_id, updated_at DESC, id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.funnel_chats TO authenticated;
GRANT ALL ON public.funnel_chats TO service_role;

ALTER TABLE public.funnel_chats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can read their funnel chats" ON public.funnel_chats
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners can create their funnel chats" ON public.funnel_chats
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can update their funnel chats" ON public.funnel_chats
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners can delete their funnel chats" ON public.funnel_chats
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TRIGGER funnel_chats_set_updated_at
  BEFORE UPDATE ON public.funnel_chats
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
