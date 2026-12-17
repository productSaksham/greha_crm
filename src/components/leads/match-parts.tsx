"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { Check } from "lucide-react"
import type { Lead } from "@/lib/types"
import { useStore } from "@/lib/store"
import { matchFor, reqShort, type Match } from "@/lib/matching"
import { areaTxt, floorTxt, money, parkTxt, photoCount, propName, titleOf, typeLabel } from "@/lib/inventory"
import { locLabel } from "@/lib/fields"
import { digits } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { LinkButton } from "@/components/ui/link-button"
import { Modal } from "@/components/common/modal"
import { PropertyThumb } from "@/components/inventory/property-thumb"
import { Card } from "@/components/common/card"

function MatchTags({ m }: { m: Match }) {
  return (
    <div className="my-3 flex flex-wrap gap-1.5">
      {m.tags.map((t) => (
        <span key={t.t} className={t.ok ? "rounded-full bg-surface-soft px-2.5 py-0.5 type-tiny text-text-secondary" : "rounded-full border border-dashed border-field px-2.5 py-0.5 type-tiny text-text-tertiary"}>
          {t.ok ? "✓" : "–"} {t.t}
        </span>
      ))}
    </div>
  )
}

function MatchHead({ m }: { m: Match }) {
  const { data } = useStore()
  const cfg = data.cfg, i = m.i
  return (
    <div className="flex items-start justify-between gap-3.5">
      <div className="flex items-center gap-3">
        <PropertyThumb cfg={cfg} i={i} size={64} />
        <div>
          <div className="font-semibold text-text-primary">{propName(cfg, i)}</div>
          <div className="mt-0.5 type-tiny text-text-tertiary">
            {typeLabel(cfg, i)} · {locLabel(cfg, i.locality)} · {floorTxt(i)} · {areaTxt(i)} · {parkTxt(cfg, i.parking)}
          </div>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-semibold text-text-primary">{money(i)}</div>
        <div className="type-tiny text-text-tertiary">{m.pct}% match</div>
      </div>
    </div>
  )
}

// A matching property inside the lead page, with shortlist and WhatsApp
export function MatchCard({ lead, m }: { lead: Lead; m: Match }) {
  const { data, update } = useStore()
  const cfg = data.cfg, i = m.i
  const on = lead.short.includes(i.id)
  const msg = `Hi ${lead.name.split(" ")[0]}, here is a property that fits what you are looking for: ${titleOf(cfg, i)} in ${locLabel(cfg, i.locality)}, ${floorTxt(i).toLowerCase()}, ${areaTxt(i)}, ${money(i)}. Shall I arrange a visit?${photoCount(i) ? " " + photoCount(i) + " photos are available." : ""} – Greha`
  const toggle = () => {
    update((s) => {
      const L = s.leads.find((x) => x.id === lead.id)
      if (!L) return
      const k = L.short.indexOf(i.id)
      if (k >= 0) L.short.splice(k, 1)
      else L.short.push(i.id)
    })
    if (!on) toast.success("Added to shortlist")
  }
  return (
    <div className="mb-3 rounded-table border border-divider p-4">
      <MatchHead m={m} />
      <MatchTags m={m} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={on ? "secondary" : "default"} onClick={toggle}>{on && <Check />}{on ? "Shortlisted" : "Shortlist"}</Button>
        <LinkButton size="sm" variant="secondary" target="_blank" rel="noopener" href={`https://wa.me/91${digits(lead.phone).slice(-10)}?text=${encodeURIComponent(msg)}`}>Share on WhatsApp</LinkButton>
        <LinkButton size="sm" variant="ghost" href={`/inventory/${i.id}`}>Open property</LinkButton>
      </div>
    </div>
  )
}

