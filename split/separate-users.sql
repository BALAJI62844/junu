-- Run ONCE. If any line fails, nothing changes.
begin;
create table seekers (id uuid primary key references auth.users on delete cascade, name text not null, area text, lat float8, lng float8, skills text[] not null default '{}', exp text);
create table employers (id uuid primary key references auth.users on delete cascade, name text not null, type text, area text, lat float8, lng float8);
insert into seekers select id, name, area, lat, lng, skills, exp from profiles where role = 'seeker';
insert into employers select id, name, type, area, lat, lng from profiles where role = 'giver';

alter table contacts drop constraint contacts_id_fkey, add constraint contacts_id_fkey foreign key (id) references auth.users on delete cascade;
alter table jobs drop constraint jobs_owner_fkey, add constraint jobs_owner_fkey foreign key (owner) references employers on delete cascade;
alter table applications drop constraint applications_worker_fkey, add constraint applications_worker_fkey foreign key (worker) references seekers on delete cascade;
alter table reviews drop constraint reviews_worker_fkey, add constraint reviews_worker_fkey foreign key (worker) references seekers on delete cascade;

create or replace function new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := new.raw_user_meta_data;
begin
  if m->>'role' = 'seeker' then
    insert into public.seekers values (new.id, m->>'name', m->>'area', (m->>'lat')::float8, (m->>'lng')::float8, array(select jsonb_array_elements_text(coalesce(m->'skills','[]'))), m->>'exp');
  elsif m->>'role' = 'giver' then
    insert into public.employers values (new.id, m->>'name', m->>'type', m->>'area', (m->>'lat')::float8, (m->>'lng')::float8);
  else raise exception 'Unknown account type';
  end if;
  insert into public.contacts (id, phone, address) values (new.id, m->>'phone', m->>'address');
  return new;
end $$;

-- helper functions stop the security rules from looping into each other
create function is_my_applicant(w uuid) returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.applications a join public.jobs j on j.id = a.job where a.worker = w and j.owner = auth.uid()) $$;
create function can_apply(job_id uuid) returns boolean language sql security definer set search_path = '' as $$
  select not public.suspended(auth.uid()) and exists (select 1 from public.seekers where id = auth.uid())
    and exists (select 1 from public.jobs where id = job_id and not filled) $$;
revoke execute on function is_my_applicant, can_apply from public, anon;
grant execute on function is_my_applicant, can_apply to authenticated;

alter table seekers enable row level security;
alter table employers enable row level security;
create policy s_read on seekers for select to authenticated using (id = auth.uid() or is_my_applicant(id));
create policy s_edit on seekers for update to authenticated using (id = auth.uid());
create policy e_read on employers for select to authenticated using (true);
create policy e_edit on employers for update to authenticated using (id = auth.uid());
drop policy j_add on jobs;
create policy j_add on jobs for insert to authenticated with check (owner = auth.uid() and exists (select 1 from employers where id = auth.uid()));
drop policy a_add on applications;
create policy a_add on applications for insert to authenticated with check (worker = auth.uid() and can_apply(job));

revoke all on seekers, employers from anon, authenticated;
grant select on seekers, employers to authenticated;
grant update (name, area, lat, lng, skills, exp) on seekers to authenticated;
grant update (name, type, area, lat, lng) on employers to authenticated;

alter table profiles rename to profiles_backup;
revoke all on profiles_backup from anon, authenticated;
notify pgrst, 'reload schema';
commit;
