import { notFound } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { STATUS_HUES } from "@/lib/status-hues"
import { Bed, Eye, Layers, Repeat, Trash2 } from "lucide-react"
import { DataTile, GlanceTile, TileGrid } from "@/components/common/data-tile"
import { RowActionsMenu } from "@/components/common/row-actions-menu"
import { WhatsAppIcon } from "@/components/common/whatsapp-icon"

// Design review page. Only works on your own computer, never online.
const TEXT_TOKENS = [
  ["text-primary", "bg-text-primary", "#1C1023"],
  ["text-secondary", "bg-text-secondary", "#2D292F"],
  ["text-tertiary", "bg-text-tertiary", "#615D64"],
  ["text-placeholder", "bg-text-placeholder", "#A8A2AE"],
]
const BRAND_TOKENS = [
  ["brand-purple", "bg-brand-purple", "#220135"],
  ["brand-coral", "bg-brand-coral", "#EB493A"],
  ["brand-coral-hover", "bg-brand-coral-hover", "#D93A2B"],
]
const SURFACE_TOKENS = [
  ["surface-sidebar", "bg-surface-sidebar", "#F8F8F8"],
  ["surface-soft", "bg-surface-soft", "#F1F1F1"],
  ["surface-hover", "bg-surface-hover", "#E8E8E8"],
  ["divider", "bg-divider", "#EDEDED"],
  ["field", "bg-field", "#E1E1E1"],
]

function Swatches({ items }: { items: string[][] }) {
  return (
    <div className="flex flex-wrap gap-4">
      {items.map(([name, cls, hex]) => (
        <div key={name} className="w-36">
          <div className={`h-14 rounded-control border border-divider ${cls}`} />
          <p className="mt-2 type-small font-medium text-text-primary">{name}</p>
          <p className="type-tiny text-text-tertiary">{hex}</p>
        </div>
      ))}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-divider py-8">
      <h2 className="mb-5 type-section text-text-primary">{title}</h2>
      {children}
    </section>
  )
}

