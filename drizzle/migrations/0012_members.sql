-- Who may use this installation, and how much of it.
--
-- The role lives in its own table rather than on auth.users, so a member can never grant
-- themselves admin by editing their own profile: the policies below only ever read it.
create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null default '',
  role text not null default 'member' check (role in ('admin', 'member')),
  -- 0 means no ceiling. Counted against what they own, not what exists.
  max_funnels integer not null default 0,
  max_pages integer not null default 0,
  max_vsls integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.members enable row level security;

-- Reading your own row is how the app knows what to show you.
create policy members_read_self on public.members
  for select to authenticated using (user_id = auth.uid());

-- An admin sees and changes everyone. The subquery reads the table, never writes it, so it
-- cannot be used to climb.
create policy members_read_all on public.members
  for select to authenticated using (
    exists (select 1 from public.members me where me.user_id = auth.uid() and me.role = 'admin')
  );

create policy members_admin_write on public.members
  for all to authenticated using (
    exists (select 1 from public.members me where me.user_id = auth.uid() and me.role = 'admin')
  ) with check (
    exists (select 1 from public.members me where me.user_id = auth.uid() and me.role = 'admin')
  );

-- The first person to sign in owns the place; everyone after them is a member.
create or replace function public.add_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.members (user_id, email, role)
  values (
    new.id,
    coalesce(new.email, ''),
    case when exists (select 1 from public.members) then 'member' else 'admin' end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_member on auth.users;
create trigger on_auth_user_created_member
  after insert on auth.users
  for each row execute function public.add_member();

-- Everyone who is already here when this runs.
insert into public.members (user_id, email, role)
select u.id, coalesce(u.email, ''),
       case when u.created_at = (select min(created_at) from auth.users) then 'admin' else 'member' end
from auth.users u
on conflict (user_id) do nothing;
