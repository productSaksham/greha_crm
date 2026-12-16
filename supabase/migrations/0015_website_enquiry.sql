-- Greha 0015: the website "Enquiry" creates a full property lead, exactly like the dashboard's New lead form.
-- Run after 0014. BACK UP FIRST. Run the whole file in Supabase > SQL Editor > New query > Run.
--
-- It replaces create_property_lead (the old 4-argument visit request is dropped, so it cannot be called any more).
-- A lead made here has the same columns and formats as one made with the New lead form:
--   category, intent ('Buy' / 'Rent in'), bhks (1 to 4, where 4 means 4+), property_types, min_area, area_unit,
--   budget_min / budget_max (lakh for Buy, rupees per month for Rent in), locality_ids, floor_pref, needs_parking,
--   status New, source 'Website', the property in lead_shortlist, and one line in the history.
-- The dashboard stores "Sq yd" as 'gaj' (its area unit list is Sq ft and Gaj), so 'sqyd' sent by the website is saved as 'gaj'.

drop function if exists create_property_lead(text, text, text, text);

create or replace function create_property_lead(
  p_name text, p_phone text, p_slug text,
  p_category text, p_intent text,
  p_bhks text[], p_types text[],
  p_min_area numeric, p_area_unit text,
  p_budget_min numeric, p_budget_max numeric,
  p_localities text[], p_floor_pref text, p_parking text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name   text := btrim(coalesce(p_name, ''));
  v_phone  text := regexp_replace(coalesce(p_phone, ''), '[\s-]', '', 'g');
  v_slug   text := lower(btrim(coalesce(p_slug, '')));
  pr       record;
  v_bhks   smallint[];
  v_types  text[];
  v_names  text[];
  v_ids    uuid[];
  v_found  int;
  v_status uuid;
  v_old    uuid;
  v_id     uuid;
  v_unit   text;
  v_title  text;
begin
  -- who
  if v_name = '' or length(v_name) > 100 then raise exception 'Enter a name (up to 100 characters).'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number.'; end if;

  -- the property: only one that is on the website right now
  select id, shop_id, property_type, bhk, locality into pr
    from public_properties_base where public_slug = v_slug;
  if pr.id is null then raise exception 'This property is not available.'; end if;

  -- category, intent
  if p_category is null or p_category not in ('Residential', 'Commercial') then raise exception 'Choose Residential or Commercial.'; end if;
  if p_intent is null or p_intent not in ('Buy', 'Rent in') then raise exception 'Choose Buy or Rent in.'; end if;

  -- BHK: Residential needs at least one, Commercial none
  select coalesce(array_agg(distinct b::smallint order by b::smallint), '{}') into v_bhks
    from unnest(coalesce(p_bhks, '{}')) b where b in ('1', '2', '3', '4');
  if exists (select 1 from unnest(coalesce(p_bhks, '{}')) b where b is null or b not in ('1', '2', '3', '4')) then
    raise exception 'BHK must be 1, 2, 3 or 4 (4 means 4+).';
  end if;
  if p_category = 'Residential' and cardinality(v_bhks) = 0 then raise exception 'Pick at least one BHK.'; end if;
  if p_category = 'Commercial' and cardinality(v_bhks) > 0 then raise exception 'BHK is only for residential properties.'; end if;

  -- types must fit the category
  if exists (select 1 from unnest(coalesce(p_types, '{}')) t
              where t is null or t <> all (case when p_category = 'Residential' then array['Flat', 'Builder floor', 'House'] else array['Shop'] end)) then
    raise exception 'That property type does not fit %.', lower(p_category);
  end if;
  select coalesce(array_agg(distinct t order by t), '{}') into v_types from unnest(coalesce(p_types, '{}')) t;
  if cardinality(v_types) = 0 then raise exception 'Pick at least one property type.'; end if;

  -- area
  if p_min_area is null or p_min_area <= 0 or p_min_area > 1000000 then raise exception 'Minimum area must be more than 0 and at most 1000000.'; end if;
  if p_area_unit is null or p_area_unit not in ('sqft', 'sqyd', 'gaj') then raise exception 'Choose Sq ft or Sq yd.'; end if;
  v_unit := case when p_area_unit = 'sqft' then 'sqft' else 'gaj' end;

  -- budget
  if p_budget_min is null or p_budget_min < 0 then raise exception 'Enter the lowest budget (0 or more).'; end if;
  if p_budget_max is null or p_budget_max <= 0 then raise exception 'Enter the highest budget (more than 0).'; end if;
  if p_budget_min > p_budget_max then raise exception 'The lowest budget cannot be more than the highest.'; end if;
  if p_budget_max > 1000000000 then raise exception 'That budget is too large.'; end if;

  -- localities: 1 to 12, all must be this shop's
  if cardinality(coalesce(p_localities, '{}')) = 0 then raise exception 'Pick at least one locality.'; end if;
  if cardinality(p_localities) > 12 then raise exception 'Pick at most 12 localities.'; end if;
  select coalesce(array_agg(distinct btrim(n)), '{}') into v_names from unnest(p_localities) n where n is not null and btrim(n) <> '';
  if cardinality(v_names) = 0 then raise exception 'Pick at least one locality.'; end if;
  select array_agg(id order by name), count(*) into v_ids, v_found
    from localities where shop_id = pr.shop_id and is_active and name = any (v_names);
  if v_found <> cardinality(v_names) then raise exception 'One of the localities is not available.'; end if;

  -- preferences
  if p_floor_pref is null or p_floor_pref not in ('Any', 'Ground', '1-3', '4+') then raise exception 'Choose a floor preference.'; end if;
  if p_parking is null or p_parking not in ('yes', 'no') then raise exception 'Choose whether parking is needed.'; end if;

  -- two enquiries from one phone about one property at the same moment: one waits for the other
  perform pg_advisory_xact_lock(hashtextextended(pr.shop_id::text || v_phone || pr.id::text, 0));

  -- the same phone asking about the same property again within a day: give back the first lead
  select l.id into v_old
    from property_leads l join lead_shortlist s on s.lead_id = l.id
   where l.shop_id = pr.shop_id and s.property_id = pr.id and l.deleted_at is null and l.source = 'Website'
     and right(regexp_replace(l.phone, '\D', '', 'g'), 10) = v_phone
     and l.created_at > now() - interval '24 hours'
   order by l.created_at desc limit 1;
  if v_old is not null then return v_old; end if;

  select id into v_status from statuses where shop_id = pr.shop_id and module = 'property_lead' and key = 'New';
  if v_status is null then raise exception 'The website is not set up yet.'; end if;

  insert into property_leads (shop_id, name, phone, category, intent, bhks, property_types, min_area, area_unit,
                              budget_min, budget_max, locality_ids, floor_pref, needs_parking, status_id, follow_up, source)
  values (pr.shop_id, v_name, v_phone, p_category, p_intent, v_bhks, v_types, p_min_area, v_unit,
          p_budget_min, p_budget_max, v_ids, p_floor_pref, p_parking = 'yes', v_status, current_date, 'Website')
  returning id into v_id;

  insert into lead_shortlist (shop_id, lead_id, property_id) values (pr.shop_id, v_id, pr.id);

  v_title := case when pr.property_type = 'Shop' or pr.bhk is null then pr.property_type else pr.bhk || ' BHK ' || pr.property_type end;
  insert into activity_log (shop_id, property_lead_id, entry_type, remark)
  values (pr.shop_id, v_id, 'remark',
          'Enquiry from the website about ' || v_title || ', ' || coalesce(pr.locality, 'unknown locality'));
  return v_id;
end $$;

-- Visitors may run the two lead functions and nothing else
revoke execute on function create_property_lead(text, text, text, text, text, text[], text[], numeric, text, numeric, numeric, text[], text, text) from public, anon, authenticated;
grant  execute on function create_property_lead(text, text, text, text, text, text[], text[], numeric, text, numeric, numeric, text[], text, text) to anon;

-- Dashboard side: the staff list of "website enquiries for this property" is read through the existing, logged-in access.
-- Nothing is needed here: property_leads.source and lead_shortlist are already readable by the shop's members.