export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound()

  return (
    <main className="mx-auto max-w-4xl px-8 py-12">
      <h1 className="type-title text-text-primary">Design review</h1>
      <p className="mt-1 mb-8 type-small text-text-tertiary">
        Every colour and style used in Greha. Local only. Edit values in src/app/globals.css.
      </p>

      <Section title="Text colours">
        <Swatches items={TEXT_TOKENS} />
      </Section>
      <Section title="Brand colours">
        <Swatches items={BRAND_TOKENS} />
      </Section>
      <Section title="Surfaces and lines">
        <Swatches items={SURFACE_TOKENS} />
      </Section>

      <Section title="Text styles">
        <div className="space-y-3">
          <p className="type-title text-text-primary">Page title, 24px semibold</p>
          <p className="type-section text-text-primary">Section title, 15px semibold</p>
          <p className="type-body text-text-secondary">Body text, 14px. Used for most of the app.</p>
          <p className="type-small text-text-secondary">Small text, 13px. Labels and table cells.</p>
          <p className="type-tiny text-text-tertiary">Tiny text, 12px. Hints and meta.</p>
          <p className="type-body text-text-tertiary">Muted text for hints and meta (text-tertiary)</p>
          <p className="type-body text-text-placeholder">Placeholder text colour (text-placeholder)</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Quiet text</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Primary small</Button>
            <Button size="sm" variant="secondary">Secondary small</Button>
            <Button size="sm" variant="ghost">Quiet small</Button>
          </div>
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid max-w-md gap-4">
          <div>
            <label className="mb-1.5 block type-small text-text-tertiary">Owner name</label>
            <Input placeholder="For example, Rakesh Gupta" />
          </div>
          <div>
            <label className="mb-1.5 block type-small text-text-tertiary">Locality</label>
            <Select defaultValue="Kanhaiya Nagar">
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Kanhaiya Nagar">Kanhaiya Nagar</SelectItem>
                <SelectItem value="Tri Nagar">Tri Nagar</SelectItem>
                <SelectItem value="Pitampura">Pitampura</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block type-small text-text-tertiary">Disabled</label>
            <Input disabled defaultValue="Cannot edit" />
          </div>
        </div>
      </Section>

      <Section title="Status badges (the only place these colours appear)">
        <div className="flex flex-wrap gap-3">
          {STATUS_HUES.map((h) => (
            <StatusBadge key={h} hue={h} label={h[0].toUpperCase() + h.slice(1)} />
          ))}
        </div>
      </Section>

      <Section title="Table row">
        <div className="overflow-hidden rounded-table border border-divider">
          <table className="w-full type-small">
            <thead>
              <tr className="border-b border-divider text-left type-tiny font-medium text-text-tertiary">
                <th className="px-4 py-3">Property</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Locality</th>
                <th className="px-4 py-3">Price</th>
              </tr>
            </thead>
            <tbody>
              <tr className="cursor-pointer hover:bg-surface-sidebar">
                <td className="px-4 py-3 font-medium text-text-primary">2 BHK Flat</td>
                <td className="px-4 py-3"><StatusBadge hue="green" label="Available" /></td>
                <td className="px-4 py-3">Kanhaiya Nagar</td>
                <td className="px-4 py-3 font-medium text-text-primary">₹82 L</td>
              </tr>
              <tr className="cursor-pointer border-t border-divider hover:bg-surface-sidebar">
                <td className="px-4 py-3 font-medium text-text-primary">Shop</td>
                <td className="px-4 py-3"><StatusBadge hue="red" label="Sold" /></td>
                <td className="px-4 py-3">Tri Nagar</td>
                <td className="px-4 py-3 font-medium text-text-primary">₹1.35 Cr</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Tiles and the three-dot menu">
        <p className="mb-3 type-small font-medium text-text-secondary">DataTile and GlanceTile</p>
        <TileGrid>
          <GlanceTile icon={<Bed />}>2 BHK</GlanceTile>
          <GlanceTile icon={<Layers />}>2nd floor</GlanceTile>
          <DataTile label="Locality">Kanhaiya Nagar</DataTile>
          <DataTile label="Owner phone"><a href="tel:9810000101">98100 00101</a></DataTile>
          <DataTile label="Landmark">Opposite the main market, next to the old temple</DataTile>
        </TileGrid>
        <p className="mt-6 mb-3 type-small font-medium text-text-secondary">RowActionsMenu (click the dots)</p>
        <div className="flex items-center gap-6">
          <RowActionsMenu items={[
            { label: "View", icon: <Eye /> },
            { label: "Share", icon: <WhatsAppIcon />, href: "https://wa.me/?text=Hello" },
            { label: "Change status", icon: <Repeat /> },
            { label: "Delete", icon: <Trash2 />, danger: true, divider: true },
          ]} />
          <RowActionsMenu variant="toolbar" items={[{ label: "Edit property", icon: <Eye /> }, { label: "Delete", icon: <Trash2 />, danger: true, divider: true }]} />
        </div>
      </Section>

      <Section title="Card and selected sidebar chip">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-card border border-divider bg-white p-5">
            <h3 className="type-section text-text-primary">Card title</h3>
            <p className="mt-1 type-small text-text-tertiary">A card has a hairline border, 12px corners and no shadow.</p>
          </div>
          <div className="rounded-card bg-surface-sidebar p-4">
            <p className="mb-2 px-2 type-tiny font-medium text-text-tertiary">Properties</p>
            <div className="rounded-control border border-divider bg-white px-3 py-2 type-small font-semibold text-brand-purple shadow-chip">
              Inventory (selected)
            </div>
            <div className="mt-1 rounded-control px-3 py-2 type-small font-medium text-text-tertiary hover:bg-surface-soft">
              Property leads
            </div>
          </div>
        </div>
      </Section>
    </main>
  )
}
