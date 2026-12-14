-- Greha 0002: properties, leads, loan leads, activity, deal stages, photos and attachments.
-- Run after 0001. Owner names and phones live only in "properties": a public website must
-- read through a separate view that leaves those columns out (built in Phase 7).

-- ---------- properties (inventory) ----------
create table properties (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  category text not null check (category in ('Residential', 'Commercial')),
  listing text not null check (listing in ('Sale', 'Rent')),
  property_type text not null,
  bhk smallint,
  bathrooms smallint,
  floor_number smallint,
  total_floors smallint,
  house_floor_count smallint,
  floors jsonb,                       -- houses: layout of each floor
  area numeric,
  area_unit text not null default 'sqft',
  furnishing text,
  parking smallint,
  locality_id uuid references localities(id),
  price numeric,                      -- lakh for sale, rupees per month for rent
  owner_name text not null,           -- PRIVATE: never sent to the public website
  owner_phone text not null,          -- PRIVATE
  status_id uuid not null references statuses(id),
  availability text,
  available_from date,
  custom jsonb not null default '{}', -- your own extra fields
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index properties_shop_idx on properties(shop_id);
create index properties_status_idx on properties(status_id);

create table property_photos (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  property_id uuid not null references properties(id),
  slot_key text not null,             -- a photo spot (bed1, r_kitchen...) or x0, x1... for extras
  storage_path text not null,
  is_cover boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (property_id, slot_key)
);
create index property_photos_shop_idx on property_photos(shop_id);

-- ---------- property leads (buyers and renters) ----------
create table property_leads (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  name text not null,
  phone text not null,
  category text not null check (category in ('Residential', 'Commercial')),
  intent text not null check (intent in ('Buy', 'Rent in')),
  bhks smallint[] not null default '{}',
  property_types text[] not null default '{}',
  min_area numeric not null default 0,
  area_unit text not null default 'sqft',
  budget_min numeric not null default 0,
  budget_max numeric not null default 0,
  locality_ids uuid[] not null default '{}',
  floor_pref text not null default 'Any',
  needs_parking boolean not null default false,
  status_id uuid not null references statuses(id),
  follow_up date,
  custom jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index property_leads_shop_idx on property_leads(shop_id);

create table lead_shortlist (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  lead_id uuid not null references property_leads(id),
  property_id uuid not null references properties(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lead_id, property_id)
);
create index lead_shortlist_shop_idx on lead_shortlist(shop_id);

-- ---------- loan leads ----------
create table loan_leads (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  name text not null,
  phone text not null,
  loan_type text not null,
  amount_lakh numeric,
  employment text,
  monthly_income numeric,
  pincode text,
  location text,
  status_id uuid not null references statuses(id),
  custom jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index loan_leads_shop_idx on loan_leads(shop_id);

-- ---------- activity history (permanent: no edits, no deletes) ----------
create table activity_log (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  property_lead_id uuid references property_leads(id),
  loan_lead_id uuid references loan_leads(id),
  entry_type text not null check (entry_type in ('remark', 'status')),
  from_status_id uuid references statuses(id),
  to_status_id uuid references statuses(id),
  remark text not null default '',
  commission_amount numeric not null default 0,   -- owner only
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- belongs to exactly one lead
  check ((property_lead_id is not null)::int + (loan_lead_id is not null)::int = 1)
);
create index activity_log_shop_idx on activity_log(shop_id);
create index activity_log_pl_idx on activity_log(property_lead_id);
create index activity_log_ll_idx on activity_log(loan_lead_id);

-- ---------- deal stages and their photo / PDF attachments ----------
create table deal_stages (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  lead_id uuid not null references property_leads(id),
  title text not null,
  description text not null default '',
  stage_date date not null default current_date,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deal_stages_shop_idx on deal_stages(shop_id);

create table stage_files (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default my_shop_id() references shops(id),
  stage_id uuid not null references deal_stages(id),
  file_name text not null,
  file_type text not null check (file_type in ('image', 'pdf')),
  storage_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index stage_files_shop_idx on stage_files(shop_id);

-- updated_at triggers
create trigger t_properties before update on properties for each row execute function set_updated_at();
create trigger t_property_photos before update on property_photos for each row execute function set_updated_at();
create trigger t_property_leads before update on property_leads for each row execute function set_updated_at();
create trigger t_lead_shortlist before update on lead_shortlist for each row execute function set_updated_at();
create trigger t_loan_leads before update on loan_leads for each row execute function set_updated_at();
create trigger t_activity_log before update on activity_log for each row execute function set_updated_at();
create trigger t_deal_stages before update on deal_stages for each row execute function set_updated_at();
create trigger t_stage_files before update on stage_files for each row execute function set_updated_at();

-- ---------- Row Level Security ----------
alter table properties enable row level security;
alter table property_photos enable row level security;
alter table property_leads enable row level security;
alter table lead_shortlist enable row level security;
alter table loan_leads enable row level security;
alter table activity_log enable row level security;
alter table deal_stages enable row level security;
alter table stage_files enable row level security;

-- Read, add and edit: your own shop only. Delete: only things that are not history
-- (photos, shortlist entries, deal stages and their files).
do $$
declare t text;
begin
  foreach t in array array['properties','property_photos','property_leads','lead_shortlist','loan_leads','activity_log','deal_stages','stage_files']
  loop
    execute format('create policy %I on %I for select to authenticated using (shop_id = my_shop_id())', t || '_read', t);
    execute format('create policy %I on %I for insert to authenticated with check (shop_id = my_shop_id())', t || '_insert', t);
  end loop;
  -- activity_log is permanent: no update policy at all
  foreach t in array array['properties','property_photos','property_leads','lead_shortlist','loan_leads','deal_stages','stage_files']
  loop
    execute format('create policy %I on %I for update to authenticated using (shop_id = my_shop_id()) with check (shop_id = my_shop_id())', t || '_update', t);
  end loop;
  foreach t in array array['property_photos','lead_shortlist','deal_stages','stage_files']
  loop
    execute format('create policy %I on %I for delete to authenticated using (shop_id = my_shop_id())', t || '_delete', t);
  end loop;
end $$;
