"use client"

import { useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Bath, BedDouble, Car, Check, Layers, Maximize, Pencil, Repeat, Sofa, Trash2 } from "lucide-react"
import { cn } from "cn"
import type { Config, Inventory } from "@/lib/types"
import { useStore } from "@/lib/store"
import { bhkLabel, floorTxt, galItems, money, parkTxt, areaTxt, typeLabel } from "@/lib/inventory"
import { invValueText } from "@/lib/inventory-view"
import { labelFor, locLabel, fieldOf } from "@/lib/fields"
import { areaUnitText, dateTxt, digits, has } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { LinkButton } from "@/components/ui/link-button"
import { EmptyState } from "@/components/common/empty-state"
import { DataTile, GlanceTile, TileGrid } from "@/components/common/data-tile"
import { RowActionsMenu } from "@/components/common/row-actions-menu"
import { WhatsAppIcon } from "@/components/common/whatsapp-icon"
import { DeleteDialog } from "@/components/common/delete-dialog"
import { StatusPill } from "@/components/records/status-pill"
import { InventoryStatusDialog } from "@/components/records/status-dialogs"
import { PhotoGalleryPage, usePhotosUrl } from "./photo-gallery"
import { ShareDialog } from "./share-dialog"
import { PhotoCover } from "./photo-cover"

const TABS = [["overview", "Overview"], ["details", "Details"], ["owner", "Owner and history"]] as const
const SKIP = ["type", "bhk", "baths", "areaUnit", "status"]
const GROUP: Record<string, string> = { Location: "loc", "Size and floor": "size", Pricing: "price", Availability: "price", Owner: "owner" }

interface Tile { id: string; label: string; value: string }
interface Built { G: Record<"prop" | "loc" | "size" | "price" | "owner", Tile[]>; chips: { label: string; items: string[] }[]; about: string }

// Sort a property's filled-in fields into tiles, chip lists and the description
function build(cfg: Config, i: Inventory): Built {
  const out: Built = { G: { prop: [], loc: [], size: [], price: [], owner: [] }, chips: [], about: "" }
  const fs = cfg.inv.fields.filter((f) =>
    !f.hidden && !SKIP.includes(f.id) && !(f.cat && f.cat !== i.cat) && !(f.listing && f.listing !== i.listing) &&
    !(f.forTypes && !f.forTypes.includes(i.type)) && !(f.notTypes && f.notTypes.includes(i.type))
  )
  for (const f of fs) {
    const t = invValueText(cfg, f, i)
    if (!t) continue
    const label = labelFor(f, { listing: i.listing }).replace(/\s*\(.*\)\s*$/, "")
    if (f.type === "longtext") out.about = t
    else if (f.type === "multi") out.chips.push({ label, items: t.split(/,\s*/) })
    else out.G[(GROUP[f.section ?? ""] ?? "prop") as keyof Built["G"]].push({ id: f.id, label, value: t })
  }
  return out
}

