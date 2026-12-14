# Test report: Supabase integration

Run on 14 Dec 2026 while the owner was away.

## What was tested automatically (all passed)

- Type check, lint and production build: clean.
- Data layer against an in-memory copy of the database that enforces the real rules from `supabase/migrations` (column names, not-null, allowed values, uuid format, unique keys, foreign keys, one-shop-only access). 69 checks, 0 failures:
  - Settings: localities add / rename / archive, custom statuses, locked statuses, custom fields, photo spots, saving twice causes no duplicates.
  - Properties: flat, house with floors, commercial rent, no locality, status change, custom fields, add / replace / remove photos (files in storage follow), cover photo.
  - Property leads: all requirement fields, empty budget, follow-up date, shortlist add/remove, status change, history and commission, deal stages with PDF and photo, edit and delete a stage.
  - Loan leads: add, status flow, commission, empty optional fields.
  - Isolation: a second dealer sees none of the first dealer's data and cannot write into their storage folder.
  - Stress: 60 properties with photos, 120 leads with shortlists, saved and re-saved twice with no duplicates or lost files. Odd text (quotes, emoji, Hindi, 20,000 characters) comes back exactly.
- Logged-out smoke test on the running app: every dashboard page redirects to /login, /login loads.
- No secret key and no owner-phone column name appear in any browser file.

## Bugs found and fixed

1. Settings > Fields > "Reset" also reset statuses on screen, but the database kept them, so they came back after refresh. Reset now only touches form inputs and photo spots.
2. Deal-stage PDF limit still said "prototype limit, 1.5 MB". Now 5 MB.
3. Saving with an expired login showed a confusing message. It now says to refresh and log in again.
4. Saving settings with zero localities is now guarded.

## NOT tested (needs your login, I do not have it)

I could not click through the real screens against the real database. Please tick these by hand:

- [ ] Log in, log out, log in again.
- [ ] Settings > Localities: add 3, refresh, still there.
- [ ] Add property (flat, sale) with 2 photos. Refresh. Photos and details are there.
- [ ] Edit that property: change price, remove a photo, add one. Refresh.
- [ ] Mark it Sold, then Available again.
- [ ] Add a house with 2 floors, and a commercial shop for rent.
- [ ] Add a lead. Open it. Matching properties appear. Shortlist one, remove it.
- [ ] Change lead status to Confirmed, add a deal stage with a PDF and a photo. Refresh.
- [ ] Mark Commission received with an amount. Refresh. Amount is kept.
- [ ] Add a loan lead and move it through Docs, Login, Sanction, Disbursed, Commission.
- [ ] Log in as a second user. Dashboard is empty. Their data does not mix with yours.
- [ ] Try a 10-photo property on your phone-quality pictures. Saving finishes in a few seconds.

## Known limits (not bugs)

- Photo links last 12 hours. A page left open longer shows broken photos until you refresh.
- Two devices open at once do not see each other's changes until refresh.
- Lead and loan "notes" are not stored (no such input exists in the forms).
- There is no delete button for properties, leads or loans yet.


---

## Round 2: delete + real-user journeys (14 Dec 2026)

### Added
- Delete button (with an "are you sure?" step) on every property, lead and loan lead.
  Deleting a property also removes its photos and takes it off every shortlist.
  Deleting a lead removes its history, deal stages and attached files.
- **One SQL file to run first: `supabase/migrations/0004_delete.sql`.** Until you run it, delete shows
  "Delete is not switched on in the database yet" instead of pretending to work.
- Friendly first-time screens ("No properties yet, add your first one") instead of "clear a filter".

### How it was tested
A copy of the real app was run with the database replaced by an in-memory stand-in that enforces
the real table rules, and driven in a real (headless) Chrome like a dealer would:

- Empty dashboard, add 3 localities, refresh.
- Add a flat for sale with photos, a flat for rent, a commercial shop; blocked when owner details missing.
- Add leads (buy and rent), see the right matches (and none when nobody fits), shortlist / un-shortlist.
- Lead journey: visited, remark, empty remark refused, confirmed, deal stage with PDF and photo,
  commission with amount (refused without an amount), reload keeps everything, edit the lead.
- Loan journey: new, documents, login, sanction, disbursed, commission, edit.
- Property edit (price, add photo), mark Sold/Rented (stops matching), filters, counts equal the database.
- Deletes: cancel keeps it, confirm removes it; lead with stages and files; shortlisted property; loan lead; reload brings nothing back.

Result: all steps pass (several first failures were mistakes in my test script, not the app).
Data-layer checks: 75 of 76 pass; the one miss is a test expectation (nothing left to delete from storage in that step).

### Real problems found and fixed
1. Detail and edit pages read the URL outside a loading boundary (a Next.js 16 dev error on every record page). Fixed on all 6 pages.
2. Fields "Reset" no longer touches statuses (round 1).
3. Empty-state wording for new dealers.

### Still not tested
Real Supabase and real login (no credentials), real image loading from private storage (test photos are placeholders),
phone-sized screens, very slow networks.