// The match number in the list: hover to peek, click to open them all
export function MatchCount({ lead }: { lead: Lead }) {
  const { data } = useStore()
  const cfg = data.cfg
  const ms = matchFor(data.inv, lead)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  if (!ms.length) return <span className="type-tiny text-text-tertiary">0</span>

  const show = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const h = 60 + Math.min(4, ms.length) * 56
    const top = r.bottom + 8 + h > innerHeight - 12 ? Math.max(12, r.top - h - 8) : r.bottom + 8
    setPos({ top, left: Math.max(12, Math.min(r.left - 12, innerWidth - 352)) })
  }
  return (
    <>
      <button
        ref={btn}
        onMouseEnter={show}
        onMouseLeave={() => setPos(null)}
        onClick={(e) => { e.stopPropagation(); setPos(null); setOpen(true) }}
        aria-label={`${ms.length} matching properties`}
        className="rounded-sm px-1.5 py-0.5 font-medium text-text-primary underline decoration-field underline-offset-4 hover:bg-surface-soft hover:decoration-text-primary"
      >
        {ms.length}
      </button>
      {pos && (
        <div style={{ top: pos.top, left: pos.left }} className="pointer-events-none fixed z-50 w-[340px] max-w-[calc(100vw-24px)] rounded-xl border border-field bg-white p-2 type-small shadow-menu">
          <div className="px-2.5 pt-2 pb-1.5 type-tiny font-semibold text-text-secondary">{ms.length} matching {ms.length === 1 ? "property" : "properties"} for {lead.name}</div>
          {ms.slice(0, 4).map((m) => (
            <div key={m.i.id} className="flex items-center gap-2.5 rounded-control px-2.5 py-2">
              <PropertyThumb cfg={cfg} i={m.i} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-text-primary">{propName(cfg, m.i)}</div>
                <div className="truncate type-tiny text-text-tertiary">{typeLabel(cfg, m.i)} · {locLabel(cfg, m.i.locality)}</div>
              </div>
              <div className="shrink-0 text-right type-tiny font-semibold text-text-primary">{money(m.i)}<small className="block font-normal text-text-tertiary">{m.pct}% match</small></div>
            </div>
          ))}
          {ms.length > 4 && <div className="px-2.5 py-1.5 type-tiny text-text-tertiary">+ {ms.length - 4} more</div>}
          <div className="px-2.5 py-1.5 type-tiny text-text-tertiary">Click the number to open them all</div>
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} wide title={`Matching properties (${ms.length})`} sub={`For ${lead.name} · ${reqShort(cfg, lead)}`}>
        {ms.map((m) => (
          <div key={m.i.id} className="rounded-table border border-divider p-4">
            <MatchHead m={m} />
            <MatchTags m={m} />
            <LinkButton size="sm" variant="secondary" href={`/inventory/${m.i.id}`}>Open property</LinkButton>
          </div>
        ))}
        <div className="flex justify-end border-t border-divider pt-4"><LinkButton variant="secondary" href={`/leads/${lead.id}`}>Open lead</LinkButton></div>
      </Modal>
    </>
  )
}


// A lead made by the website's enquiry: the property they were looking at, shown first
export function WebsiteEnquiryCard({ lead }: { lead: Lead }) {
  const { data } = useStore()
  const cfg = data.cfg
  const props = lead.short.map((id) => data.inv.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x)
  const i = props[0]
  return (
    <Card title="Website enquiry" action={<span className="rounded-full bg-surface-soft px-2.5 py-0.5 type-tiny font-medium text-text-secondary">Website enquiry</span>}>
      <p className="-mt-1 mb-3 type-small text-text-tertiary">They sent this from the property page on the website. Call them to arrange a visit.</p>
      {i ? (
        <div className="flex items-start justify-between gap-3.5 rounded-table border border-divider p-4">
          <div className="flex items-center gap-3">
            <PropertyThumb cfg={cfg} i={i} size={64} />
            <div>
              <div className="font-semibold text-text-primary">{propName(cfg, i)}</div>
              <div className="mt-0.5 type-tiny text-text-tertiary">{typeLabel(cfg, i)} · {locLabel(cfg, i.locality)} · {floorTxt(i)} · {areaTxt(i)}</div>
              <div className="mt-2"><LinkButton size="sm" variant="secondary" href={`/inventory/${i.id}`}>Open property</LinkButton></div>
            </div>
          </div>
          <div className="shrink-0 text-right font-semibold text-text-primary">{money(i)}</div>
        </div>
      ) : (
        <p className="type-small text-text-tertiary">The property they asked about is no longer in your inventory.</p>
      )}
    </Card>
  )
}
