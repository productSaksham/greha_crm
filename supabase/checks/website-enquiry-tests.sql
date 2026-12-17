-- Greha: checks for the website ENQUIRY (migration 0015).
-- Run after 0015. Paste the whole file in Supabase > SQL Editor > New query > Run.
--
-- HOW TO READ THE RESULT: the file ends with an error on purpose. The "error" text is the report:
-- one line per check, PASS or FAIL. Everything is inside BEGIN ... ROLLBACK, so no test data is left behind.
-- If the report shows "FAIL" anywhere, send me that line.

begin;

create table test_results (n int, label text, ok boolean, detail text);
alter table test_results disable row level security;
grant all on test_results to anon;

-- Runs one statement as the current role; records whether it worked (and, when it should be refused, what it said)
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

-- Must be refused, and the refusal must contain the given words (a clear message)
create function test_refused(n int, label text, stmt text, words text) returns void
language plpgsql as $$
begin
  begin
    execute stmt;
    insert into test_results values (n, label, false, 'WAS ALLOWED (it should be refused)');
  exception when others then
    insert into test_results values (n, label, position(lower(words) in lower(sqlerrm)) > 0, sqlerrm);
  end;
end $$;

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

-- ---------- test data (as the database owner) ----------
do $$
declare v_shop uuid; v_av uuid; v_sold uuid; v_loc uuid; v_loc2 uuid; v_other_shop uuid;
begin
  select shop_id into v_shop from website_shop;
  if v_shop is null then raise exception 'website_shop is empty. Run 0011 first.'; end if;
  select id into v_av   from statuses where shop_id = v_shop and module = 'inventory' and key = 'Available';
  select id into v_sold from statuses where shop_id = v_shop and module = 'inventory' and key = 'Sold / Rented';
  select id into v_loc  from localities where shop_id = v_shop and is_active order by sort_order limit 1;
  select id into v_loc2 from localities where shop_id = v_shop and is_active order by sort_order offset 1 limit 1;
  -- a locality that belongs to a DIFFERENT shop, and one that is switched off
  insert into shops (name) values ('Other shop') returning id into v_other_shop;
  insert into localities (shop_id, name) values (v_other_shop, 'Foreign Colony');
  insert into localities (shop_id, name, is_active) values (v_shop, 'Retired Colony', false);
  -- twelve extra localities, to test the "at most 12" rule with real names
  insert into localities (shop_id, name) select v_shop, 'Test Loc ' || g from generate_series(1, 13) g;

  insert into properties (shop_id, category, listing, property_type, bhk, price, area, locality_id, owner_name, owner_phone, status_id, show_on_website, public_slug)
  values (v_shop, 'Residential', 'Sale', 'Flat', 2, 48, 800, v_loc, 'SECRETOWNER', '9000000001', v_av, true, 'tsta01'),
         (v_shop, 'Residential', 'Sale', 'Builder floor', 3, 95, 1200, v_loc2, 'SECRETOWNER', '9000000005', v_av, true, 'tsta02'),
         (v_shop, 'Commercial',  'Rent', 'Shop', null, 40000, 400, v_loc, 'SECRETOWNER', '9000000006', v_av, true, 'tsts01');
  insert into properties (shop_id, category, listing, property_type, price, owner_name, owner_phone, status_id, show_on_website, public_slug)
  values (v_shop, 'Residential', 'Sale', 'Flat', 30, 'SECRETOWNER', '9000000002', v_av, false, 'tstb01'),
         (v_shop, 'Residential', 'Rent', 'Flat', 20000, 'SECRETOWNER', '9000000003', v_sold, true, 'tstc01');
end $$;

-- the localities used below
create temp table loc_names as
select (select name from localities where shop_id = (select shop_id from website_shop) and is_active and name not like 'Test Loc%' order by sort_order limit 1) as l1,
       (select name from localities where shop_id = (select shop_id from website_shop) and is_active and name not like 'Test Loc%' order by sort_order offset 1 limit 1) as l2;
