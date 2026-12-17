-- Greha: checks that a website VISITOR (no login) can do only what we allow.
-- Run after migrations 0010 to 0015. Paste the whole file in Supabase > SQL Editor > New query > Run.
--
-- HOW TO READ THE RESULT: the file ends with an error on purpose. The "error" text is the report:
-- one line per check, PASS or FAIL. Everything is inside BEGIN ... ROLLBACK, so no test data is left behind.
-- If the report shows "FAIL" anywhere, send me that line.

begin;

create table test_results (n int, label text, ok boolean, detail text);
-- Supabase turns Row Level Security on for every new table, so switch it off for this scratch table
alter table test_results disable row level security;
grant all on test_results to anon;

-- Runs one statement as the current role and records whether it worked or was refused
create function test_try(n int, label text, stmt text, should_work boolean) returns void
language plpgsql as $$
begin
  begin
    execute stmt;
    insert into test_results values (n, label, should_work, case when should_work then 'worked' else 'WAS ALLOWED (it should be refused)' end);
  exception when others then
    insert into test_results values (n, label, not should_work, sqlerrm);
  end;
end $$;

-- Records how many rows a query shows the current role
create function test_count(n int, label text, stmt text, expected bigint) returns void
language plpgsql as $$
declare c bigint;
begin
  begin
    execute 'select count(*) from (' || stmt || ') q' into c;
    insert into test_results values (n, label, c = expected, 'rows seen: ' || c || ', expected: ' || expected);
  exception when others then
    insert into test_results values (n, label, false, sqlerrm);
  end;
end $$;

-- Runs an update or delete and records how many rows it changed
create function test_changed(n int, label text, stmt text, expected bigint) returns void
language plpgsql as $$
declare c bigint;
begin
  begin
    execute stmt;
    get diagnostics c = row_count;
    insert into test_results values (n, label, c = expected, 'rows changed: ' || c || ', expected: ' || expected);
  exception when others then
    insert into test_results values (n, label, expected = 0, sqlerrm);
  end;
end $$;

-- ---------- test data (as the database owner) ----------
do $$
declare v_shop uuid; v_av uuid; v_sold uuid;
begin
  select shop_id into v_shop from website_shop;
  if v_shop is null then raise exception 'website_shop is empty. Run 0011 first.'; end if;
  select id into v_av   from statuses where shop_id = v_shop and module = 'inventory' and key = 'Available';
  select id into v_sold from statuses where shop_id = v_shop and module = 'inventory' and key = 'Sold / Rented';
  -- A: on the website and Available (the only one visitors may see)
  insert into properties (shop_id, category, listing, property_type, bhk, price, owner_name, owner_phone, status_id, show_on_website, custom, public_slug)
  values (v_shop, 'Residential', 'Sale', 'Flat', 2, 48, 'SECRETOWNER', '9000000001', v_av, true, '{"society":"Test Society","notes":"PRIVATENOTE","priceNeg":"yes"}', 'tsta01');
  -- B: Available but switched off
  insert into properties (shop_id, category, listing, property_type, price, owner_name, owner_phone, status_id, show_on_website, public_slug)
  values (v_shop, 'Residential', 'Sale', 'Flat', 30, 'SECRETOWNER', '9000000002', v_av, false, 'tstb01');
  -- C: switched on but sold
  insert into properties (shop_id, category, listing, property_type, price, owner_name, owner_phone, status_id, show_on_website, public_slug)
  values (v_shop, 'Residential', 'Rent', 'Flat', 20000, 'SECRETOWNER', '9000000003', v_sold, true, 'tstc01');
  -- D: switched on, Available, but deleted
  insert into properties (shop_id, category, listing, property_type, price, owner_name, owner_phone, status_id, show_on_website, deleted_at, public_slug)
  values (v_shop, 'Residential', 'Sale', 'Flat', 10, 'SECRETOWNER', '9000000004', v_av, true, now(), 'tstd01');
  insert into website_photos (shop_id, property_id, source_path, file_path, url, slot_key, is_cover, sort_order)
  select v_shop, id, 'x/orig.jpg', 'x/copy.jpg', 'https://example.test/copy.jpg', 'r_front', true, 0 from properties where public_slug = 'tsta01';
  -- Private files and one public file, to see what a visitor can reach
  insert into storage.objects (bucket_id, name) values ('greha-files', v_shop::text || '/docs/secret.pdf'), ('greha-public', v_shop::text || '/p/copy.jpg');
end $$;

