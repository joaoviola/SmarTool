-- Pixels on the VSL page, in the same shape the Page Builder already stores them.
ALTER TABLE public.vsl_players
  ADD COLUMN tracking jsonb NOT NULL DEFAULT '{}'::jsonb;
