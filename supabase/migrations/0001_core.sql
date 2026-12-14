-- Greha 0001: shops, members, helper functions, localities, statuses, form settings.
-- Run this whole file in Supabase > SQL Editor > New query > Run.

-- Keeps updated_at current on every edit
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- shops ----------
create table shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- members: links a login (Supabase user) to a shop ----------
create table members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id),
  user_id uuid not null unique references auth.users(id),
  full_name text,
  phone text,
  email text,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index members_shop_idx on members(shop_id);

-- ---------- helpers: based on the logged-in user's ACTIVE member row ----------
create or replace function my_shop_id() returns uuid
language sql stable security definer set search_path = public as $$
  select shop_id from members where user_id = auth.uid() and is_active limit 1
$$;

create or replace function is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and is_active and role = 'owner')
$$;

-- ---------- localities ----------
create table localities (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index localities_shop_idx on localities(shop_id);

-- ---------- statuses (one list per module) ----------
-- "key" is the stable name the app relies on (for example Available). Colours are the 9 hues.
create table statuses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  module text not null check (module in ('inventory', 'property_lead', 'loan_lead')),
  key text not null,
  label text not null,
  colour text not null default 'grey'
    check (colour in ('grey', 'blue', 'green', 'amber', 'orange', 'red', 'violet', 'teal', 'pink')),
  sort_order int not null default 0,
  is_locked boolean not null default false,
  is_closed boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, module, key),
  -- a locked status can be renamed and recoloured but never switched off
  check (not (is_locked and not is_active))
);
create index statuses_shop_idx on statuses(shop_id);

-- ---------- form settings: fields, options and photo spots per module ----------
-- No row means "use the built-in defaults".
create table form_settings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  module text not null check (module in ('inventory', 'property_lead', 'loan_lead')),
  fields jsonb not null default '[]',
  photo_spots jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, module)
);

-- updated_at triggers
create trigger t_shops before update on shops for each row execute function set_updated_at();
create trigger t_members before update on members for each row execute function set_updated_at();
create trigger t_localities before update on localities for each row execute function set_updated_at();
create trigger t_statuses before update on statuses for each row execute function set_updated_at();
create trigger t_form_settings before update on form_settings for each row execute function set_updated_at();

-- ---------- Row Level Security ----------
alter table shops enable row level security;
alter table members enable row level security;
alter table localities enable row level security;
alter table statuses enable row level security;
alter table form_settings enable row level security;

-- Everyone sees only their own shop. Nothing is ever hard-deleted from these tables.
create policy shops_read on shops for select to authenticated using (id = my_shop_id());
create policy shops_update on shops for update to authenticated using (id = my_shop_id() and is_owner()) with check (id = my_shop_id());

create policy members_read on members for select to authenticated using (shop_id = my_shop_id());
create policy members_insert on members for insert to authenticated with check (shop_id = my_shop_id() and is_owner());
create policy members_update on members for update to authenticated using (shop_id = my_shop_id() and is_owner()) with check (shop_id = my_shop_id());

create policy localities_read on localities for select to authenticated using (shop_id = my_shop_id());
create policy localities_insert on localities for insert to authenticated with check (shop_id = my_shop_id() and is_owner());
create policy localities_update on localities for update to authenticated using (shop_id = my_shop_id() and is_owner()) with check (shop_id = my_shop_id());

create policy statuses_read on statuses for select to authenticated using (shop_id = my_shop_id());
create policy statuses_insert on statuses for insert to authenticated with check (shop_id = my_shop_id() and is_owner());
create policy statuses_update on statuses for update to authenticated using (shop_id = my_shop_id() and is_owner()) with check (shop_id = my_shop_id());

create policy form_settings_read on form_settings for select to authenticated using (shop_id = my_shop_id());
create policy form_settings_insert on form_settings for insert to authenticated with check (shop_id = my_shop_id() and is_owner());
create policy form_settings_update on form_settings for update to authenticated using (shop_id = my_shop_id() and is_owner()) with check (shop_id = my_shop_id());
