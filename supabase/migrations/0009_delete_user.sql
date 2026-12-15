-- Greha 0009: lets you delete a login in Supabase > Authentication > Users.
-- Before this, the "members" row pointed at the login and blocked the delete.
-- Now deleting a login also removes its members row. Leads, properties and loans stay.
-- Run this whole file in Supabase > SQL Editor > New query > Run.

alter table members drop constraint if exists members_user_id_fkey;
alter table members
  add constraint members_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;
