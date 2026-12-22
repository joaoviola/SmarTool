-- PostgreSQL. New tables only: nothing that exists is touched. Adapt names and types to the host's migrations.
create table quiz_funnels (
  id text primary key, user_id text not null, name text not null, slug text unique,
  draft jsonb not null, published jsonb, revision integer not null default 1,
  published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on quiz_funnels (user_id, updated_at desc);

create table quiz_events (
  funnel_id text not null references quiz_funnels(id) on delete cascade,
  id text not null, sid text not null, vid text not null, type text not null,
  step_id text, block_id text, data jsonb not null default '{}', at timestamptz not null,
  primary key (funnel_id, id)            -- a batch sent twice is stored once
);
create index on quiz_events (funnel_id, at);
create index on quiz_events (funnel_id, sid);

-- insert ... on conflict do nothing returning id   gives addEvents() the ids that were new
