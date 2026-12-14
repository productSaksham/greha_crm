-- Lets the owner delete properties, property leads and loan leads (and a lead's history).
-- Run once in the Supabase SQL Editor, after 0001 to 0003.
-- Only your own shop's rows can be deleted. Photos, shortlists and deal stages could already be deleted.

create policy properties_delete on properties for delete to authenticated
  using (shop_id = my_shop_id() and is_owner());
create policy property_leads_delete on property_leads for delete to authenticated
  using (shop_id = my_shop_id() and is_owner());
create policy loan_leads_delete on loan_leads for delete to authenticated
  using (shop_id = my_shop_id() and is_owner());
-- A lead's history goes with the lead. There is still no way to edit history.
create policy activity_log_delete on activity_log for delete to authenticated
  using (shop_id = my_shop_id() and is_owner());
