-- READ-ONLY: changes nothing. Run it in the Supabase SQL Editor.
-- Shows how many property leads sit in each status, and where each one would move.
select
  s.label as "Status now",
  s.key as "Internal key",
  count(l.id) as "Leads in it",
  case s.key
    when 'Contacted' then 'New'
    when 'Requirement' then 'New'
    when 'Shared' then 'New'
    when 'OnHold' then 'New'
    when 'Legal' then 'New'
    when 'VisitScheduled' then 'Property visited'
    when 'Visited' then 'Property visited'
    when 'Negotiation' then 'Property visited'
    when 'Confirmed' then 'Confirmed (same)'
    else 'Stays as it is'
  end as "Would move to"
from statuses s
left join property_leads l on l.status_id = s.id and l.deleted_at is null
where s.module = 'property_lead'
group by s.id, s.label, s.key, s.sort_order
order by s.sort_order;
