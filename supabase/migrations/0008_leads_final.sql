-- Final lead pipelines, commission fields and one documents table for both lead types.
-- Run once in the Supabase SQL Editor, after 0001 to 0007. Run it BEFORE using the new app version.
-- Nothing is deleted. Old history rows keep their original text.

-- ---------- 1. Property leads go back to six statuses ----------
-- Remove: Contacted, Requirement, Shared, VisitScheduled, Negotiation, OnHold, Legal.
-- First move every lead out of a status that is going away.
update property_leads l set status_id = n.id
from statuses o, statuses n
where l.status_id = o.id and o.module = 'property_lead'
  and n.shop_id = o.shop_id and n.module = 'property_lead'
  and ((o.key in ('Contacted', 'Requirement', 'Shared', 'OnHold', 'Legal') and n.key = 'New')
    or (o.key in ('VisitScheduled', 'Negotiation') and n.key = 'Visited'));

-- The old statuses are archived (kept, so the history can still name them), never deleted
update statuses set is_active = false, sort_order = 90 + sort_order
where module = 'property_lead' and key in ('Contacted', 'Requirement', 'Shared', 'VisitScheduled', 'Negotiation', 'OnHold', 'Legal');

insert into statuses (shop_id, module, key, label, colour, sort_order, is_locked, is_closed, is_active)
select s.id, 'property_lead', v.key, v.label, v.colour, v.ord, v.locked, v.closed, true
from shops s
cross join (values
  ('New',        'New',                 'violet', 1, true,  false),
  ('Visited',    'Property visited',    'teal',   2, false, false),
  ('Confirmed',  'Confirmed',           'green',  3, true,  false),
  ('Registry',   'Registry done',       'pink',   4, true,  false),
  ('Commission', 'Commission received', 'blue',   5, true,  true),
  ('Lost',       'Lost',                'grey',   6, true,  true)
) as v(key, label, colour, ord, locked, closed)
on conflict (shop_id, module, key) do update
  set label = excluded.label, colour = excluded.colour, sort_order = excluded.sort_order,
      is_locked = excluded.is_locked, is_closed = excluded.is_closed, is_active = true;

-- ---------- 2. Loan leads: new names and "Contacted" ----------
insert into statuses (shop_id, module, key, label, colour, sort_order, is_locked, is_closed, is_active)
select s.id, 'loan_lead', v.key, v.label, v.colour, v.ord, v.locked, v.closed, true
from shops s
cross join (values
  ('New',        'New lead',            'violet', 1, true,  false),
  ('Contacted',  'Contacted',           'blue',   2, false, false),
  ('Docs',       'Documents collected', 'teal',   3, false, false),
  ('Login',      'Logged in',           'amber',  4, false, false),
  ('Sanction',   'Sanctioned',          'orange', 5, false, false),
  ('Disbursed',  'Disbursed',           'green',  6, false, false),
  ('Commission', 'Commission received', 'pink',   7, false, true),
  ('Lost',       'Lost',                'grey',   8, true,  true)
) as v(key, label, colour, ord, locked, closed)
on conflict (shop_id, module, key) do update
  set label = excluded.label, colour = excluded.colour, sort_order = excluded.sort_order,
      is_locked = excluded.is_locked, is_closed = excluded.is_closed, is_active = true;

-- ---------- 3. Money as whole rupees, and the total on property leads ----------
alter table property_leads
  alter column commission_buyer  type bigint using round(commission_buyer),
  alter column commission_seller type bigint using round(commission_seller),
  alter column deal_value        type bigint using round(deal_value),
  alter column received_amount   type bigint using round(received_amount),
  add column if not exists total_commission bigint check (total_commission >= 0);
update property_leads set total_commission = coalesce(commission_buyer, 0) + coalesce(commission_seller, 0)
where commission_from is not null and total_commission is null;

-- ---------- 4. Loan lead money ----------
alter table loan_leads
  add column if not exists disbursed_amount bigint check (disbursed_amount >= 0),
  add column if not exists disbursed_date   date,
  add column if not exists commission_amount bigint check (commission_amount >= 0),
  add column if not exists received_amount  bigint check (received_amount >= 0),
  add column if not exists received_date    date,
  add column if not exists payment_mode     text check (payment_mode in ('UPI', 'Bank transfer', 'Cheque', 'Cash'));

-- Loans that already had "Commission received": carry the old amount over
update loan_leads l set received_amount = x.total, received_date = x.last_day
from (
  select a.loan_lead_id as id, round(sum(a.commission_amount)) as total, max(a.created_at)::date as last_day
  from activity_log a
  where a.loan_lead_id is not null and a.commission_amount > 0
  group by a.loan_lead_id
) x
where l.id = x.id and l.received_amount is null;

-- ---------- 5. One documents table for property and loan leads ----------
alter table lead_documents drop constraint if exists lead_documents_lead_id_fkey;
alter table lead_documents drop constraint if exists lead_documents_stage_check;
alter table lead_documents drop constraint if exists lead_documents_file_type_check;
alter table lead_documents
  add column if not exists lead_type text not null default 'property' check (lead_type in ('property', 'loan')),
  add column if not exists mime_type text not null default 'application/pdf',
  add column if not exists uploaded_by uuid default auth.uid(),
  add column if not exists deleted_at timestamptz;
update lead_documents set mime_type = case when file_type = 'pdf' then 'application/pdf' else 'image/jpeg' end
where mime_type = 'application/pdf' and file_type = 'image';
alter table lead_documents drop column if exists file_type;
alter table lead_documents rename column storage_path to file_path;
alter table lead_documents rename column file_size to size;
alter table lead_documents rename column created_at to uploaded_at;
-- Stage names are now: Confirmed, Registry done, Disbursed, Commission received, Added later
update lead_documents set stage = 'Confirmed' where stage = 'Deal confirmed';
alter table lead_documents add constraint lead_documents_stage_check
  check (stage in ('Confirmed', 'Registry done', 'Disbursed', 'Commission received', 'Added later'));
alter table lead_documents add constraint lead_documents_mime_check
  check (mime_type in ('application/pdf', 'image/jpeg', 'image/png'));
