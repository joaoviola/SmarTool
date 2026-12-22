-- Funis de quiz. Tabelas novas apenas: nada do que existe é tocado.
--
-- Adaptado de src/features/quiz/core/server/schema.sql para as convenções desta base:
-- uuid em vez de text, user_id ligado a auth.users, e RLS em cada tabela.
create table if not exists public.quiz_funnels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  slug text,
  draft jsonb not null default '{}'::jsonb,
  published jsonb,
  revision integer not null default 1,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quiz_funnels_owner on public.quiz_funnels (user_id, updated_at desc);

-- Um endereço, um quiz. Parcial, para os rascunhos sem endereço não colidirem no nulo.
create unique index if not exists quiz_funnels_slug_key
  on public.quiz_funnels (lower(slug)) where slug is not null and slug <> '';

create table if not exists public.quiz_events (
  funnel_id uuid not null references public.quiz_funnels (id) on delete cascade,
  id text not null,
  sid text not null,
  vid text not null,
  type text not null,
  step_id text,
  block_id text,
  data jsonb not null default '{}'::jsonb,
  at timestamptz not null,
  -- Um lote enviado duas vezes fica guardado uma só.
  primary key (funnel_id, id)
);

create index if not exists quiz_events_when on public.quiz_events (funnel_id, at);
create index if not exists quiz_events_session on public.quiz_events (funnel_id, sid);

alter table public.quiz_funnels enable row level security;
alter table public.quiz_events enable row level security;

create policy quiz_funnels_own on public.quiz_funnels
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Os eventos pertencem a quem é dono do funil. A escrita pública entra pelo servidor,
-- com a service role, nunca pelo navegador do visitante.
create policy quiz_events_own on public.quiz_events
  for select to authenticated using (
    exists (
      select 1 from public.quiz_funnels f
      where f.id = quiz_events.funnel_id and f.user_id = auth.uid()
    )
  );

create or replace function public.touch_quiz_funnel()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists quiz_funnels_touch on public.quiz_funnels;
create trigger quiz_funnels_touch before update on public.quiz_funnels
  for each row execute function public.touch_quiz_funnel();
