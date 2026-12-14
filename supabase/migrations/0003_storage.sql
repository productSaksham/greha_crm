-- Greha 0003: private file storage for property photos and deal attachments.
-- Files live in folders named after the shop id, so one shop can never open another's files.

insert into storage.buckets (id, name, public)
values ('greha-files', 'greha-files', false)
on conflict (id) do nothing;

create policy greha_files_read on storage.objects for select to authenticated
  using (bucket_id = 'greha-files' and (storage.foldername(name))[1] = my_shop_id()::text);
create policy greha_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'greha-files' and (storage.foldername(name))[1] = my_shop_id()::text);
create policy greha_files_update on storage.objects for update to authenticated
  using (bucket_id = 'greha-files' and (storage.foldername(name))[1] = my_shop_id()::text);
create policy greha_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'greha-files' and (storage.foldername(name))[1] = my_shop_id()::text);