grant select on loc_names to anon;

-- ---------- 1: a full valid call, as a visitor ----------
set local role anon;
select test_try(1, 'a full valid enquiry is accepted', format($f$
  select create_property_lead('  Riya Sharma ', '98765-43 210', 'tsta01', 'Residential', 'Buy', array['2','3'], array['Flat','Builder floor'],
    700, 'sqft', 40, 55, array[%L, %L], '1-3', 'yes')$f$, (select l1 from loc_names), (select l2 from loc_names)), true);
reset role;

insert into test_results
select 1, 'lead is saved exactly as sent: name, phone, category, intent, BHKs, types, area, budget, floor, parking',
  count(*) = 1 and coalesce(bool_and(l.name = 'Riya Sharma' and l.phone = '9876543210' and l.category = 'Residential' and l.intent = 'Buy'
    and l.bhks = array[2,3]::smallint[] and l.property_types = array['Builder floor','Flat'] and l.min_area = 700 and l.area_unit = 'sqft'
    and l.budget_min = 40 and l.budget_max = 55 and l.floor_pref = '1-3' and l.needs_parking = true), false), 'leads: ' || count(*)
from property_leads l where l.name = 'Riya Sharma';
insert into test_results
select 1, 'status is New, source is Website, follow-up is today, custom is empty',
  coalesce(bool_and(st.key = 'New' and l.source = 'Website' and l.follow_up = current_date and l.custom = '{}'::jsonb and l.deleted_at is null), false), ''
from property_leads l join statuses st on st.id = l.status_id where l.name = 'Riya Sharma';
insert into test_results
select 1, 'both chosen localities are saved as this shop''s locality ids',
  coalesce(bool_and(cardinality(l.locality_ids) = 2 and not exists (
      select 1 from unnest(l.locality_ids) u where not exists (select 1 from localities x where x.id = u and x.shop_id = l.shop_id))), false), ''
from property_leads l where l.name = 'Riya Sharma';
insert into test_results
select 1, 'the property is attached (shortlist) and the lead is in the property''s shop',
  count(*) = 1 and coalesce(bool_and(p.shop_id = l.shop_id), false), 'shortlist rows: ' || count(*)
from property_leads l join lead_shortlist s on s.lead_id = l.id join properties p on p.id = s.property_id
where l.name = 'Riya Sharma' and p.public_slug = 'tsta01';
insert into test_results
select 1, 'history has one line: Enquiry from the website about {property}, {locality}',
  count(*) = 1 and bool_and(a.remark = 'Enquiry from the website about 2 BHK Flat, ' || (select l1 from loc_names) and a.entry_type = 'remark'), coalesce(string_agg(a.remark, ' | '), 'none')
from activity_log a join property_leads l on l.id = a.property_lead_id where l.name = 'Riya Sharma';

-- sq yd is stored the way the dashboard stores it ('gaj'); a commercial shop enquiry works too
set local role anon;
select test_try(1, 'commercial shop enquiry with Sq yd and rent budget is accepted', format($f$
  select create_property_lead('Shop Buyer', '9111111111', 'tsts01', 'Commercial', 'Rent in', array[]::text[], array['Shop'],
    300, 'sqyd', 0, 45000, array[%L], 'Ground', 'no')$f$, (select l1 from loc_names)), true);
reset role;
insert into test_results
select 1, 'Sq yd is saved as gaj, Rent in, no BHK, parking not needed, min budget 0',
  count(*) = 1 and bool_and(l.area_unit = 'gaj' and l.intent = 'Rent in' and l.bhks = '{}' and l.needs_parking = false and l.budget_min = 0 and l.budget_max = 45000 and l.property_types = array['Shop']), ''
from property_leads l where l.name = 'Shop Buyer';

