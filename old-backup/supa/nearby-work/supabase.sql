create table profiles (id uuid primary key references auth.users on delete cascade, role text not null check (role in ('seeker','giver')), name text not null, area text, lat float8, lng float8, type text, skills text[] not null default '{}', exp text);
create table contacts (id uuid primary key references profiles on delete cascade, phone text not null);
create table jobs (id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade, title text not null, skill text not null, term text not null, pay text not null, description text, area text, lat float8, lng float8, filled boolean not null default false, created_at timestamptz not null default now());
create table applications (id uuid primary key default gen_random_uuid(), job uuid not null references jobs on delete cascade, worker uuid not null default auth.uid() references profiles on delete cascade, status text not null default 'applied' check (status in ('applied','hired','rejected','done')), unique (job, worker));
create table reviews (id uuid primary key default gen_random_uuid(), application uuid not null unique references applications on delete cascade, worker uuid not null references profiles on delete cascade, stars int not null check (stars between 1 and 5), body text, strike boolean not null default false, created_at timestamptz not null default now());

create function new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := new.raw_user_meta_data;
begin
  insert into public.profiles values (new.id, m->>'role', m->>'name', m->>'area', (m->>'lat')::float8, (m->>'lng')::float8, m->>'type', array(select jsonb_array_elements_text(coalesce(m->'skills','[]'))), m->>'exp');
  insert into public.contacts values (new.id, m->>'phone');
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

-- two strikes within a year = suspended for a year after the second
create function suspended(w uuid) returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.reviews a join public.reviews b on a.worker = b.worker and a.id <> b.id
    where a.worker = w and a.strike and b.strike and b.created_at >= a.created_at
    and b.created_at - a.created_at < interval '365 days' and b.created_at + interval '365 days' > now()) $$;

create function decide(app uuid, hire boolean) returns void language plpgsql security definer set search_path = '' as $$
declare a public.applications; j public.jobs;
begin
  select * into a from public.applications where id = app;
  select * into j from public.jobs where id = a.job for update;
  select * into a from public.applications where id = app for update;
  if j.owner is distinct from auth.uid() or a.status <> 'applied' then raise exception 'Not allowed'; end if;
  if hire then
    if j.filled or public.suspended(a.worker) then raise exception 'Job filled or worker suspended'; end if;
    update public.jobs set filled = true where id = j.id;
  end if;
  update public.applications set status = case when hire then 'hired' else 'rejected' end where id = app;
end $$;

create function finish_job(app uuid, stars int, body text, illegal boolean) returns void language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  select * into a from public.applications where id = app for update;
  if a.status is distinct from 'hired' or not exists (select 1 from public.jobs where id = a.job and owner = auth.uid()) then raise exception 'Not allowed'; end if;
  insert into public.reviews (application, worker, stars, body, strike) values (app, a.worker, stars, body, stars <= 2 or illegal);
  update public.applications set status = 'done' where id = app;
end $$;

alter table profiles enable row level security;
alter table contacts enable row level security;
alter table jobs enable row level security;
alter table applications enable row level security;
alter table reviews enable row level security;

create policy p_read on profiles for select to authenticated using (id = auth.uid() or role = 'giver' or exists (select 1 from applications a join jobs j on j.id = a.job where a.worker = profiles.id and j.owner = auth.uid()));
create policy p_edit on profiles for update to authenticated using (id = auth.uid());
create policy c_read on contacts for select to authenticated using (id = auth.uid() or exists (select 1 from applications a join jobs j on j.id = a.job where a.status in ('hired','done') and ((a.worker = contacts.id and j.owner = auth.uid()) or (j.owner = contacts.id and a.worker = auth.uid()))));
create policy c_edit on contacts for update to authenticated using (id = auth.uid());
create policy j_read on jobs for select to authenticated using (true);
create policy j_add on jobs for insert to authenticated with check (owner = auth.uid() and exists (select 1 from profiles where id = auth.uid() and role = 'giver'));
create policy a_read on applications for select to authenticated using (worker = auth.uid() or exists (select 1 from jobs where jobs.id = job and owner = auth.uid()));
create policy a_add on applications for insert to authenticated with check (worker = auth.uid() and not suspended(auth.uid()) and exists (select 1 from profiles where id = auth.uid() and role = 'seeker') and exists (select 1 from jobs where jobs.id = job and not filled));
create policy r_read on reviews for select to authenticated using (worker = auth.uid() or exists (select 1 from applications a join jobs j on j.id = a.job where a.worker = reviews.worker and j.owner = auth.uid()));

revoke all on profiles, contacts, jobs, applications, reviews from anon, authenticated;
grant select on profiles, contacts, jobs, applications, reviews to authenticated;
grant insert (title, skill, term, pay, description, area, lat, lng) on jobs to authenticated;
grant insert (job) on applications to authenticated;
grant update (name, area, lat, lng, type, skills, exp) on profiles to authenticated;
grant update (phone) on contacts to authenticated;
revoke execute on function suspended, decide, finish_job, new_user from public, anon;
grant execute on function suspended, decide, finish_job to authenticated;
alter publication supabase_realtime add table jobs, applications;
