-- Greha 0014: every property is on the website by default.
-- Run after 0013. Run the whole file in Supabase > SQL Editor > New query > Run.
-- A property is shown when it is Available and not deleted. The owner can still switch one OFF
-- with "Show on website". Owner name and phone are never shown.

-- New properties start ON. Staff may add properties (only changing the switch stays owner-only).
alter table properties alter column show_on_website set default true;

create or replace function properties_publish() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.show_on_website is distinct from old.show_on_website then
    if auth.uid() is not null and not is_owner() then
      raise exception 'Only the owner can change "Show on website".';
    end if;
  end if;
  if new.show_on_website and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;

-- Everything that exists now goes on too
update properties set show_on_website = true where not show_on_website and deleted_at is null;