-- ---------- 2: every bad input is refused with a clear message ----------
-- a template for a good call; each test changes one thing
create function good(
  name text default 'Test Visitor', phone text default '9222222222', slug text default 'tsta01', cat text default 'Residential', intent text default 'Buy',
  bhks text[] default array['2'], types text[] default array['Flat'], area numeric default 500, unit text default 'sqft',
  bmin numeric default 10, bmax numeric default 60, locs text[] default null, floor text default 'Any', parking text default 'no'
) returns uuid language sql as $$
  select create_property_lead(name, phone, slug, cat, intent, bhks, types, area, unit, bmin, bmax, coalesce(locs, array[(select l1 from loc_names)]), floor, parking)
$$;
grant execute on function good(text, text, text, text, text, text[], text[], numeric, text, numeric, numeric, text[], text, text) to anon;
set local role anon;

select test_refused(2, 'short phone',                         $$select good(phone => '98765')$$, 'mobile');
select test_refused(2, 'phone starting with 5',               $$select good(phone => '5876543210')$$, 'mobile');
select test_refused(2, 'empty name',                          $$select good(name => '   ')$$, 'name');
select test_refused(2, 'name over 100 characters',            $$select good(name => repeat('a', 101))$$, 'name');
select test_refused(2, 'wrong slug',                          $$select good(slug => 'nope99')$$, 'not available');
select test_refused(2, 'switched-off property',               $$select good(slug => 'tstb01')$$, 'not available');
select test_refused(2, 'sold property',                       $$select good(slug => 'tstc01')$$, 'not available');
select test_refused(2, 'bad category',                        $$select good(cat => 'Plot')$$, 'residential or commercial');
select test_refused(2, 'bad intent',                          $$select good(intent => 'Lease')$$, 'buy or rent in');
select test_refused(2, 'Residential with no BHK',             $$select good(bhks => array[]::text[])$$, 'bhk');
select test_refused(2, 'Commercial with a BHK',               $$select good(cat => 'Commercial', types => array['Shop'], bhks => array['2'])$$, 'bhk');
select test_refused(2, 'BHK 5 is not a choice',               $$select good(bhks => array['5'])$$, 'bhk');
select test_refused(2, 'a Shop type under Residential',       $$select good(types => array['Shop'])$$, 'type');
select test_refused(2, 'a Flat type under Commercial',        $$select good(cat => 'Commercial', bhks => array[]::text[], types => array['Flat'])$$, 'type');
select test_refused(2, 'no type at all',                      $$select good(types => array[]::text[])$$, 'type');
select test_refused(2, 'minimum area 0',                      $$select good(area => 0)$$, 'area');
select test_refused(2, 'minimum area over 1000000',           $$select good(area => 1000001)$$, 'area');
select test_refused(2, 'bad area unit',                       $$select good(unit => 'acre')$$, 'sq ft');
select test_refused(2, 'negative lowest budget',              $$select good(bmin => -1)$$, 'lowest budget');
select test_refused(2, 'highest budget 0',                    $$select good(bmax => 0)$$, 'highest budget');
select test_refused(2, 'lowest budget above highest',         $$select good(bmin => 70, bmax => 60)$$, 'cannot be more');
select test_refused(2, 'empty localities',                    $$select good(locs => array[]::text[])$$, 'locality');
select test_refused(2, 'an unknown locality',                 $$select good(locs => array['Nowhere Nagar'])$$, 'localit');
select test_refused(2, 'a locality of another shop',          $$select good(locs => array['Foreign Colony'])$$, 'localit');
select test_refused(2, 'a switched-off locality',             $$select good(locs => array['Retired Colony'])$$, 'localit');
select test_refused(2, '13 localities',                       $$select good(locs => (select array_agg('Test Loc ' || g) from generate_series(1, 13) g))$$, 'at most 12');
select test_try(2,     '12 localities are fine',              $$select good(phone => '9333333333', locs => (select array_agg('Test Loc ' || g) from generate_series(1, 12) g))$$, true);
select test_refused(2, 'bad floor value',                     $$select good(floor => 'Top')$$, 'floor');
select test_refused(2, 'bad parking value',                   $$select good(parking => 'maybe')$$, 'parking');
select test_refused(2, 'null arrays do not crash it',         $$select create_property_lead('A', '9222222222', 'tsta01', 'Residential', 'Buy', null, null, 500, 'sqft', 0, 10, null, 'Any', 'no')$$, 'bhk');
select test_refused(2, 'a huge budget',                       $$select good(bmax => 99999999999)$$, 'too large');
reset role;

