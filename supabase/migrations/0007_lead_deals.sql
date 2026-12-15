-- Property lead pipeline, deal money and documents.
-- Run once in the Supabase SQL Editor, after 0001 to 0006. Run it BEFORE using the new app version.
-- Nothing is deleted. Old leads keep their status (renamed where needed).

-- ---------- 1. The new status list (for every shop) ----------
-- Main path, then the "side" statuses. Old keys keep working:
--   Visited -> "Site visit done", Confirmed -> "Deal confirmed", Commission -> "Commission received"
insert into statuses (shop_id, module, key, label, colour, sort_order, is_locked, is_closed, is_active)
select s.id, 'property_lead', v.key, v.label, v.colour, v.ord, v.locked, v.closed, true
from shops s
cross join (values
  ('New',            'New lead',              'violet',  1, true,  false),
  ('Contacted',      'Contacted',             'blue',    2, false, false),
  ('Requirement',    'Requirement captured',  'teal',    3, false, false),
  ('Shared',         'Properties shared',     'violet',  4, false, false),
  ('VisitScheduled', 'Site visit scheduled',  'amber',   5, false, false),
  ('Visited',        'Site visit done',       'teal',    6, false, false),
  ('Negotiation',    'Negotiation',           'orange',  7, false, false),
  ('Confirmed',      'Deal confirmed',        'green',   8, true,  false),
  ('Registry',       'Registry done',         'pink',    9, true,  false),
  ('Commission',     'Commission received',   'blue',   10, true,  true),
  ('OnHold',         'On hold',               'amber',  11, false, false),
  ('Lost',           'Lost',                  'grey',   12, true,  true),
  ('Legal',          'Legal notice sent',     'red',    13, false, false)
) as v(key, label, colour, ord, locked, closed)
on conflict (shop_id, module, key) do update
  set label = excluded.label, colour = excluded.colour, sort_order = excluded.sort_order,
      is_locked = excluded.is_locked, is_closed = excluded.is_closed, is_active = true;

-- ---------- 2. Deal money and the "lost" reason, on the lead itself ----------
alter table property_leads
  add column commission_from   text check (commission_from in ('Buyer', 'Seller', 'Both')),
  add column commission_buyer  numeric check (commission_buyer >= 0),
  add column commission_seller numeric check (commission_seller >= 0),
  add column deal_value        numeric check (deal_value >= 0),
  add column registry_date     date,
  add column received_amount   numeric check (received_amount >= 0),
  add column received_date     date,
  add column payment_mode      text check (payment_mode in ('UPI', 'Bank transfer', 'Cheque', 'Cash')),
  add column lost_reason       text,
  add column lost_note         text;

-- Leads that already had "Commission received": carry the old amount over
update property_leads l set
  received_amount = x.total,
  received_date   = x.last_day
from (
  select a.property_lead_id as id, sum(a.commission_amount) as total, max(a.created_at)::date as last_day
  from activity_log a
  where a.property_lead_id is not null and a.commission_amount > 0
  group by a.property_lead_id
) x
where l.id = x.id and l.received_amount is null;

-- ---------- 3. Documents of a lead ----------
create table lead_documents (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  lead_id uuid not null references property_leads(id),
  title text not null,
  stage text not null default 'Added later'
    check (stage in ('Deal confirmed', 'Registry done', 'Commission received', 'Added later')),
  file_name text not null,
  file_type text not null check (file_type in ('image', 'pdf')),
  file_size int not null default 0,
  storage_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lead_documents_shop_idx on lead_documents(shop_id);
create index lead_documents_lead_idx on lead_documents(lead_id);
create trigger t_lead_documents before update on lead_documents for each row execute function set_updated_at();

alter table lead_documents enable row level security;
create policy lead_documents_read   on lead_documents for select to authenticated using (shop_id = my_shop_id());
create policy lead_documents_insert on lead_documents for insert to authenticated with check (shop_id = my_shop_id());
create policy lead_documents_update on lead_documents for update to authenticated using (shop_id = my_shop_id()) with check (shop_id = my_shop_id());
create policy lead_documents_delete on lead_documents for delete to authenticated using (shop_id = my_shop_id());
