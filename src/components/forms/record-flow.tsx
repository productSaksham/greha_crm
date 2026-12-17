"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Check } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { blankDeal, blankLoanDeal, type Inventory, type Lead, type Loan, type Module } from "@/lib/types"
import { holdSaves, useStore } from "@/lib/store"
import { blankData, missing, str, floorsOf, draftFloors, type Draft, type DraftVal } from "@/lib/fields"
import { panesFor, paneDone, pickValueText, type Pane } from "@/lib/flow"
import { applyLead, applyLoan, draftFromInv, draftFromLead, draftFromLoan, invFromDraft } from "@/lib/convert"
import { countsOfDraft, slotsFor } from "@/lib/inventory"
import { INTENTS } from "@/lib/intents"
import { todayIso } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { FormSections } from "./field-control"
import { PhotoPane } from "./photo-pane"

const BACK: Record<Module, string> = { inv: "/inventory", lead: "/leads", loan: "/loans" }

// Add or edit a property, lead or loan lead: a form split into steps
export function RecordFlow({ mod, id }: { mod: Module; id?: string }) {
  const router = useRouter()
  const sp = useSearchParams()
  const { data, update, uid } = useStore()
  const cfg = data.cfg
  const isEdit = id !== undefined
  // Opened from the Home quick actions: Cancel goes back to Home
  const back = !isEdit && sp.get("from") === "home" ? "/home" : BACK[mod]

  const [d, setD] = useState<Draft>(() => {
    if (!isEdit) return blankData(cfg, mod)
    if (mod === "inv") { const r = data.inv.find((x) => x.id === id); return r ? draftFromInv(cfg, r) : blankData(cfg, mod) }
    if (mod === "lead") { const r = data.leads.find((x) => x.id === id); return r ? draftFromLead(cfg, r) : blankData(cfg, mod) }
    const r = data.loans.find((x) => x.id === id)
    return r ? draftFromLoan(cfg, r) : blankData(cfg, mod)
  })
  const photoStart = isEdit && sp.get("pane") === "photos"
  const [pane, setPane] = useState(() =>
    photoStart ? Math.max(0, panesFor(cfg, mod, d, isEdit).findIndex((p) => p.kind === "photos")) : 0
  )
  const [err, setErr] = useState("")

  // The page can stay alive in the background. After a save or Cancel, a new form starts empty the next
  // time it is opened. (It is cleared then, not at once, so you never see an empty form while the next page loads.)
  const [saving, setSaving] = useState(false)
  const done = useRef(false)
  useEffect(() => {
    if (!done.current) return
    done.current = false
    setSaving(false)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!isEdit) { setD(blankData(cfg, mod)); setPane(0); setErr("") }
  }, [cfg, isEdit, mod])
  const clear = () => { done.current = true }
  // Lets the save wait until this form is gone, so the next page opens without waiting for the save
  const gone = useRef<(() => void) | null>(null)
  useEffect(() => () => gone.current?.(), [])
  const holdForNextPage = () => holdSaves(new Promise<void>((r) => { gone.current = r }))
  const leave = () => { clear(); router.push(back) }

  const panes = useMemo(() => panesFor(cfg, mod, d, isEdit), [cfg, mod, d, isEdit])
  const idx = Math.max(0, Math.min(pane, panes.length - 1))
  const cur: Pane = panes[idx]
  const last = idx === panes.length - 1

  const set = (k: string, v: DraftVal) => {
    setD((o) => {
      const n: Draft = { ...o, [k]: v }
      // Switching to "different layout per floor": start every floor from the first one
      if (k === "sameLayout" && v === "no" && str(o, "sameLayout") !== "no") {
        const first = floorsOf(o)[0] ?? {}
        n.floorsLayout = draftFloors(o).map(() => ({ ...first }))
      }
      return n
    })
    setErr("")
  }
  const go = (n: number) => { setPane(n); setErr(""); window.scrollTo(0, 0) }
  const ready = isEdit || mod === "loan" || (!!str(d, "cat") && !!str(d, mod === "inv" ? "listing" : "intent"))
  const complete = missing(cfg, mod, d, isEdit).length === 0

  const pick = (field: string, v: string) => {
    if (field === "cat" && str(d, "cat") && str(d, "cat") !== v) {
      const keep = { listing: str(d, "listing"), intent: str(d, "intent") }
      const fresh = blankData(cfg, mod)
      if (keep.listing) fresh.listing = keep.listing
      if (keep.intent) fresh.intent = keep.intent
      fresh.cat = v
      setD(fresh)
    } else set(field, v)
    go(idx + 1)
  }

  const save = () => {
    const ms = missing(cfg, mod, d, isEdit)
    if (ms.length) {
      setErr("Please add: " + ms.map((x) => x.nm).join(", ") + ".")
      const n = panes.findIndex((p) => p.fields.some((f) => f.id === ms[0].f.id))
      setPane(Math.max(0, n)); window.scrollTo(0, 0)
      return
    }
    if (mod === "inv") return saveInv()
    if (mod === "lead") return saveLead()
    saveLoan()
  }

  const saveInv = () => {
    holdForNextPage()
    const rec = invFromDraft(cfg, d)
    const valid = new Set(slotsFor(cfg, countsOfDraft(d)).map((s) => s.id))
    const photos: Record<string, string> = {}
    for (const [k, v] of Object.entries((d.photos ?? {}) as Record<string, string>)) if (valid.has(k) || /^x/.test(k)) photos[k] = v
    const media = { photos, extra: [...((d.extra ?? []) as string[])], cover: str(d, "cover") }
    const newId = isEdit ? (id as string) : uid()
    update((s) => {
      if (isEdit) Object.assign(s.inv.find((i) => i.id === id)!, rec, media)
      else s.inv.unshift({ ...(rec as Inventory), id: newId, added: todayIso(), ...media })
    })
    setSaving(true)
    toast.success(isEdit ? "Property updated" : "Property added to inventory")
    // Open the property's own page, for a new property as well as an edited one
    clear()
    router.push(`/inventory/${newId}`)
  }
  const saveLead = () => {
    holdForNextPage()
    let newId = id ?? ""
    update((s) => {
      let L = s.leads.find((l) => l.id === id)
      if (!L) {
        newId = uid()
        L = { id: newId, status: "New", added: todayIso(), notes: "", short: [], log: [], stages: [], deal: blankDeal(), lostReason: "", lostNote: "", docs: [], x: {} } as unknown as Lead
        s.leads.unshift(L)
      }
      applyLead(s.cfg, L, d)
    })
    setSaving(true)
    toast.success(isEdit ? "Lead updated" : "Lead saved")
    clear()
    router.push(`/leads/${newId}`)
  }
  const saveLoan = () => {
    holdForNextPage()
    let newId = id ?? ""
    update((s) => {
      let R = s.loans.find((l) => l.id === id)
      if (!R) {
        newId = uid()
        R = { id: newId, status: "New", added: todayIso(), notes: "", log: [], stages: [], deal: blankLoanDeal(), docs: [], x: {} } as unknown as Loan
        s.loans.unshift(R)
      }
      applyLoan(s.cfg, R, d)
    })
    setSaving(true)
    toast.success(isEdit ? "Loan lead updated" : "Loan lead saved")
    clear()
    router.push(`/loans/${newId}`)
  }

  const cat = str(d, "cat")
  const head = isEdit
    ? mod === "loan" ? str(d, "loanType") || "Loan lead"
      : mod === "inv" ? `${cat} · ${str(d, "listing") === "Sale" ? "For sale" : "For rent"}`
      : `${INTENTS.find((i) => i.v === str(d, "intent"))?.t ?? ""} · ${cat}`
    : mod === "inv" ? "New property" : mod === "loan" ? "New loan lead" : "New lead"
  const saveText = mod === "inv" ? "Save property" : mod === "loan" ? "Save loan lead" : "Save lead"

  const foot = isEdit ? (
    <div className="mt-8 flex items-center justify-end gap-2.5 border-t border-divider pt-5">
      <Button variant="ghost" className="mr-auto" onClick={leave}>Cancel</Button>
      {!last && <Button variant="secondary" onClick={() => go(idx + 1)}>Next</Button>}
      <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
    </div>
  ) : (
    <div className="mt-8 flex items-center justify-end gap-2 border-t border-divider pt-5">
      {idx === 0 ? <Button variant="ghost" onClick={leave}>Cancel</Button> : <Button variant="ghost" onClick={() => go(idx - 1)}>Back</Button>}
      {cur.kind === "pick" ? (
        <Button disabled={!str(d, cur.field ?? "")} onClick={() => go(idx + 1)}>Next</Button>
      ) : (
        <>
          {/* New property: only Next until the last step, where it becomes Save property */}
          {!last && <Button variant={complete && mod !== "inv" ? "secondary" : "default"} onClick={() => go(idx + 1)}>Next</Button>}
          {(mod === "inv" ? last : complete || last) && <Button variant={!last && mod === "inv" ? "secondary" : "default"} onClick={save} disabled={saving}>{saving ? "Saving…" : saveText}</Button>}
        </>
      )}
    </div>
  )

  return (
    <div className="max-w-[1040px]">
      <Button variant="ghost" className="-ml-2 mb-6" onClick={leave}><ArrowLeft /> Cancel</Button>
      <div className="grid gap-8 md:grid-cols-[220px_minmax(0,1fr)] md:gap-14">
        <aside className="md:sticky md:top-6 md:self-start">
          <p className="mb-3.5 ml-2.5 hidden type-small text-text-tertiary md:block">{head}</p>
          <div className="flex gap-1.5 overflow-x-auto md:flex-col md:gap-0.5">
            {panes.map((p, n) => {
              const done = paneDone(p, d)
              const sub = p.kind === "pick" ? pickValueText(p, d) : p.optional ? "Optional" : ""
              const on = n === idx
              return (
                <button
                  key={p.name}
                  disabled={p.kind !== "pick" && !ready}
                  onClick={() => go(n)}
                  aria-current={on ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-control px-2.5 py-2 text-left type-small font-medium whitespace-nowrap disabled:opacity-45",
                    on ? "bg-surface-soft text-text-primary" : "text-text-tertiary hover:bg-surface-soft hover:text-text-primary"
                  )}
                >
                  <span className={cn("grid size-[22px] shrink-0 place-items-center rounded-full border type-tiny", on ? "border-text-primary bg-text-primary text-white" : done ? "border-text-primary bg-white text-text-primary" : "border-field bg-white text-text-secondary")}>
                    {done && !on ? <Check className="size-3" /> : n + 1}
                  </span>
                  <span>
                    {p.name}
                    {sub && <small className="block type-tiny font-normal text-text-tertiary">{sub}</small>}
                  </span>
                </button>
              )
            })}
          </div>
        </aside>
        <section className="max-w-[700px]">
          {cur.kind === "pick" ? (
            <>
              <h1 className="type-title text-text-primary">{cur.title}</h1>
              {cur.sub && <p className="mt-1 type-small text-text-tertiary">{cur.sub}</p>}
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {(cur.opts ?? []).map((o) => (
                  <button
                    key={o[0]}
                    onClick={() => pick(cur.field ?? "", o[0])}
                    className={cn("flex flex-col gap-1.5 rounded-card border p-5 text-left hover:border-text-primary hover:bg-surface-sidebar", str(d, cur.field ?? "") === o[0] ? "border-text-primary bg-surface-soft" : "border-field bg-white")}
                  >
                    <b className="type-section text-text-primary">{o[1]}</b>
                    <span className="type-small text-text-tertiary">{o[2]}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h1 className="mb-5 type-title text-text-primary">{cur.name}</h1>
              {cur.kind === "photos"
                ? <PhotoPane cfg={cfg} d={d} set={set} />
                : <FormSections cfg={cfg} mod={mod} d={d} set={set} fields={cur.fields} heads={cur.secs.length > 1} />}
            </>
          )}
          {err && cur.kind === "form" && <div className="mt-5 rounded-control border border-field bg-surface-soft px-3 py-2.5 type-small text-text-primary">{err}</div>}
          {foot}
        </section>
      </div>
    </div>
  )
}
