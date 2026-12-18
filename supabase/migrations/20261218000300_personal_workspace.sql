begin;

create table public.mer_workspace_access (
  email text primary key check (email = lower(btrim(email)))
);
alter table public.mer_workspace_access enable row level security;
revoke all on public.mer_workspace_access from public, anon, authenticated;

create function mer_private.workspace_allowed()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.mer_workspace_access
    where email = lower((select auth.jwt())->>'email')
  );
$$;

revoke all on function mer_private.workspace_allowed() from public, anon, authenticated;
grant execute on function mer_private.workspace_allowed() to authenticated;

create function public.mer_has_workspace_access()
returns boolean language sql stable set search_path = ''
as $$ select mer_private.workspace_allowed() $$;
revoke all on function public.mer_has_workspace_access() from public, anon, authenticated;
grant execute on function public.mer_has_workspace_access() to authenticated;

create table public.mer_personal_workspaces (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  revision integer not null default 1,
  workspace jsonb not null check (jsonb_typeof(workspace) = 'object' and octet_length(workspace::text) <= 12582912)
);
alter table public.mer_personal_workspaces enable row level security;
revoke all on public.mer_personal_workspaces from public, anon, authenticated;
grant select, insert (workspace), update (workspace) on public.mer_personal_workspaces to authenticated;

create policy mer_personal_read on public.mer_personal_workspaces
for select to authenticated using (owner_id = (select auth.uid()) and (select mer_private.workspace_allowed()));
create policy mer_personal_insert on public.mer_personal_workspaces
for insert to authenticated with check (owner_id = (select auth.uid()) and (select mer_private.workspace_allowed()));
create policy mer_personal_update on public.mer_personal_workspaces
for update to authenticated using (owner_id = (select auth.uid()) and (select mer_private.workspace_allowed()))
with check (owner_id = (select auth.uid()) and (select mer_private.workspace_allowed()));

create function mer_private.bump_workspace_revision()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function mer_private.bump_workspace_revision() from public, anon, authenticated;
create trigger mer_workspace_revision before update on public.mer_personal_workspaces
for each row execute function mer_private.bump_workspace_revision();

commit;
