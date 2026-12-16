-- Greha 0011: the safe public list of properties for the website, and what a visitor may touch.
-- Run after 0010. Run the whole file in Supabase > SQL Editor > New query > Run.

-- ---------- which shop the public website shows (one row) ----------
-- Visitors cannot read this table. Only the view and the two lead functions use it.
create table website_shop (
  only_row boolean primary key default true check (only_row),
  shop_id uuid not null references shops(id)
);
alter table website_shop enable row level security;
-- Starts as your oldest shop, which is the Greha shop. Check it with:  select * from website_shop;
insert into website_shop (shop_id) select id from shops order by created_at limit 1;

-- ---------- copies of photos made for the website ----------
-- The original photos stay in the private bucket. These are resized copies in the public bucket.
create table website_photos (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  property_id uuid not null references properties(id) on delete cascade,
  source_path text not null,          -- the private original this copy was made from
  file_path text not null,            -- the copy in the public bucket (random name)
  url text not null,                  -- the public link of the copy
  slot_key text not null,             -- photo spot name, for example r_kitchen
  is_cover boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (property_id, source_path)
);
create index website_photos_property_idx on website_photos(property_id);
alter table website_photos enable row level security;
create policy website_photos_read   on website_photos for select to authenticated using (shop_id = my_shop_id());
create policy website_photos_insert on website_photos for insert to authenticated with check (shop_id = my_shop_id());
create policy website_photos_update on website_photos for update to authenticated using (shop_id = my_shop_id()) with check (shop_id = my_shop_id());
create policy website_photos_delete on website_photos for delete to authenticated using (shop_id = my_shop_id());

-- ---------- the published properties (inside use only: keeps the shop and property ids) ----------
create view public_properties_base as
select
  p.id, p.shop_id, p.public_slug, p.listing, p.category, p.property_type, p.bhk, p.bathrooms,
  l.name as locality,
  p.custom->>'society' as society,
  p.custom->>'landmark' as landmark,
  p.area, p.area_unit, p.floor_number, p.total_floors, p.furnishing, p.parking,
  p.custom->>'facing' as facing,
  p.custom->>'age' as age,
  p.price,
  (p.custom->>'priceNeg') = 'yes' as negotiable,
  case when p.custom->>'deposit' ~ '^[0-9]+(\.[0-9]+)?$' then (p.custom->>'deposit')::numeric end as deposit,
  p.availability, p.available_from,
  p.custom->'amenities' as amenities,
  p.custom->>'about' as about,
  coalesce((
    select jsonb_agg(jsonb_build_object('spot', w.slot_key, 'url', w.url) order by w.is_cover desc, w.sort_order)
    from website_photos w where w.property_id = p.id
  ), '[]'::jsonb) as photos
from properties p
join statuses st on st.id = p.status_id and st.module = 'inventory' and st.key = 'Available'
left join localities l on l.id = p.locality_id
where p.show_on_website
  and p.deleted_at is null
  and p.shop_id = (select shop_id from website_shop limit 1);

-- ---------- what the website may read: safe fields only ----------
-- NEVER add: owner name or phone, notes, custom (the whole column), commission, documents, leads.
create view public_properties as
select
  public_slug, listing, category, property_type as type, bhk, bathrooms, locality, society, landmark,
  area, area_unit, floor_number as floor, total_floors, furnishing, parking, facing, age,
  price, negotiable, deposit, availability, available_from, amenities, about, photos
from public_properties_base;

-- ---------- visitors: this view and nothing else ----------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
grant select on public_properties to anon;
-- The inside view and the setting are not for the dashboard or visitors either
revoke all on public_properties_base from anon, authenticated;
revoke all on website_shop from anon, authenticated;
