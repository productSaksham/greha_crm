"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Plus, Settings } from "lucide-react"
import type { Field, Inventory } from "@/lib/types"
import { useStore } from "@/lib/store"
import { locLabel, optLabel, customText } from "@/lib/fields"
import { areaTxt, galItems, money, titleOf, typeLabel } from "@/lib/inventory"
import { filterFields, passFilters } from "@/lib/filters"
import { dateTxt, has, ord } from "@/lib/format"
import { LinkButton } from "@/components/ui/link-button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { PageHeader } from "@/components/common/page-header"
import { TabBar } from "@/components/common/tab-bar"
import { EmptyState } from "@/components/common/empty-state"
import { TableBox, Th, Td, Dash } from "@/components/common/table-box"
import { StatusPill } from "@/components/records/status-pill"
import { PropertyThumb } from "./property-thumb"
import { PhotoGallery } from "./photo-gallery"

export function InventoryList() {
  const { data, role } = useStore()
  const cfg = data.cfg
  const router = useRouter()
  const sp = useSearchParams()
  const [listing, setListing] = useState(sp.get("tab") === "Rent" ? "Rent" : "Sale")
  const [q, setQ] = useState("")
  const [cat, setCat] = useState("")
  const [ff, setFf] = useState<Record<string, string>>({})
  const [gal, setGal] = useState<{ id: string; i: number } | null>(null)

  const cols = cfg.inv.fields.filter((f) => f.table && !f.hidden && f.id !== "status" && f.id !== "type")
  const needle = q.trim().toLowerCase()
  const rows = data.inv
    .filter((i) =>
      i.listing === listing && (!cat || i.cat === cat) && passFilters(cfg, "inv", i, ff) &&
      (!needle || [typeLabel(cfg, i), locLabel(cfg, i.locality), i.owner, i.cat, String(i.x.society ?? ""), String(i.x.landmark ?? "")].join(" ").toLowerCase().includes(needle))
    )
    .sort((a, b) => b.added.localeCompare(a.added))

  const cell = (f: Field, i: Inventory) => {
    const rec = i as unknown as Record<string, unknown>
    const dash = <Dash />
    if (!f.core) { const t = customText(cfg, f, i.x[f.id]); return t || dash }
    switch (f.id) {
      case "locality": return locLabel(cfg, i.locality)
      case "floor":
        if (i.type === "House") return has(i.hf) ? ((i.hf ?? 0) > 1 ? "G+" + ((i.hf ?? 1) - 1) : "Ground") : dash
        return has(i.floor) ? <>{i.floor === 0 ? "Ground" : ord(i.floor ?? 0)}{has(i.tf) && <span className="type-tiny text-text-tertiary"> of {i.tf}</span>}</> : dash
      case "tf": return has(i.tf) ? i.tf : dash
      case "area": return has(i.area) ? areaTxt(i) : dash
      case "availFrom": return has(i.availFrom) ? dateTxt(i.availFrom ?? "") : dash
      case "price": return <span className="font-medium text-text-primary">{money(i)}</span>
      case "owner": return <><div>{i.owner}</div><div className="type-tiny text-text-tertiary">{i.phone}</div></>
      case "phone": return i.phone
      default: return has(rec[f.id]) ? optLabel(cfg, f, rec[f.id]) : dash
    }
  }
  const galItemsFor = gal ? galItems(cfg, data.inv.find((x) => x.id === gal.id)!) : []

  return (
    <>
      <PageHeader title="Inventory">
        {role === "owner" && <LinkButton variant="secondary" size="icon" aria-label="Settings" title="Settings" href="/inventory/settings"><Settings /></LinkButton>}
        <LinkButton href="/inventory/new"><Plus /> Add property</LinkButton>
      </PageHeader>
      <TabBar
        value={listing}
        onChange={setListing}
        tabs={(["Sale", "Rent"] as const).map((l) => ({ id: l, label: l, count: data.inv.filter((i) => i.listing === l).length }))}
      />
      <div className="mb-3.5 flex flex-wrap gap-2">
        <Input className="max-w-xs flex-1 basis-56" placeholder="Search by type, locality or owner" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <NativeSelect className="w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="">Category</option><option>Residential</option><option>Commercial</option>
        </NativeSelect>
        {filterFields(cfg, "inv").map((f) => (
          <NativeSelect key={f.id} className="w-auto" value={ff[f.id] ?? ""} onChange={(e) => setFf({ ...ff, [f.id]: e.target.value })} aria-label={f.th || f.label}>
            <option value="">{(f.th || f.label).replace(/\s*\(.*\)/, "")}</option>
            {(f.src === "loc" ? cfg.loc : f.src === "invstatus" ? cfg.inv.statuses : f.opts ?? []).filter((o) => !o.archived).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </NativeSelect>
        ))}
      </div>
      {rows.length === 0 ? (
        <TableBox><tbody><tr><td>{data.inv.length === 0 ? <EmptyState art="property" title="No properties yet" text="Add your first property to start building your inventory."><LinkButton href="/inventory/new"><Plus /> Add property</LinkButton></EmptyState> : <EmptyState title="No properties found" text="Try clearing a filter, or add a new property." />}</td></tr></tbody></TableBox>
      ) : (
        <>
          <p className="mb-2.5 type-tiny text-text-tertiary">{rows.length} shown</p>
          <TableBox>
            <thead><tr><Th>Property</Th><Th>Status</Th>{cols.map((c) => <Th key={c.id}>{c.id === "price" && listing === "Rent" ? "Rent" : c.th || c.label}</Th>)}<Th /></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} onClick={() => router.push(`/inventory/${i.id}`)} className="cursor-pointer border-b border-divider last:border-0 hover:bg-surface-sidebar">
                  <Td>
                    <div className="flex items-center gap-3">
                      <PropertyThumb cfg={cfg} i={i} size={44} onClick={galItems(cfg, i).length ? () => setGal({ id: i.id, i: 0 }) : undefined} />
                      <div className="font-medium text-text-primary">{titleOf(cfg, i)}</div>
                    </div>
                  </Td>
                  <Td><StatusPill cfg={cfg} mod="inv" id={i.status} listing={i.listing} /></Td>
                  {cols.map((c) => <Td key={c.id}>{cell(c, i)}</Td>)}
                  <Td className="text-right"><LinkButton size="sm" variant="secondary" href={`/inventory/${i.id}`} onClick={(e) => e.stopPropagation()}>View</LinkButton></Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        </>
      )}
      <PhotoGallery items={galItemsFor} index={gal?.i ?? null} title="Photos" onIndex={(n) => setGal((g) => (g ? { ...g, i: n } : g))} onClose={() => setGal(null)} />
    </>
  )
}