function Tiles({ tiles }: { tiles: Tile[] }) {
  if (!tiles.length) return null
  return (
    <TileGrid>
      {tiles.map((t) => <DataTile key={t.id} label={t.label}>{t.id === "phone" ? <a href={`tel:${digits(t.value)}`} className="text-inherit">{t.value}</a> : t.value}</DataTile>)}
    </TileGrid>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="pb-7"><h2 className="mb-3.5 text-[17px] font-semibold tracking-tight text-text-primary">{title}</h2>{children}</section>
}

// Title: "3 BHK · Block B", "4 BHK, G+1", or "Shop" for commercial
function titleLine(cfg: Config, i: Inventory) {
  const size = i.type === "House"
    ? [bhkLabel(cfg, i), (i.hf ?? 0) > 1 ? "G+" + ((i.hf ?? 1) - 1) : ""].filter(Boolean).join(", ")
    : i.cat === "Residential" ? bhkLabel(cfg, i) : typeLabel(cfg, i)
  const society = String(i.x.society ?? "")
  return [size, society].filter(Boolean).join(" · ")
}

export function InventoryDetail({ id }: { id: string }) {
  const { data } = useStore()
  const cfg = data.cfg
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const photos = usePhotosUrl()
  const [shareOpen, setShareOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const i = data.inv.find((x) => x.id === id)

  // Closing the delete window after the record is gone must not show "not found" first
  if (!i) return <EmptyState title="Property not found" text="It may have been removed."><LinkButton href="/inventory" variant="secondary">Back to inventory</LinkButton></EmptyState>

  const tab = TABS.find((t) => t[0] === sp.get("tab"))?.[0] ?? "overview"
  const setTab = (t: string) => router.replace(`${pathname}?tab=${t}`, { scroll: false })
  const items = galItems(cfg, i)
  const D = build(cfg, i)
  const shop = i.cat === "Commercial"
  const soc = String(i.x.society ?? "")
  const unit = areaUnitText(i.areaUnit)
  const perUnit = i.listing === "Sale" && has(i.area) && (i.area ?? 0) > 0 ? Math.round(((i.price ?? 0) * 100000) / (i.area ?? 1)) : 0
  const negotiable = String(i.x.priceNeg ?? "").toLowerCase() === "yes"
  const baths = i.baths ?? 0

  const facts: [React.ReactNode, string][] = []
  if (!shop && has(i.bhk)) facts.push([<BedDouble key="b" />, bhkLabel(cfg, i)])
  if (!shop && baths > 0) facts.push([<Bath key="t" />, baths + (baths > 1 ? " bathrooms" : " bathroom")])
  if (areaTxt(i)) facts.push([<Maximize key="a" />, areaTxt(i)])
  if (floorTxt(i)) facts.push([<Layers key="f" />, floorTxt(i)])
  if (i.furn) facts.push([<Sofa key="s" />, i.furn])
  if (has(i.parking) && parkTxt(cfg, i.parking)) facts.push([<Car key="c" />, parkTxt(cfg, i.parking)])

  const addHref = `/inventory/${i.id}/edit?pane=photos`

  // Desktop right column: just the cover photo, with the price under it
  const photoCard = (
    <aside className="hidden min-[860px]:sticky min-[860px]:top-5 min-[860px]:block">
      <PhotoCover items={items} onOpen={() => photos.open("1", 0)} addHref={addHref} />
      <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <b className="text-2xl font-semibold tracking-tight text-text-primary">{money(i)}</b>
        <span className="type-small text-text-tertiary">{i.listing === "Sale" ? "For sale" : "For rent"}</span>
        {perUnit > 0 && <span className="type-small text-text-tertiary">· ₹{perUnit.toLocaleString("en-IN")} per {unit}</span>}
        {negotiable && <span className="rounded-full bg-surface-soft px-2.5 py-0.5 type-tiny font-medium text-text-secondary">Negotiable</span>}
      </div>
    </aside>
  )

  const actions = [
    { label: "Edit property", icon: <Pencil />, onSelect: () => router.push(`/inventory/${i.id}/edit`) },
    { label: "Change status", icon: <Repeat />, onSelect: () => setStatusOpen(true) },
    { label: "Delete", icon: <Trash2 />, danger: true, divider: true, onSelect: () => setDeleteOpen(true) },
  ]

  return (
    <>
      <LinkButton variant="ghost" className="-ml-2 mb-3.5 max-[859px]:hidden" href="/inventory"><ArrowLeft /> Inventory</LinkButton>
      {/* Phones: full-width photos with a round back button, and the title on a sheet that overlaps them */}
      <div className="-mx-4 -mt-6 min-[860px]:hidden md:-mx-11 md:-mt-9">
        <div className="relative">
          <PhotoCover items={items} onOpen={() => photos.open("1", 0)} addHref={addHref} rounded={false} pillClass="bottom-9" empty="block" />
          <button onClick={() => router.push("/inventory")} aria-label="Back to inventory" className="absolute top-3 left-3 grid size-[38px] place-items-center rounded-full bg-white text-text-primary shadow-md"><ArrowLeft className="size-[18px]" /></button>
        </div>
        <div className="relative -mt-[22px] rounded-t-[22px] bg-white px-4 pt-5 pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="type-title text-text-primary">{titleLine(cfg, i)}</h1>
            <StatusPill cfg={cfg} mod="inv" id={i.status} listing={i.listing} />
          </div>
          <p className="mt-1.5 text-[13.5px] text-text-tertiary">{[typeLabel(cfg, i), locLabel(cfg, i.locality), soc].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="grid items-start gap-9 min-[860px]:grid-cols-[minmax(0,1fr)_320px] min-[1100px]:grid-cols-[minmax(0,1fr)_380px] max-[859px]:pb-20">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-4 max-[859px]:hidden">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="type-title text-text-primary">{titleLine(cfg, i)}</h1>
                <StatusPill cfg={cfg} mod="inv" id={i.status} listing={i.listing} />
              </div>
              <p className="mt-1 text-[13.5px] text-text-tertiary">{[typeLabel(cfg, i), locLabel(cfg, i.locality), soc].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" size="icon" onClick={() => setShareOpen(true)} aria-label="Share on WhatsApp" title="Share on WhatsApp"><WhatsAppIcon className="size-5" /></Button>
              <RowActionsMenu variant="toolbar" items={actions} />
            </div>
          </div>

          <div role="tablist" className="sticky top-[env(safe-area-inset-top)] z-30 -mx-4 mb-6 flex gap-0.5 overflow-x-auto border-b border-divider bg-white px-4 min-[860px]:static min-[860px]:z-auto min-[860px]:mx-0 min-[860px]:mt-[18px] min-[860px]:px-0 [&_button]:min-h-11">
            {TABS.map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn("-mb-px whitespace-nowrap border-b-2 px-3.5 py-3 type-small outline-none focus-visible:ring-3 focus-visible:ring-ring/40", tab === k ? "border-brand-purple font-semibold text-brand-purple" : "border-transparent font-medium text-text-tertiary hover:text-text-primary")}
              >{label}</button>
            ))}
          </div>

          {tab === "overview" && (
            <>
              {D.about && <Section title="About this property"><p className="max-w-[62ch] text-sm leading-relaxed text-text-secondary">{D.about}</p></Section>}
              {facts.length > 0 && <Section title="At a glance"><TileGrid>{facts.map(([ic, t]) => <GlanceTile key={t} icon={ic}>{t}</GlanceTile>)}</TileGrid></Section>}
              {D.G.loc.length > 0 && <Section title="Location"><Tiles tiles={D.G.loc} /></Section>}
              {D.G.price.length > 0 && <Section title={i.listing === "Sale" ? "Price and availability" : "Rent and availability"}><Tiles tiles={D.G.price} /></Section>}
            </>
          )}
          {tab === "details" && (
            <>
              {D.G.prop.length > 0 && <Section title="Property details"><Tiles tiles={D.G.prop} /></Section>}
              {D.G.size.length > 0 && <Section title="Size and floor"><Tiles tiles={D.G.size} /></Section>}
              {D.chips.length > 0 && (
                <Section title="Features and amenities">
                  {D.chips.map((c) => (
                    <div key={c.label} className="mt-4 first:mt-0">
                      <div className="mb-2 type-small font-semibold text-text-secondary">{c.label}</div>
                      <div className="flex flex-wrap gap-2">
                        {c.items.map((x) => <span key={x} className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-3 py-1.5 type-small text-text-secondary"><Check className="size-3.5 text-brand-purple" />{x}</span>)}
                      </div>
                    </div>
                  ))}
                </Section>
              )}
              {!D.G.prop.length && !D.G.size.length && !D.chips.length && <p className="type-small text-text-tertiary">No extra details added yet.</p>}
            </>
          )}
          {tab === "owner" && (
            <>
              <Section title="Owner">
                <Tiles tiles={D.G.owner} />
                <p className="mt-3 type-tiny text-text-tertiary">Owner details are private. They are never shown on the website or sent in the WhatsApp message.</p>
              </Section>
              <Section title="Listing">
                <TileGrid>
                  <DataTile label="Added on">{dateTxt(i.added)}</DataTile>
                  <DataTile label="Status"><StatusPill cfg={cfg} mod="inv" id={i.status} listing={i.listing} /></DataTile>
                </TileGrid>
                <p className="mt-3 type-tiny text-text-tertiary">Only {fieldOf(cfg, "inv", "status") && cfg.inv.statuses.find((s) => s.id === "Available")?.label} properties show up as matches for leads.</p>
              </Section>
              {/* Activity history for this property is added in a later phase */}
            </>
          )}
        </div>
        {photoCard}
      </div>
      {/* Phones: price and actions stay at the bottom of the screen */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-divider bg-white px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] min-[860px]:hidden">
        <div className="min-w-0">
          <div className="text-[21px] leading-tight font-semibold tracking-tight text-text-primary">{money(i)}</div>
          <div className="truncate text-xs text-text-tertiary">{i.listing === "Sale" ? "For sale" : "For rent"}{perUnit > 0 && ` · ₹${perUnit.toLocaleString("en-IN")} per ${unit}`}{negotiable && " · Negotiable"}</div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" size="icon" className="size-[46px]" onClick={() => setShareOpen(true)} aria-label="Share on WhatsApp"><WhatsAppIcon className="size-5" /></Button>
          <RowActionsMenu variant="toolbar" side="top" className="size-[46px]" items={actions} />
        </div>
      </div>
      <ShareDialog id={i.id} open={shareOpen} onClose={() => setShareOpen(false)} />
      <InventoryStatusDialog id={i.id} open={statusOpen} onClose={() => setStatusOpen(false)} />
      <DeleteDialog mod="inv" id={i.id} open={deleteOpen} onClose={() => setDeleteOpen(false)} onDeleted={() => router.push("/inventory")} />
      {photos.key === "1" && items.length > 0 && (
        <PhotoGalleryPage items={items} index={photos.index} name={titleLine(cfg, i)} type={typeLabel(cfg, i)} onIndex={(n) => photos.setIndex("1", n)} onClose={photos.close} onAdd={() => router.push(addHref)} />
      )}
    </>
  )
}