insert into test_results
select 2, 'none of the refused calls left a lead behind',
  count(*) = 0, 'unexpected leads: ' || count(*)
from property_leads where name = 'Test Visitor' and phone = '9222222222';

-- ---------- 3: the same phone and the same property within 24 hours ----------
set local role anon;
select test_try(3, 'second enquiry (same phone, same property) is accepted', format($f$
  select create_property_lead('Riya Again', '9876543210', 'tsta01', 'Residential', 'Buy', array['2'], array['Flat'], 500, 'sqft', 10, 60, array[%L], 'Any', 'no')$f$, (select l1 from loc_names)), true);
reset role;
insert into test_results select 3, 'it returned the first lead: still only 1 lead for that phone and property',
  count(*) = 1, 'leads: ' || count(*)
from property_leads l join lead_shortlist s on s.lead_id = l.id join properties p on p.id = s.property_id where l.phone = '9876543210' and p.public_slug = 'tsta01';
insert into test_results select 3, 'the repeat did not add a second history line',
  count(*) = 1, 'lines: ' || count(*)
from activity_log a join property_leads l on l.id = a.property_lead_id where l.phone = '9876543210';

set local role anon;
select test_try(3, 'same phone, a DIFFERENT property: accepted', format($f$
  select create_property_lead('Riya Sharma', '9876543210', 'tsta02', 'Residential', 'Buy', array['3'], array['Builder floor'], 900, 'sqft', 50, 100, array[%L], 'Any', 'no')$f$, (select l2 from loc_names)), true);
reset role;
insert into test_results select 3, 'a different property creates a new lead (now 2 for that phone)',
  count(*) = 2, 'leads: ' || count(*) from property_leads where phone = '9876543210';

-- after 24 hours the same phone can enquire again
update property_leads set created_at = now() - interval '25 hours'
 where phone = '9876543210' and id in (select lead_id from lead_shortlist s join properties p on p.id = s.property_id where p.public_slug = 'tsta01');
set local role anon;
select test_try(3, 'after 24 hours a new enquiry for the same property is accepted', format($f$
  select create_property_lead('Riya Sharma', '9876543210', 'tsta01', 'Residential', 'Buy', array['2'], array['Flat'], 500, 'sqft', 10, 60, array[%L], 'Any', 'no')$f$, (select l1 from loc_names)), true);
reset role;
insert into test_results select 3, 'a new lead was made after 24 hours (now 3 for that phone)',
  count(*) = 3, 'leads: ' || count(*) from property_leads where phone = '9876543210';