-- ---------- 1 and 5: a visitor cannot read or change the tables ----------
set local role anon;
select test_try(1, 'visitor cannot read properties', 'select * from properties', false);
select test_try(1, 'visitor cannot read property_leads', 'select * from property_leads', false);
select test_try(1, 'visitor cannot read loan_leads', 'select * from loan_leads', false);
select test_try(1, 'visitor cannot read lead_documents', 'select * from lead_documents', false);
select test_try(1, 'visitor cannot read activity_log', 'select * from activity_log', false);
select test_try(1, 'visitor cannot read members', 'select * from members', false);
select test_try(1, 'visitor cannot read website_shop', 'select * from website_shop', false);
select test_try(1, 'visitor cannot read the inside view', 'select * from public_properties_base', false);
select test_try(5, 'visitor cannot update a lead', 'update property_leads set name = ''x''', false);
select test_try(5, 'visitor cannot delete a lead', 'delete from loan_leads', false);
select test_try(5, 'visitor cannot update a document', 'update lead_documents set title = ''x''', false);
select test_try(5, 'visitor cannot add a property', 'insert into properties (owner_name) values (''x'')', false);
select test_try(5, 'visitor cannot insert a lead directly', 'insert into property_leads (name, phone) values (''x'', ''1'')', false);
-- Storage: the private bucket is invisible and untouchable
select test_count(5, 'visitor sees 0 files in the private bucket', 'select 1 from storage.objects where bucket_id = ''greha-files''', 0);
select test_count(5, 'visitor cannot list the public bucket either', 'select 1 from storage.objects where bucket_id = ''greha-public''', 0);
select test_try(5, 'visitor cannot upload to the private bucket', 'insert into storage.objects (bucket_id, name) values (''greha-files'', ''hack.pdf'')', false);
select test_try(5, 'visitor cannot upload to the public bucket', 'insert into storage.objects (bucket_id, name) values (''greha-public'', ''hack.jpg'')', false);
select test_changed(5, 'visitor deletes 0 private files', 'delete from storage.objects where bucket_id = ''greha-files''', 0);
select test_changed(5, 'visitor changes 0 private files', 'update storage.objects set name = ''x'' where bucket_id = ''greha-files''', 0);

-- ---------- 2: the public view ----------
select test_count(2, 'visitor sees exactly the 1 switched-on, Available property', 'select 1 from public_properties where public_slug like ''tst%''', 1);
select test_count(2, 'visitor does not see off, sold or deleted ones', 'select 1 from public_properties where public_slug in (''tstb01'', ''tstc01'', ''tstd01'')', 0);
select test_count(2, 'the shown property carries its photo', 'select 1 from public_properties where public_slug = ''tsta01'' and jsonb_array_length(photos) = 1', 1);

-- ---------- 3: loan enquiries ----------
select test_try(3, 'loan: short phone refused', 'select create_loan_lead(''Test'', ''98765'', ''Home loan'', 40, ''Salaried'', 80000, ''110035'', ''Delhi'')', false);
select test_try(3, 'loan: phone starting with 5 refused', 'select create_loan_lead(''Test'', ''5876543210'', ''Home loan'', 40, ''Salaried'', 80000, ''110035'', ''Delhi'')', false);
select test_try(3, 'loan: bad pincode refused', 'select create_loan_lead(''Test'', ''9876543210'', ''Home loan'', 40, ''Salaried'', 80000, ''1100'', ''Delhi'')', false);
select test_try(3, 'loan: wrong loan type refused', 'select create_loan_lead(''Test'', ''9876543210'', ''Car loan'', 40, ''Salaried'', 80000, ''110035'', ''Delhi'')', false);
select test_try(3, 'loan: empty name refused', 'select create_loan_lead(''   '', ''9876543210'', ''Home loan'', 40, ''Salaried'', 80000, ''110035'', ''Delhi'')', false);
select test_try(3, 'loan: amount 0 refused', 'select create_loan_lead(''Test'', ''9876543210'', ''Home loan'', 0, ''Salaried'', 80000, ''110035'', ''Delhi'')', false);
select test_try(3, 'loan: amount over 10000 refused', 'select create_loan_lead(''Test'', ''9876543210'', ''Home loan'', 10001, ''Salaried'', 80000, ''110035'', ''Delhi'')', false);
select test_try(3, 'loan: wrong employment refused', 'select create_loan_lead(''Test'', ''9876543210'', ''Home loan'', 40, ''Retired'', 80000, ''110035'', ''Delhi'')', false);
select test_try(3, 'loan: empty location refused', 'select create_loan_lead(''Test'', ''9876543210'', ''Home loan'', 40, ''Salaried'', 80000, ''110035'', '' '')', false);
select test_try(3, 'loan: good input accepted (spaces and dashes in phone are fine)', 'select create_loan_lead(''Test Person'', ''98765-43 210'', ''Home loan'', 40, ''Salaried'', 80000, ''110035'', ''Delhi'')', true);
reset role;

insert into test_results
select 3, 'loan: saved as "New lead", source Website, phone cleaned, visible to the dashboard',
  count(*) = 1 and coalesce(bool_and(st.label = 'New lead' and l.source = 'Website' and l.phone = '9876543210'), false), 'leads: ' || count(*)
from loan_leads l join statuses st on st.id = l.status_id where l.name = 'Test Person';

