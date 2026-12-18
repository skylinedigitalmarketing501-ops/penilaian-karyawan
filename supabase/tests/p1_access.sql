-- Run against an initialized test database as its owner. All fixtures roll back.
begin;

insert into auth.users (id) values
  ('10000000-0000-4000-8000-000000000001'), ('10000000-0000-4000-8000-000000000002'),
  ('10000000-0000-4000-8000-000000000003'), ('10000000-0000-4000-8000-000000000004');
insert into public.mer_companies (id, name) values
  ('20000000-0000-4000-8000-000000000001', 'P1 Test A'), ('20000000-0000-4000-8000-000000000002', 'P1 Test B');
insert into public.mer_memberships values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'supervisor'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'hr'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'employee'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'hr');
insert into public.mer_departments (id, company_id, name) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'QA'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'QA');
insert into public.mer_employees (id, company_id, department_id, user_id, employee_no, full_name, job_title) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'E1', 'Fixture A', 'QA'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', null, 'E2', 'Fixture A2', 'QA'),
  ('40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', null, 'E1', 'Fixture B', 'QA');
insert into public.mer_reviewer_assignments (company_id, employee_id, reviewer_id) values
  ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
insert into public.mer_periods (id, company_id, month_start, is_open) values
  ('50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '2001-01-01', true),
  ('50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '2001-02-01', false);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
do $$
begin
  if (select array_agg(employee_no) from public.mer_employees) is distinct from array['E1'] then
    raise exception 'Supervisor must only see assigned employees';
  end if;
  if (select jsonb_array_length(indicators) from public.mer_rubrics where version = 'v1') is distinct from 40 then
    raise exception 'Missing baseline rubric';
  end if;
  insert into public.mer_drafts (company_id, employee_id, period_id, answers) values
    ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '{"A01":{"score":3}}');
  update public.mer_drafts set evaluation = 'Updated' where revision = 1;
  if (select revision from public.mer_drafts) is distinct from 2 then
    raise exception 'Draft revision did not advance';
  end if;
  update public.mer_drafts set evaluation = 'Stale write' where revision = 1;
  if found then raise exception 'Stale revision accepted'; end if;
  begin
    update public.mer_drafts set answers = '{"A01":{"score":6}}';
    raise exception 'Invalid score accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.mer_drafts (company_id, employee_id, period_id) values
      ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002');
    raise exception 'Closed period accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.mer_memberships set role = 'admin';
    raise exception 'Membership mutation accepted';
  exception when insufficient_privilege then null;
  end;
end
$$;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
do $$
begin
  if exists (select 1 from public.mer_drafts) then raise exception 'Cross-company draft visible'; end if;
  if (select array_agg(full_name) from public.mer_employees) is distinct from array['Fixture B'] then
    raise exception 'Cross-company employee visible';
  end if;
end
$$;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
do $$
begin
  if exists (select 1 from public.mer_drafts) then raise exception 'Employee can read unpublished draft'; end if;
end
$$;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
do $$
begin
  if (select revision from public.mer_drafts) is distinct from 2 then raise exception 'HR cannot read company draft'; end if;
  update public.mer_drafts set evaluation = 'HR edit';
  if found then raise exception 'HR modified reviewer draft'; end if;
end
$$;

set local role anon;
do $$
begin
  begin
    perform 1 from public.mer_employees;
    raise exception 'Anonymous role can read employees';
  exception when insufficient_privilege then null;
  end;
end
$$;

rollback;
