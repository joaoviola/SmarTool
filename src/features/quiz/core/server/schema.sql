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

-- How the owner is following up each contact. The contact itself comes from quiz_events.
create table quiz_contacts (
  funnel_id text not null references quiz_funnels(id) on delete cascade,
  key text not null, status text not null default 'new', note text not null default '', updated_at timestamptz not null default now(),
  primary key (funnel_id, key)
);

-- Conversions API tokens, sealed with server/conversions.js. The interface only ever receives last4.
create table quiz_secrets (
  funnel_id text not null references quiz_funnels(id) on delete cascade,
  channel text not null, pixel_id text not null, sealed text not null, last4 text not null,
  primary key (funnel_id, channel, pixel_id)
);

-- The seller's follow-up of each order. The order itself is the 'order' event, stored with its prices.
create table quiz_orders (
  funnel_id text not null references quiz_funnels(id) on delete cascade,
  number text not null, status text not null default 'new', note text not null default '', invoice text not null default '', updated_at timestamptz not null default now(),
  primary key (funnel_id, number)
);
create index on quiz_events (funnel_id, (data->'order'->>'coupon')) where type = 'order';   -- couponUses()
