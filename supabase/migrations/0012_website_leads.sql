-- Greha 0012: two functions the public website can call to add a lead.
-- Run after 0011. Run the whole file in Supabase > SQL Editor > New query > Run.
-- Leads have no "created by" column, so nothing else is needed for website leads.

alter table property_leads add column source text not null default 'Dashboard' check (source in ('Dashboard', 'Website'));
alter table loan_leads     add column source text not null default 'Dashboard' check (source in ('Dashboard', 'Website'));

-- ---------- loan enquiry ----------
create or replace function create_loan_lead(
  p_name text, p_phone text, p_loan_type text, p_amount_lakh numeric,
  p_employment text, p_income numeric, p_pincode text, p_location text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s-]', '', 'g');
  v_loc text := btrim(coalesce(p_location, ''));
  v_shop uuid;
  v_status uuid;
  v_old uuid;
  v_id uuid;
begin
  if v_name = '' or length(v_name) > 100 then raise exception 'Enter a name (up to 100 characters).'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number.'; end if;
  if p_loan_type is null or p_loan_type not in ('Home loan', 'Balance transfer', 'Loan against property') then
    raise exception 'Choose a loan type: Home loan, Balance transfer or Loan against property.';
  end if;
  if p_amount_lakh is null or p_amount_lakh <= 0 or p_amount_lakh > 10000 then raise exception 'Loan amount must be more than 0 and at most 10000 lakh.'; end if;
  if p_employment is null or p_employment not in ('Salaried', 'Self-employed') then raise exception 'Choose Salaried or Self-employed.'; end if;
  if p_income is null or p_income <= 0 or p_income > 1000000000 then raise exception 'Enter your monthly income.'; end if;
  if coalesce(p_pincode, '') !~ '^[0-9]{6}$' then raise exception 'Enter a 6-digit pincode.'; end if;
  if v_loc = '' or length(v_loc) > 200 then raise exception 'Enter your location.'; end if;

  select shop_id into v_shop from website_shop limit 1;
  if v_shop is null then raise exception 'The website is not set up yet.'; end if;

  -- The same number asking for the same loan again within a day: give back the first one
  select id into v_old from loan_leads
   where shop_id = v_shop and source = 'Website' and loan_type = p_loan_type and deleted_at is null
     and right(regexp_replace(phone, '\D', '', 'g'), 10) = v_phone
     and created_at > now() - interval '24 hours'
   order by created_at desc limit 1;
  if v_old is not null then return v_old; end if;

  select id into v_status from statuses where shop_id = v_shop and module = 'loan_lead' and key = 'New';
  if v_status is null then raise exception 'The website is not set up yet.'; end if;

  insert into loan_leads (shop_id, name, phone, loan_type, amount_lakh, employment, monthly_income, pincode, location, status_id, source)
  values (v_shop, v_name, v_phone, p_loan_type, p_amount_lakh, p_employment, p_income, p_pincode, v_loc, v_status, 'Website')
  returning id into v_id;
  insert into activity_log (shop_id, loan_lead_id, entry_type, remark) values (v_shop, v_id, 'remark', 'Enquiry from the website');
  return v_id;
end $$;

-- ---------- visit request for one property ----------
create or replace function create_property_lead(p_name text, p_phone text, p_slug text, p_time text)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s-]', '', 'g');
  v_time text := left(btrim(coalesce(p_time, '')), 100);
  pr record;
  v_status uuid;
  v_id uuid;
begin
  if v_name = '' or length(v_name) > 100 then raise exception 'Enter a name (up to 100 characters).'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number.'; end if;

  -- Only a property that is on the website right now
  select id, shop_id, listing, category into pr from public_properties_base where public_slug = lower(btrim(coalesce(p_slug, '')));
  if pr.id is null then raise exception 'This property is not available.'; end if;

  select id into v_status from statuses where shop_id = pr.shop_id and module = 'property_lead' and key = 'New';
  if v_status is null then raise exception 'The website is not set up yet.'; end if;

  insert into property_leads (shop_id, name, phone, category, intent, status_id, source)
  values (pr.shop_id, v_name, v_phone, pr.category, case when pr.listing = 'Sale' then 'Buy' else 'Rent in' end, v_status, 'Website')
  returning id into v_id;
  insert into lead_shortlist (shop_id, lead_id, property_id) values (pr.shop_id, v_id, pr.id);
  insert into activity_log (shop_id, property_lead_id, entry_type, remark)
  values (pr.shop_id, v_id, 'remark', 'Visit request, best time: ' || case when v_time = '' then 'not given' else v_time end);
  return v_id;
end $$;

-- Visitors may run these two functions and nothing else
revoke execute on function create_loan_lead(text, text, text, numeric, text, numeric, text, text) from public, anon, authenticated;
revoke execute on function create_property_lead(text, text, text, text) from public, anon, authenticated;
grant execute on function create_loan_lead(text, text, text, numeric, text, numeric, text, text) to anon;
grant execute on function create_property_lead(text, text, text, text) to anon;
