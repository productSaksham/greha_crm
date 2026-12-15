-- Run this ONCE in the Supabase SQL Editor.
-- Every user you add under Authentication -> Users becomes a separate dealer:
-- they get their own shop, their own settings, and see only their own data.
-- (The very first user takes over the existing Greha shop and its data.)
-- Keep "Allow new users to sign up" OFF so only you can create logins.

-- Gives one user their own shop, owner membership and the standard statuses
create or replace function setup_dealer(uid uuid, mail text) returns void
language plpgsql security definer set search_path = public as $$
declare
  shop uuid;
begin
  if exists (select 1 from members where user_id = uid) then return; end if;

  -- The existing Greha shop goes to the first user, if nobody owns it yet
  select s.id into shop from shops s
   where not exists (select 1 from members m where m.shop_id = s.id)
   order by s.created_at limit 1;

  if shop is null then
    insert into shops (name) values (coalesce(split_part(mail, '@', 1), 'My shop')) returning id into shop;
    insert into statuses (shop_id, module, key, label, colour, sort_order, is_locked, is_closed)
    select shop, v.module, v.key, v.label, v.colour, v.ord, v.locked, v.closed from (values
      ('inventory',     'Available',     'Available',           'green',  1, true,  false),
      ('inventory',     'Sold / Rented', 'Sold / Rented',       'red',    2, true,  true),
      ('property_lead', 'New',            'New',                  'violet',  1, true,  false),
      ('property_lead', 'Visited',        'Property visited',     'teal',    2, false, false),
      ('property_lead', 'Confirmed',      'Confirmed',            'green',   3, true,  false),
      ('property_lead', 'Registry',       'Registry done',        'pink',    4, true,  false),
      ('property_lead', 'Commission',     'Commission received',  'blue',    5, true,  true),
      ('property_lead', 'Lost',           'Lost',                 'grey',    6, true,  true),
      ('loan_lead', 'New',        'New lead',            'violet', 1, true,  false),
      ('loan_lead', 'Contacted',  'Contacted',           'blue',   2, false, false),
      ('loan_lead', 'Docs',       'Documents collected', 'teal',   3, false, false),
      ('loan_lead', 'Login',      'Logged in',           'amber',  4, false, false),
      ('loan_lead', 'Sanction',   'Sanctioned',          'orange', 5, false, false),
      ('loan_lead', 'Disbursed',  'Disbursed',           'green',  6, false, false),
      ('loan_lead', 'Commission', 'Commission received', 'pink',   7, false, true),
      ('loan_lead', 'Lost',       'Lost',                'grey',   8, true,  true)
    ) as v(module, key, label, colour, ord, locked, closed);
  end if;

  insert into members (shop_id, user_id, email, role) values (shop, uid, mail, 'owner');
end
$$;

-- Nobody can call this from the app, only the database itself
revoke execute on function setup_dealer(uuid, text) from public, anon, authenticated;

create or replace function on_user_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform setup_dealer(new.id, new.email);
  return new;
end
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function on_user_created();

-- Set up the users you already created (oldest first)
select setup_dealer(id, email) from auth.users order by created_at;
