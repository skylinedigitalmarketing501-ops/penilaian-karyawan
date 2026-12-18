begin;

create schema if not exists mer_private;
revoke all on schema mer_private from public, anon, authenticated;
grant usage on schema mer_private to authenticated;

create type public.mer_role as enum ('admin', 'hr', 'manager', 'supervisor', 'employee', 'director');

create table public.mer_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 160)
);

create table public.mer_memberships (
  company_id uuid references public.mer_companies not null,
  user_id uuid references auth.users on delete cascade not null,
  role public.mer_role not null,
  primary key (company_id, user_id)
);
create index mer_memberships_user_idx on public.mer_memberships (user_id);

create table public.mer_departments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.mer_companies not null,
  name text not null check (length(btrim(name)) between 1 and 160),
  unique (company_id, name),
  unique (company_id, id)
);

create table public.mer_employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.mer_companies not null,
  department_id uuid not null,
  user_id uuid references auth.users on delete set null,
  employee_no text not null check (length(btrim(employee_no)) between 1 and 50),
  full_name text not null check (length(btrim(full_name)) between 1 and 160),
  job_title text not null check (length(btrim(job_title)) between 1 and 160),
  active boolean not null default true,
  foreign key (company_id, department_id) references public.mer_departments (company_id, id),
  unique (company_id, id),
  unique (company_id, employee_no),
  unique (company_id, user_id)
);

create table public.mer_reviewer_assignments (
  company_id uuid not null,
  employee_id uuid not null,
  reviewer_id uuid not null,
  active boolean not null default true,
  foreign key (company_id, employee_id) references public.mer_employees (company_id, id),
  foreign key (company_id, reviewer_id) references public.mer_memberships (company_id, user_id) on delete cascade,
  primary key (company_id, employee_id, reviewer_id)
);

create table public.mer_periods (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.mer_companies not null,
  month_start date not null check (extract(day from month_start) = 1),
  is_open boolean not null default false,
  unique (company_id, month_start),
  unique (company_id, id)
);

create table public.mer_rubrics (
  version text primary key,
  aspects jsonb not null check (jsonb_typeof(aspects) = 'array'),
  indicators jsonb not null check (jsonb_typeof(indicators) = 'array')
);

create table public.mer_drafts (
  company_id uuid not null,
  employee_id uuid not null,
  period_id uuid not null,
  reviewer_id uuid not null default auth.uid(),
  rubric_version text not null default 'v1' references public.mer_rubrics,
  answers jsonb not null default '{}',
  evaluation text not null default '' check (char_length(evaluation) <= 4000),
  revision integer not null default 1 check (revision >= 1),
  foreign key (company_id, period_id) references public.mer_periods (company_id, id),
  foreign key (company_id, employee_id) references public.mer_employees (company_id, id),
  foreign key (reviewer_id) references auth.users,
  primary key (company_id, employee_id, period_id)
);

create function mer_private.has_role(target uuid, roles public.mer_role[] default null)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.mer_memberships
    where company_id = target and user_id = (select auth.uid())
      and (roles is null or role = any(roles))
  )
$$;

create function mer_private.is_assigned(target uuid, employee uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.mer_reviewer_assignments a
    where a.company_id = target and a.employee_id = employee
      and a.reviewer_id = (select auth.uid()) and a.active
  )
$$;

