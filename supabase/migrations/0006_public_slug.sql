-- Gives every property a short random public code (6 letters and digits) for its share link:
--   https://greha.in/p/k3f9xa
-- It is never the id or a running number. Run once in the Supabase SQL Editor, after 0001 to 0005.

-- Makes an unused code. "security definer" lets it check ALL shops, not just yours, so two shops never get the same code.
create or replace function gen_public_slug() returns text
language plpgsql security definer set search_path = public as $$
declare
  chars text := 'abcdefghijklmnopqrstuvwxyz0123456789';
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(chars, 1 + floor(random() * 36)::int, 1);
    end loop;
    exit when not exists (select 1 from properties where public_slug = code);
  end loop;
  return code;
end $$;
revoke execute on function gen_public_slug() from public, anon, authenticated;

alter table properties add column public_slug text;

-- Existing properties get a code now, one by one
do $$
declare r record;
begin
  for r in select id from properties where public_slug is null loop
    update properties set public_slug = gen_public_slug() where id = r.id;
  end loop;
end $$;

alter table properties alter column public_slug set not null;
alter table properties add constraint properties_public_slug_key unique (public_slug);

-- New properties get a code automatically
create or replace function set_public_slug() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.public_slug is null then new.public_slug := gen_public_slug(); end if;
  return new;
end $$;
revoke execute on function set_public_slug() from public, anon, authenticated;

create trigger t_properties_slug before insert on properties for each row execute function set_public_slug();
