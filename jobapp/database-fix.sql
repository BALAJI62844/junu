-- Safe to run more than once. Needs supabase.sql to have been run before.
alter table contacts add column if not exists address text;
grant update (address) on contacts to authenticated;
create or replace function new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := new.raw_user_meta_data;
begin
  insert into public.profiles values (new.id, m->>'role', m->>'name', m->>'area', (m->>'lat')::float8, (m->>'lng')::float8, m->>'type', array(select jsonb_array_elements_text(coalesce(m->'skills','[]'))), m->>'exp');
  insert into public.contacts (id, phone, address) values (new.id, m->>'phone', m->>'address');
  return new;
end $$;
alter table reviews alter column application drop not null;
alter table reviews drop constraint if exists reviews_application_fkey;
alter table reviews add constraint reviews_application_fkey foreign key (application) references applications on delete set null;
create table if not exists complaints (id uuid primary key default gen_random_uuid(), reporter uuid default auth.uid() references auth.users on delete set null, message text not null check (char_length(message) between 5 and 1000), created_at timestamptz not null default now());
alter table complaints enable row level security;
drop policy if exists k_add on complaints;
create policy k_add on complaints for insert to authenticated with check (reporter = auth.uid());
revoke all on complaints from anon, authenticated;
grant insert (message) on complaints to authenticated;
drop policy if exists a_withdraw on applications;
create policy a_withdraw on applications for delete to authenticated using (worker = auth.uid() and status = 'applied');
grant delete on applications to authenticated;
create or replace function close_job(job_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.jobs set filled = true where id = job_id and owner = auth.uid();
  if not found then raise exception 'Not allowed'; end if;
  update public.applications set status = 'rejected' where job = job_id and status = 'applied';
end $$;
create or replace function delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.suspended(auth.uid()) then raise exception 'You cannot delete the account while suspended.'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function close_job, delete_account from public, anon;
grant execute on function close_job, delete_account to authenticated;
notify pgrst, 'reload schema';