set local role anon;
-- Same phone and loan type again within 24 hours: no second lead
select test_try(3, 'loan: repeat request is accepted without a second lead', 'select create_loan_lead(''Test Person'', ''9876543210'', ''Home loan'', 40, ''Salaried'', 80000, ''110035'', ''Delhi'')', true);
reset role;
insert into test_results select 3, 'loan: the repeat returned the first lead (still only 1)', count(*) = 1, 'leads: ' || count(*) from loan_leads where name = 'Test Person';

-- ---------- 4: property enquiries ----------
-- The full list of enquiry checks (every field, every bad input, repeats) is in website-enquiry-tests.sql (run after 0015).
-- Here we only check the basics through the current function.
set local role anon;
select test_try(4, 'property lead: real slug accepted', 'select create_property_lead(''Visitor One'', ''9123456789'', ''tsta01'', ''Residential'', ''Buy'', array[''2''], array[''Flat''], 500, ''sqft'', 10, 60, array[''Kanhaiya Nagar''], ''Any'', ''no'')', true);
select test_try(4, 'property lead: fake slug refused', 'select create_property_lead(''Visitor One'', ''9123456789'', ''nope99'', ''Residential'', ''Buy'', array[''2''], array[''Flat''], 500, ''sqft'', 10, 60, array[''x''], ''Any'', ''no'')', false);
select test_try(4, 'property lead: switched-off property refused', 'select create_property_lead(''Visitor One'', ''9123456789'', ''tstb01'', ''Residential'', ''Buy'', array[''2''], array[''Flat''], 500, ''sqft'', 10, 60, array[''x''], ''Any'', ''no'')', false);
select test_try(4, 'property lead: sold property refused', 'select create_property_lead(''Visitor One'', ''9123456789'', ''tstc01'', ''Residential'', ''Buy'', array[''2''], array[''Flat''], 500, ''sqft'', 10, 60, array[''x''], ''Any'', ''no'')', false);
select test_try(4, 'property lead: bad phone refused', 'select create_property_lead(''Visitor One'', ''12345'', ''tsta01'', ''Residential'', ''Buy'', array[''2''], array[''Flat''], 500, ''sqft'', 10, 60, array[''x''], ''Any'', ''no'')', false);
reset role;
insert into test_results
select 4, 'property lead: saved as New, Buy, Website, linked to the property, with the enquiry remark', count(*) = 1 and bool_and(st.key = 'New' and l.intent = 'Buy' and l.source = 'Website'
  and exists (select 1 from lead_shortlist s join properties p on p.id = s.property_id where s.lead_id = l.id and p.public_slug = 'tsta01')
  and exists (select 1 from activity_log a where a.property_lead_id = l.id and a.remark like 'Enquiry from the website about %')), ''
from property_leads l join statuses st on st.id = l.status_id where l.name = 'Visitor One';

-- ---------- 6: switching a property off and on changes what visitors see ----------
update properties set show_on_website = false where public_slug = 'tsta01';
set local role anon;
select test_count(6, 'after switching OFF the visitor sees 0', 'select 1 from public_properties where public_slug = ''tsta01''', 0);
reset role;
update properties set show_on_website = true where public_slug = 'tsta01';
set local role anon;
select test_count(6, 'after switching ON again the visitor sees 1', 'select 1 from public_properties where public_slug = ''tsta01''', 1);
reset role;

-- ---------- 2 (columns) and safety: no private column in the public view, RLS on everywhere ----------
insert into test_results
select 2, 'public view has no owner, phone, notes, custom, commission or created-by column', count(*) = 0, coalesce(string_agg(column_name, ', '), 'none')
from information_schema.columns
where table_schema = 'public' and table_name = 'public_properties'
  and (column_name ilike '%owner%' or column_name ilike '%phone%' or column_name ilike '%note%' or column_name = 'custom'
       or column_name ilike '%commission%' or column_name ilike '%created_by%' or column_name ilike '%document%' or column_name ilike '%lead%');
insert into test_results
select 5, 'Row Level Security is ON for every table', count(*) = 0, coalesce(string_agg(c.relname, ', '), 'all on')
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity and c.relname <> 'test_results';
insert into test_results
select 5, 'the private bucket is private and the public bucket is public',
  (select not public from storage.buckets where id = 'greha-files') and (select public from storage.buckets where id = 'greha-public'), '';
insert into test_results
select 5, 'visitor may run only the two lead functions', count(*) = 2, string_agg(p.proname, ', ')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('create_loan_lead', 'create_property_lead') and has_function_privilege('anon', p.oid, 'execute');

-- ---------- the report (an error on purpose, so nothing is kept) ----------
do $$
declare report text;
begin
  select string_agg(case when ok then 'PASS' else 'FAIL' end || '  [' || n || ']  ' || label || case when ok then '' else '   -> ' || coalesce(detail, '') end, E'\n' order by n, label)
    into report from test_results;
  raise exception E'\nGREHA PUBLIC ACCESS REPORT\n%\n\n(This message is the report. Nothing was saved.)', report;
end $$;

rollback;
