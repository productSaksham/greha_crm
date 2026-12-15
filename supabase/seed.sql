-- Greha starting data: the shop, localities and statuses. Run once, after 0001 to 0003.
-- The shop is created first, then every other row copies its id.

with s as (
  insert into shops (name) values ('Greha') returning id
),
loc as (
  insert into localities (shop_id, name, sort_order)
  select s.id, v.name, v.ord from s,
  (values ('Kanhaiya Nagar', 1), ('Tri Nagar', 2), ('Keshav Puram', 3), ('Shalimar Bagh', 4), ('Pitampura', 5)) as v(name, ord)
)
insert into statuses (shop_id, module, key, label, colour, sort_order, is_locked, is_closed)
select s.id, v.module, v.key, v.label, v.colour, v.ord, v.locked, v.closed from s,
(values
  ('inventory',     'Available',     'Available',           'green',  1, true,  false),
  ('inventory',     'Sold / Rented', 'Sold / Rented',       'red',    2, true,  true),
      ('property_lead', 'New',            'New',                  'violet',  1, true,  false),
      ('property_lead', 'Visited',        'Property visited',     'teal',    2, false, false),
      ('property_lead', 'Confirmed',      'Confirmed',            'green',   3, true,  false),
      ('property_lead', 'Registry',       'Registry done',        'pink',    4, true,  false),
      ('property_lead', 'Commission',     'Commission received',  'blue',    5, true,  true),
      ('property_lead', 'Lost',           'Lost',                 'grey',    6, true,  true),
      ('loan_lead', 'New',        'New lead',            'violet', 1, true,  false),
      ('loan_lead', 'Contacted',  'Contacted',           'blue',   2, false, false),
      ('loan_lead', 'Docs',       'Documents collected', 'teal',   3, false, false),
      ('loan_lead', 'Login',      'Logged in',           'amber',  4, false, false),
      ('loan_lead', 'Sanction',   'Sanctioned',          'orange', 5, false, false),
      ('loan_lead', 'Disbursed',  'Disbursed',           'green',  6, false, false),
      ('loan_lead', 'Commission', 'Commission received', 'pink',   7, false, true),
      ('loan_lead', 'Lost',       'Lost',                'grey',   8, true,  true)
) as v(module, key, label, colour, ord, locked, closed);
