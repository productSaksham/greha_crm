# Greha (greha.in)

A web app for a property dealer and home loan DSA business in Kanhaiya Nagar, Delhi.

**Stage 1:** a private dashboard (CRM) for the owner and staff.
**Stage 2:** a public website (greha.in) that shows inventory and takes home loan enquiries.

## What the dashboard will do
- **Inventory:** properties for sale or rent. Residential (flat, builder floor, independent house) and commercial (shop). Photos, price, owner name and phone, status.
- **Property leads:** buyers and renters, automatically matched to inventory.
- **Loan leads:** home loan, balance transfer, loan against property.
- **History:** status changes with remarks, a permanent activity log, commission amount, deal stages with photo/PDF attachments.
- **WhatsApp:** a "Share on WhatsApp" button on each property.
- **Settings:** rename fields, edit dropdown options, edit statuses (with colours) and localities.
- **Roles:** Owner sees everything including commission. Staff cannot see commission.

## Tech stack
Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui, Supabase (Postgres database, login, file storage), Vercel for hosting later. Package manager: npm.

## Non-negotiable rules
1. Every database table has a `shop_id` (so more shops can be added later).
2. Row Level Security is ON for every table. Owner names and phone numbers must never reach the public website.
3. Secrets live only in `.env.local` (never committed). `.env.example` has the names with empty values.
4. TypeScript strict mode. Small, readable files. Short, simple comments.
5. Never delete or overwrite the owner's files without asking. Ask before installing anything big.
6. After every step: What I did / How you can check it / What comes next.
7. If something fails, explain it simply and fix it.
8. Work one phase at a time. Stop at the end of each phase and wait for "go".

## Design system
- Font: Inter. Light mode only.
- Text: primary #1C1023, secondary #2D292F, tertiary #615D64, faint #A8A2AE
- Brand: purple #220135, coral #EB493A (hover #D93A2B)
- Greys: sidebar #F8F8F8, soft fill #F1F1F1, hover #E8E8E8, lines #EDEDED, borders #E1E1E1
- Primary button: coral, white text, 14px semibold, 40px tall, 8px radius
- Secondary button: #F1F1F1 fill, no border, text #2D292F, 14px medium
- Sidebar: grey, sections "Properties" (Inventory) then "Leads" (Property, Loan). Selected item = white chip, thin #EDEDED border, soft shadow, purple semibold label and icon.
- Clean, minimal, hairline borders, lots of white space.
- Tokens live in `src/app/globals.css`.

## Phases
See `docs/PHASES.md`.
