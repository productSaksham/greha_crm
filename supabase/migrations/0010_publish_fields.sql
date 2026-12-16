-- Greha 0010: "Show on website" for properties.
-- Run after 0009. Run the whole file in Supabase > SQL Editor > New query > Run.
-- The short link code (public_slug) already exists from 0006 and never changes, so it is not touched here.

alter table properties
  add column show_on_website boolean not null default false,
  add column published_at timestamptz;

-- Sets the first publish date, and lets only the owner switch a property on or off.
-- (auth.uid() is empty in the SQL Editor, so you can still fix things by hand there.)
create or replace function properties_publish() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.show_on_website and auth.uid() is not null and not is_owner() then
      raise exception 'Only the owner can show a property on the website.';
    end if;
  elsif new.show_on_website is distinct from old.show_on_website then
    if auth.uid() is not null and not is_owner() then
      raise exception 'Only the owner can change "Show on website".';
    end if;
  end if;
  -- Only the very first time it is switched on
  if new.show_on_website and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;

create trigger t_properties_publish before insert or update on properties
  for each row execute function properties_publish();
