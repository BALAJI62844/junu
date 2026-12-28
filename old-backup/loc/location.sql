alter table contacts add column address text;
grant update (address) on contacts to authenticated;
create or replace function new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := new.raw_user_meta_data;
begin
  insert into public.profiles values (new.id, m->>'role', m->>'name', m->>'area', (m->>'lat')::float8, (m->>'lng')::float8, m->>'type', array(select jsonb_array_elements_text(coalesce(m->'skills','[]'))), m->>'exp');
  insert into public.contacts (id, phone, address) values (new.id, m->>'phone', m->>'address');
  return new;
end $$;
