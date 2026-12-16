-- Greha 0013: public photo bucket, property history, and a safety sweep.
-- Run after 0012. Run the whole file in Supabase > SQL Editor > New query > Run.

-- ---------- public bucket for the website copies of photos ----------
-- Public means anyone with the exact link can see a file. Files have random names, and nobody can
-- list the folder. Documents stay in the private "greha-files" bucket, which is never copied here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('greha-public', 'greha-public', true, 5242880, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

-- Logged-in people manage files in their own shop's folder. There is NO policy for visitors.
create policy greha_public_read on storage.objects for select to authenticated
  using (bucket_id = 'greha-public' and (storage.foldername(name))[1] = my_shop_id()::text);
create policy greha_public_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'greha-public' and (storage.foldername(name))[1] = my_shop_id()::text);
create policy greha_public_update on storage.objects for update to authenticated
  using (bucket_id = 'greha-public' and (storage.foldername(name))[1] = my_shop_id()::text);
create policy greha_public_delete on storage.objects for delete to authenticated
  using (bucket_id = 'greha-public' and (storage.foldername(name))[1] = my_shop_id()::text);

-- ---------- a property can now have history lines ("Published on website") ----------
alter table activity_log add column property_id uuid references properties(id);
-- Drops the old "belongs to exactly one lead" rule, whatever it is named
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.activity_log'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%loan_lead_id%' loop
    execute format('alter table activity_log drop constraint %I', c.conname);
  end loop;
end $$;
alter table activity_log add constraint activity_log_one_owner
  check ((property_lead_id is not null)::int + (loan_lead_id is not null)::int + (property_id is not null)::int = 1);
create index activity_log_property_idx on activity_log(property_id);

-- ---------- safety sweep: Row Level Security on for every table ----------
do $$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity loop
    execute format('alter table public.%I enable row level security', t.relname);
  end loop;
end $$;