create function mer_private.can_write_draft(target uuid, employee uuid, period uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select mer_private.has_role(target, array['supervisor','manager']::public.mer_role[])
    and mer_private.is_assigned(target, employee)
    and exists (
      select 1 from public.mer_employees e
      where e.company_id = target and e.id = employee and e.active
        and e.user_id is distinct from (select auth.uid())
    )
    and exists (
      select 1 from public.mer_periods p
      where p.company_id = target and p.id = period and p.is_open
    )
$$;

create function mer_private.validate_draft()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if jsonb_typeof(new.answers) <> 'object' or octet_length(new.answers::text) > 160000 then
    raise exception 'Format jawaban tidak valid' using errcode = '23514';
  end if;
  if exists (
    select 1 from jsonb_each(new.answers) as a(code, answer)
    where not exists (
      select 1 from public.mer_rubrics r, lateral jsonb_array_elements(r.indicators) i
      where r.version = new.rubric_version and i->>'code' = a.code
    )
    or jsonb_typeof(answer) <> 'object'
    or coalesce(jsonb_typeof(answer->'score'), '') not in ('number', 'string')
    or not ((answer->'score') in ('1'::jsonb, '2'::jsonb, '3'::jsonb, '4'::jsonb, '5'::jsonb, '"NA"'::jsonb))
    or (answer ? 'note' and (jsonb_typeof(answer->'note') <> 'string' or char_length(answer->>'note') > 1000))
    or case when jsonb_typeof(answer) = 'object' then answer - 'score' - 'note' <> '{}'::jsonb else true end
  ) then
    raise exception 'Indikator, skor, atau catatan tidak valid' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    new.revision := old.revision + 1;
  end if;
  return new;
end
$$;

create trigger mer_validate_draft before insert or update on public.mer_drafts
for each row execute function mer_private.validate_draft();

alter table public.mer_companies enable row level security;
alter table public.mer_memberships enable row level security;
alter table public.mer_departments enable row level security;
alter table public.mer_employees enable row level security;
alter table public.mer_reviewer_assignments enable row level security;
alter table public.mer_periods enable row level security;
alter table public.mer_rubrics enable row level security;
alter table public.mer_drafts enable row level security;

revoke all on all functions in schema mer_private from public, anon, authenticated;
grant execute on function mer_private.has_role(uuid, public.mer_role[]),
  mer_private.is_assigned(uuid, uuid), mer_private.can_write_draft(uuid, uuid, uuid) to authenticated;

revoke all on public.mer_companies, public.mer_memberships, public.mer_departments, public.mer_employees,
  public.mer_reviewer_assignments, public.mer_periods, public.mer_rubrics, public.mer_drafts
  from public, anon, authenticated;
grant select on public.mer_companies, public.mer_memberships, public.mer_departments, public.mer_employees,
  public.mer_reviewer_assignments, public.mer_periods, public.mer_rubrics, public.mer_drafts to authenticated;
grant insert (company_id, employee_id, period_id, answers, evaluation),
  update (answers, evaluation) on public.mer_drafts to authenticated;

create policy mer_company_read on public.mer_companies for select to authenticated
  using (mer_private.has_role(id));
create policy mer_membership_read on public.mer_memberships for select to authenticated
  using (user_id = (select auth.uid()));
create policy mer_department_read on public.mer_departments for select to authenticated
  using (mer_private.has_role(company_id));
create policy mer_employee_read on public.mer_employees for select to authenticated
  using (
    mer_private.has_role(company_id, array['admin','hr']::public.mer_role[])
    or (mer_private.has_role(company_id) and user_id = (select auth.uid()))
    or (mer_private.has_role(company_id, array['manager','supervisor']::public.mer_role[])
        and mer_private.is_assigned(company_id, id))
  );
create policy mer_assignment_read on public.mer_reviewer_assignments for select to authenticated
  using (reviewer_id = (select auth.uid()) or mer_private.has_role(company_id, array['admin','hr']::public.mer_role[]));
create policy mer_period_read on public.mer_periods for select to authenticated using (mer_private.has_role(company_id));
create policy mer_rubric_read on public.mer_rubrics for select to authenticated
  using (exists (select 1 from public.mer_memberships));
create policy mer_draft_read on public.mer_drafts for select to authenticated
  using (
    mer_private.has_role(company_id, array['admin','hr']::public.mer_role[])
    or (reviewer_id = (select auth.uid())
        and mer_private.has_role(company_id, array['supervisor','manager']::public.mer_role[])
        and mer_private.is_assigned(company_id, employee_id))
  );
create policy mer_draft_insert on public.mer_drafts for insert to authenticated
  with check (reviewer_id = (select auth.uid()) and mer_private.can_write_draft(company_id, employee_id, period_id));
create policy mer_draft_update on public.mer_drafts for update to authenticated
  using (reviewer_id = (select auth.uid()) and mer_private.can_write_draft(company_id, employee_id, period_id))
  with check (reviewer_id = (select auth.uid()) and mer_private.can_write_draft(company_id, employee_id, period_id));

commit;
