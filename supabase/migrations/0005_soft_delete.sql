-- Soft delete: a deleted property or lead is hidden everywhere but kept in the database.
-- Run once in the Supabase SQL Editor, after 0001 to 0004.
-- Run this BEFORE using the new app version, because the app now reads this column.

alter table properties    add column deleted_at timestamptz;
alter table property_leads add column deleted_at timestamptz;
alter table loan_leads    add column deleted_at timestamptz;

create index properties_live_idx     on properties(shop_id)     where deleted_at is null;
create index property_leads_live_idx on property_leads(shop_id) where deleted_at is null;
create index loan_leads_live_idx     on loan_leads(shop_id)     where deleted_at is null;
