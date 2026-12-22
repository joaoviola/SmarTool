ALTER TABLE public.mind_maps ADD COLUMN share_token text;

ALTER TABLE public.mind_maps
  ADD CONSTRAINT mind_maps_share_token_key UNIQUE (share_token);

ALTER TABLE public.mind_maps
  ADD CONSTRAINT mind_maps_share_token_length CHECK (share_token IS NULL OR char_length(share_token) = 43);

CREATE OR REPLACE FUNCTION public.get_shared_mind_map(p_token text)
RETURNS TABLE (title text, content jsonb, updated_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.title, m.content, m.updated_at
  FROM public.mind_maps m
  WHERE p_token IS NOT NULL
    AND char_length(p_token) = 43
    AND m.share_token = p_token
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_shared_mind_map(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_mind_map(text) TO anon, authenticated, service_role;