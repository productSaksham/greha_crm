"use client"

import { useState } from "react"
import { ArrowLeft } from "lucide-react"
import { toast } from "sonner"
import { useStore } from "@/lib/store"
import { galItems, propName, propShareText, typeLabel, money } from "@/lib/inventory"
import { invValueText } from "@/lib/inventory-view"
import { labelFor, locLabel } from "@/lib/fields"
import { dateTxt, digits } from "@/lib/format"
import { LinkButton } from "@/components/ui/link-button"
import { NativeSelect } from "@/components/ui/native-select"
import { PageHeader } from "@/components/common/page-header"
import { DeleteRecord } from "@/components/common/delete-record"
import { Card } from "@/components/common/card"
import { EmptyState } from "@/components/common/empty-state"
import { PhotoGallery } from "./photo-gallery"

function WhatsAppIcon() {
  // WhatsApp's own green: the one brand colour outside our tokens
  return (
    <svg viewBox="0 0 24 24" className="size-4" style={{ fill: "#25D366" }} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  )
}

export function InventoryDetail({ id }: { id: string }) {
  const { data, update } = useStore()
  const cfg = data.cfg
  const i = data.inv.find((x) => x.id === id)
  const [gal, setGal] = useState<number | null>(null)

  if (!i) return <EmptyState title="Property not found" text="It may have been removed."><LinkButton href="/inventory" variant="secondary">Back to inventory</LinkButton></EmptyState>

  const items = galItems(cfg, i)
  const fs = cfg.inv.fields.filter((f) =>
    !f.hidden && f.id !== "status" && !(f.cat && f.cat !== i.cat) && !(f.listing && f.listing !== i.listing) &&
    !(f.forTypes && !f.forTypes.includes(i.type)) && !(f.notTypes && f.notTypes.includes(i.type))
  )
  const shown = fs.filter((f) => f.req || invValueText(cfg, f, i))
  const secs = [...new Set(shown.map((f) => f.section || "Details"))]
  const statuses = cfg.inv.statuses.filter((s) => !s.archived || s.id === i.status)
  const soldLabel = (s: { id: string; label: string }) => (s.id === "Sold / Rented" && s.label === "Sold / Rented" ? (i.listing === "Sale" ? "Sold" : "Rented") : s.label)

  const setStatus = (v: string) => {
    update((s) => { const r = s.inv.find((x) => x.id === id); if (r) r.status = v })
    toast.success("Saved")
  }

  return (
    <>
      <LinkButton variant="ghost" className="-ml-2 mb-4" href="/inventory"><ArrowLeft /> Inventory</LinkButton>
      <PageHeader title={propName(cfg, i)} sub={`${typeLabel(cfg, i)} · ${locLabel(cfg, i.locality)} · ${i.listing === "Sale" ? "For sale" : "For rent"} · ${money(i)}`}>
        <LinkButton variant="secondary" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(propShareText(cfg, i, locLabel(cfg, i.locality)))}`}><WhatsAppIcon /> WhatsApp</LinkButton>
        <LinkButton variant="secondary" href={`/inventory/${i.id}/edit`}>Edit property</LinkButton>
        <DeleteRecord mod="inv" id={i.id} name={propName(cfg, i)} />
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <Card title={"Photos" + (items.length ? ` (${items.length})` : "")}>
            {items.length ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {items.map((x, n) => (
                    <button key={x.k} onClick={() => setGal(n)} aria-label={"Open " + x.label} className="relative aspect-[4/3] overflow-hidden rounded-table border border-divider">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={x.url} alt={x.label} className="absolute inset-0 size-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent px-2.5 pt-5 pb-2 text-left type-tiny text-white">{x.label}{n === 0 ? " · Cover" : ""}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-3.5"><LinkButton size="sm" variant="secondary" href={`/inventory/${i.id}/edit?pane=photos`}>Add or change photos</LinkButton></div>
              </>
            ) : (
              <EmptyState className="py-7" title="No photos yet" text="Add photos so buyers and renters can see the property.">
                <LinkButton variant="secondary" href={`/inventory/${i.id}/edit?pane=photos`}>Add photos</LinkButton>
              </EmptyState>
            )}
          </Card>
          <Card title="Details">
            {secs.map((sec) => (
              <div key={sec}>
                <h3 className="mt-6 mb-2.5 type-small font-semibold text-text-secondary first:mt-0">{sec}</h3>
                <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-x-3.5 gap-y-2 type-small">
                  {shown.filter((f) => (f.section || "Details") === sec).map((f) => {
                    const t = invValueText(cfg, f, i)
                    return (
                      <div key={f.id} className="contents">
                        <dt className="text-text-tertiary">{labelFor(f, { listing: i.listing }).replace(/\s*\(.*\)\s*$/, "")}</dt>
                        <dd className="m-0 text-text-secondary">
                          {t ? (f.id === "phone" ? <a href={`tel:${digits(t)}`} className="text-inherit">{t}</a> : t) : <span className="type-tiny text-text-tertiary">Not added</span>}
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            ))}
          </Card>
        </div>
        <div>
          <Card title="Status">
            <label htmlFor="ist" className="mb-1.5 block type-small text-text-tertiary">Current status</label>
            <NativeSelect id="ist" value={i.status} onChange={(e) => setStatus(e.target.value)}>
              {statuses.map((s) => <option key={s.id} value={s.id}>{soldLabel(s)}</option>)}
            </NativeSelect>
            <p className="mt-3.5 type-tiny text-text-tertiary">Added on {dateTxt(i.added)}. Only properties marked Available show up as matches for leads.</p>
          </Card>
        </div>
      </div>
      <PhotoGallery items={items} index={gal} title="Photos" onIndex={setGal} onClose={() => setGal(null)} />
    </>
  )
}
