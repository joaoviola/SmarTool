-- Real tracking. Three rules shape this table:
--   1. No personal data. No IP, no user agent, no raw identifier — only a rotating hash.
--   2. Nothing is accepted unless the owner registered the page's origin for that funnel.
--   3. Events belong to the funnel's owner and to nobody else.

ALTER TABLE public.funnels
  ADD COLUMN track_key text UNIQUE,
  ADD COLUMN allowed_origins text[] NOT NULL DEFAULT '{}';

CREATE TABLE public.funnel_events (
  id bigserial PRIMARY KEY,
  funnel_id uuid NOT NULL REFERENCES public.funnels (id) ON DELETE CASCADE,
  node_id text NOT NULL CHECK (char_length(node_id) BETWEEN 1 AND 64),
  kind text NOT NULL CHECK (kind IN ('view', 'click', 'lead', 'purchase')),
  -- Rotates daily, so the same browser cannot be followed across days.
  visitor text NOT NULL CHECK (char_length(visitor) = 64),
  value numeric(14, 2),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX funnel_events_funnel_idx ON public.funnel_events (funnel_id, node_id, created_at DESC);
CREATE INDEX funnel_events_visitor_idx ON public.funnel_events (funnel_id, visitor, created_at DESC);

ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;

-- Writes arrive through the public endpoint, which uses the service role. The browser never
-- talks to this table directly, so `authenticated` gets read access and nothing else.
GRANT SELECT ON public.funnel_events TO authenticated;
GRANT ALL ON public.funnel_events TO service_role;

CREATE POLICY "Owners can read their funnel events" ON public.funnel_events
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.funnels f
      WHERE f.id = funnel_events.funnel_id AND f.user_id = (select auth.uid())
    )
  );

/** People counted per step: one row per visitor per step, not one per page load. */
CREATE OR REPLACE FUNCTION public.funnel_measured(p_funnel_id uuid, p_since timestamptz)
RETURNS TABLE (node_id text, people bigint, hits bigint, revenue numeric)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT e.node_id,
         count(DISTINCT e.visitor) AS people,
         count(*) AS hits,
         coalesce(sum(e.value), 0) AS revenue
  FROM public.funnel_events e
  WHERE e.funnel_id = p_funnel_id
    AND e.created_at >= p_since
  GROUP BY e.node_id;
$$;

REVOKE EXECUTE ON FUNCTION public.funnel_measured(uuid, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.funnel_measured(uuid, timestamptz) TO authenticated, service_role;
