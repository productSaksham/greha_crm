"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Eye, Globe, Plus, Repeat, Settings, Trash2 } from "lucide-react"
import type { Field, Inventory } from "@/lib/types"
import { useStore } from "@/lib/store"
import { locLabel, optLabel, customText } from "@/lib/fields"
import { areaTxt, galItems, money, propName, titleOf, typeLabel } from "@/lib/inventory"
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
import { RowActionsMenu } from "@/components/common/row-actions-menu"
import { WhatsAppIcon } from "@/components/common/whatsapp-icon"
import { DeleteDialog } from "@/components/common/delete-dialog"
import { InventoryStatusDialog } from "@/components/records/status-dialogs"
import { ShareDialog } from "./share-dialog"
import { PropertyThumb } from "./property-thumb"
import { PhotoGalleryPage, usePhotosUrl } from "./photo-gallery"
import { useWebToggle } from "./website-card"

export function InventoryList() {
  const { data, role } = useStore()
  const toggleWeb = useWebToggle()
  const cfg = data.cfg
  const router = useRouter()
  const sp = useSearchParams()
  const [listing, setListing] = useState(sp.get("tab") === "Rent" ? "Rent" : "Sale")
  const [q, setQ] = useState("")
  const [cat, setCat] = useState("")
  const [ff, setFf] = useState<Record<string, string>>({})
  const [statusId, setStatusId] = useState<string | null>(null)
  const [shareId, setShareId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const photos = usePhotosUrl()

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
  const galProp = photos.key ? data.inv.find((x) => x.id === photos.key) : undefined
  const galItemsFor = galProp ? galItems(cfg, galProp) : []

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
            <thead><tr><Th>Property</Th><Th>Status</Th>{cols.map((c) => <Th key={c.id}>{c.id === "price" && listing === "Rent" ? "Rent" : c.th || c.label}</Th>)}<Th className="sticky right-0 w-14 bg-white shadow-[-1px_0_0_var(--color-divider)]" /></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} onClick={() => router.push(`/inventory/${i.id}`)} className="group cursor-pointer border-b border-divider last:border-0 hover:bg-surface-sidebar">
                  <Td>
                    <div className="flex items-center gap-3">
                      <PropertyThumb cfg={cfg} i={i} size={44} onClick={galItems(cfg, i).length ? () => photos.open(i.id, 0) : undefined} />
                      <div className="font-medium text-text-primary">{titleOf(cfg, i)}</div>
                    </div>
                  </Td>
                  <Td><StatusPill cfg={cfg} mod="inv" id={i.status} listing={i.listing} /></Td>
                  {cols.map((c) => <Td key={c.id}>{cell(c, i)}</Td>)}
                  <Td className="sticky right-0 w-14 bg-white p-0 px-1.5 text-right shadow-[-1px_0_0_var(--color-divider)] group-hover:bg-surface-sidebar">
                    <RowActionsMenu items={[
                      { label: "View", icon: <Eye />, onSelect: () => router.push(`/inventory/${i.id}`) },
                      { label: "Share", icon: <WhatsAppIcon />, onSelect: () => setShareId(i.id) },
                      { label: "Change status", icon: <Repeat />, onSelect: () => setStatusId(i.id) },
                      ...(role === "owner" ? [{ label: i.showOnWeb ? "Remove from website" : "Show on website", icon: <Globe />, onSelect: () => toggleWeb(i.id, !i.showOnWeb) }] : []),
                      { label: "Delete", icon: <Trash2 />, danger: true, divider: true, onSelect: () => setDeleteId(i.id) },
                    ]} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        </>
      )}
      <InventoryStatusDialog id={statusId ?? ""} open={statusId !== null} onClose={() => setStatusId(null)} />
      <ShareDialog id={shareId ?? ""} open={shareId !== null} onClose={() => setShareId(null)} />
      <DeleteDialog mod="inv" id={deleteId ?? ""} open={deleteId !== null} onClose={() => setDeleteId(null)} />
      {galProp && galItemsFor.length > 0 && (
        <PhotoGalleryPage items={galItemsFor} index={photos.index} name={propName(cfg, galProp)} type={typeLabel(cfg, galProp)} onIndex={(n) => photos.setIndex(galProp.id, n)} onClose={photos.close} onAdd={() => router.push(`/inventory/${galProp.id}/edit?pane=photos`)} />
      )}
    </>
  )
}
