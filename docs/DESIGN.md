# Greha design tokens

All tokens live in `src/app/globals.css` (`@theme static`). Change a value there and the whole app updates. Never write raw hex codes in components. Review everything at **http://localhost:3000/design** (local only).

| Token | Value | Use it for |
|---|---|---|
| `text-text-primary` | #1C1023 | Headings, main text |
| `text-text-secondary` | #2D292F | Body text, labels |
| `text-text-tertiary` | #615D64 | Hints, meta, muted text |
| `text-text-placeholder` | #A8A2AE | Input placeholders |
| `brand-purple` | #220135 | Logo, selected nav item, key accents |
| `brand-coral` / `-hover` | #EB493A / #D93A2B | Primary actions only |
| `surface-sidebar` | #F8F8F8 | Sidebar, table row hover |
| `surface-soft` | #F1F1F1 | Secondary button, soft fills, switches off |
| `surface-hover` | #E8E8E8 | Secondary button hover |
| `divider` | #EDEDED | Hairlines, card and table borders |
| `field` | #E1E1E1 | Input and select borders |
| `status-{hue}-bg/border/text/dot` | 9 hues | Status badges ONLY (grey, blue, green, amber, orange, red, violet, teal, pink) |

Class names look like `text-text-primary`, `bg-surface-soft`, `border-divider`, `border-field`.

## Type
Class names start with `type-` (not `text-`) on purpose: the class-merging helper used by shadcn mistook `text-small` for a text colour and silently deleted the real colour or size.

`type-title` 24px semibold (page title), `type-section` 15px semibold, `type-body` 14px, `type-small` 13px, `type-tiny` 12px. Font: Inter. Light mode only.

## Shape
`rounded-control` 8px (buttons, inputs), `rounded-card` 12px, `rounded-table` 10px. Hairline 1px borders. Soft shadows only on the selected nav chip (`shadow-chip`) and menus (`shadow-menu`).

## Sidebar
`px 14px, top 22px, bottom 18px`, 22px between blocks. Section labels 11.5px medium, 30px above the second label (32px visual gap after the item above). Items 13.5px medium, padding 7px 9px, 8px radius, 10px icon gap, 2px between items. Selected: white, 1px `divider` border, `shadow-chip`, `brand-purple` semibold.

## Buttons
- **Primary** (`<Button>`): coral, white, 14px semibold, 40px tall, 8px radius.
- **Secondary** (`variant="secondary"`): #F1F1F1, no border, 14px medium.
- **Small** (`size="sm"`): 32px tall, 13px text.
- **Quiet** (`variant="ghost"`): text only.

## Status badges
Use `<StatusBadge hue="green" label="Available" />`. Nothing else may use the status colours.
