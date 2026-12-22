-- Publishing is a switch, not a deletion. An owner pausing a campaign wants the link dead
-- for a while, not the player gone with its settings and its pixels.
alter table public.vsl_players
  add column if not exists active boolean not null default true;
