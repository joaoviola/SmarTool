-- A readable address instead of a uuid, and what the link looks like when it is shared.
alter table public.vsl_players
  add column if not exists slug text,
  add column if not exists seo_title text not null default '',
  add column if not exists seo_description text not null default '',
  add column if not exists seo_image text not null default '';

-- One name, one page. Partial, so the rows without a chosen name do not collide with
-- each other on null.
create unique index if not exists vsl_players_slug_key
  on public.vsl_players (lower(slug))
  where slug is not null and slug <> '';