-- ---------- 4: a visitor still cannot read or change anything ----------
set local role anon;
select test_try(4, 'visitor cannot read property_leads', 'select * from property_leads', false);
select test_try(4, 'visitor cannot read lead_shortlist', 'select * from lead_shortlist', false);
select test_try(4, 'visitor cannot read activity_log', 'select * from activity_log', false);
select test_try(4, 'visitor cannot read localities', 'select * from localities', false);
select test_try(4, 'visitor cannot read properties', 'select * from properties', false);
select test_try(4, 'visitor cannot read loan_leads', 'select * from loan_leads', false);
select test_try(4, 'visitor cannot read lead_documents', 'select * from lead_documents', false);
select test_try(4, 'visitor cannot read members', 'select * from members', false);
select test_try(4, 'visitor cannot update a lead', 'update property_leads set name = ''x''', false);
select test_try(4, 'visitor cannot delete a lead', 'delete from property_leads', false);
select test_try(4, 'visitor cannot insert a lead directly', 'insert into property_leads (name, phone) values (''x'', ''1'')', false);
select test_try(4, 'visitor cannot insert into the shortlist directly', 'insert into lead_shortlist (lead_id, property_id) values (gen_random_uuid(), gen_random_uuid())', false);
select test_try(4, 'visitor cannot write to the history', 'insert into activity_log (entry_type, remark) values (''remark'', ''x'')', false);
select test_try(4, 'the OLD 4-argument visit function is gone', 'select create_property_lead(''A'', ''9222222222'', ''tsta01'', ''Evening'')', false);
reset role;
insert into test_results
select 4, 'visitor may run only the two lead functions',
  count(*) = 2, coalesce(string_agg(p.proname || '(' || pg_get_function_arguments(p.oid) || ')', ', '), 'none')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('create_loan_lead', 'create_property_lead') and has_function_privilege('anon', p.oid, 'execute');
insert into test_results
select 4, 'only ONE create_property_lead exists (the old version is dropped)',
  count(*) = 1, count(*) || ' found'
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'create_property_lead';
insert into test_results
select 4, 'the function runs with a fixed search_path',
  bool_and(p.proconfig::text like '%search_path%'), coalesce(string_agg(p.proconfig::text, ''), '')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'create_property_lead';

-- ---------- 5: the website lead behaves exactly like a New-lead-form lead ----------
-- The dashboard matches a lead with the same rules as below (category, listing, status, BHK, type, area, locality, budget up to +10%).
-- We run those rules in SQL against the website lead for a property it should match, and one it should not.
insert into test_results
select 5, 'matching: the enquired property matches its own lead''s requirement',
  count(*) = 1, 'matches: ' || count(*)
from property_leads l
join properties p on p.shop_id = l.shop_id
join statuses st on st.id = p.status_id
where l.name = 'Riya Sharma' and l.created_at > now() - interval '1 hour'
  and p.public_slug = 'tsta01'
  and p.category = l.category and (case p.listing when 'Sale' then 'Buy' else 'Rent in' end) = l.intent and st.key = 'Available'
  and (cardinality(l.bhks) = 0 or p.bhk = any (l.bhks))
  and p.property_type = any (l.property_types)
  and p.locality_id = any (l.locality_ids)
  and p.price <= l.budget_max * 1.1;
insert into test_results
select 5, 'matching: a rent shop does not match a Buy residential lead',
  count(*) = 0, 'matches: ' || count(*)
from property_leads l join properties p on p.shop_id = l.shop_id
where l.name = 'Riya Sharma' and p.public_slug = 'tsts01'
  and p.category = l.category and (case p.listing when 'Sale' then 'Buy' else 'Rent in' end) = l.intent;
-- the lead has every column the dashboard loads, with a legal value (so it opens without errors)
insert into test_results
select 5, 'every column the dashboard reads has a legal value',
  count(*) = 4 and bool_and(l.bhks is not null and l.property_types is not null and l.locality_ids is not null and l.floor_pref in ('Any', 'Ground', '1-3', '4+')
    and l.area_unit in ('sqft', 'gaj') and l.min_area is not null and l.budget_min is not null and l.budget_max is not null and l.custom is not null and l.status_id is not null), 'website leads: ' || count(*)
from property_leads l where l.source = 'Website' and l.name in ('Riya Sharma', 'Shop Buyer', 'Riya Again');

-- ---------- the report (an error on purpose, so nothing is kept) ----------
do $$
declare report text;
begin
  select string_agg(case when ok then 'PASS' else 'FAIL' end || '  [' || n || ']  ' || label || case when ok then '' else '   -> ' || coalesce(detail, '') end, E'\n' order by n, label)
    into report from test_results;
  raise exception E'\nGREHA WEBSITE ENQUIRY REPORT\n%\n\n(This message is the report. Nothing was saved.)', report;
end $$;

rollback;
