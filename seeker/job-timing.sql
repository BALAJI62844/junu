alter table jobs add column if not exists timing text;
grant insert (timing) on jobs to authenticated;
notify pgrst, 'reload schema';
