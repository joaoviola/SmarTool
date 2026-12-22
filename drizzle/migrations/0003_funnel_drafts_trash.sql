-- Drafts and a recycle bin for funnels, as columns rather than a second table, so the
-- row-level security already on public.funnels keeps applying unchanged.
ALTER TABLE public.funnels
  ADD COLUMN status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published'));

ALTER TABLE public.funnels
  ADD COLUMN deleted_at timestamptz;

-- Funnels that already existed were made to be used, so they are published, not drafts.
UPDATE public.funnels SET status = 'published' WHERE deleted_at IS NULL;

-- The list screen always filters the bin out, so the common query gets its own partial index.
DROP INDEX IF EXISTS funnels_user_updated_idx;
CREATE INDEX funnels_live_idx
  ON public.funnels (user_id, status, updated_at DESC, id)
  WHERE deleted_at IS NULL;

CREATE INDEX funnels_trash_idx
  ON public.funnels (user_id, deleted_at DESC)
  WHERE deleted_at IS NOT NULL;
