-- A policy on public.members that asks public.members whether the caller is an admin sends
-- Postgres round in a circle: the subquery is itself subject to the policy being evaluated.
-- The answer has to come from outside RLS, which is what security definer is for.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where user_id = auth.uid() and role = 'admin' and active
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists members_read_all on public.members;
drop policy if exists members_admin_write on public.members;

create policy members_read_all on public.members
  for select to authenticated using (public.is_admin());

create policy members_admin_write on public.members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
