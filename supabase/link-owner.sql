-- Run LAST, after the login user exists (Authentication > Users).
-- Replace the email below with the email of the user you created, then Run.
-- This makes that user the active Owner of Greha.

insert into members (shop_id, user_id, full_name, email, role)
select (select id from shops where name = 'Greha'), u.id, 'Owner', u.email, 'owner'
from auth.users u
where u.email = 'YOUR-EMAIL-HERE';
