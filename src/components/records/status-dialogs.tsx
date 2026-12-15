"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import type { Lead, Loan } from "@/lib/types"
import { useStore } from "@/lib/store"
import { propName, typeLabel } from "@/lib/inventory"
import { todayIso } from "@/lib/format"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { Modal } from "@/components/common/modal"
import { StatusPill } from "./status-pill"
import { LOAN_STAGE_STATUSES, LeadStageModal, LoanStageModal, STAGE_STATUSES, type LoanStageStatus, type StageStatus } from "@/components/leads/lead-status-modals"

const LOST_REASONS = ["Bought elsewhere", "Budget mismatch", "Not serious", "Deal broke", "Other"]

// "Change status" window for a property: pick one status from a list
export function InventoryStatusDialog({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const { data } = useStore()
  const i = data.inv.find((x) => x.id === id)
  return (
    <Modal open={open && !!i} onClose={onClose} title="Change status" sub={i ? `${propName(data.cfg, i)} · ${typeLabel(data.cfg, i)}` : ""}>
      {i && <InventoryBody id={id} onClose={onClose} />}
    </Modal>
  )
}

function InventoryBody({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, update } = useStore()
  const cfg = data.cfg
  const i = data.inv.find((x) => x.id === id)!
  const [to, setTo] = useState(i.status)
  const statuses = cfg.inv.statuses.filter((s) => !s.archived || s.id === i.status)

  const save = () => {
    onClose()
    if (to === i.status) return
    update((s) => { const r = s.inv.find((x) => x.id === id); if (r) r.status = to })
    toast.success("Status updated")
  }

  return (
    <>
      <div role="radiogroup" aria-label="Status" className="grid gap-2">
        {statuses.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={to === s.id}
            onClick={() => setTo(s.id)}
            className={cn("flex w-full items-center gap-3 rounded-control border border-field bg-white px-3.5 py-3 text-left outline-none hover:bg-surface-sidebar focus-visible:ring-3 focus-visible:ring-ring/40", to === s.id && "border-brand-purple shadow-[inset_0_0_0_1px_var(--color-brand-purple)]")}
          >
            <span className={cn("relative size-[18px] shrink-0 rounded-full border-[1.5px] border-field", to === s.id && "border-brand-purple after:absolute after:inset-[3px] after:rounded-full after:bg-brand-purple")} />
            <StatusPill cfg={cfg} mod="inv" id={s.id} listing={i.listing} />
          </button>
        ))}
      </div>
      <p className="type-tiny text-text-tertiary">Only {cfg.inv.statuses.find((s) => s.id === "Available")?.label ?? "Available"} properties show up as matches for leads.</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save}>Save</Button>
      </div>
    </>
  )
}

// "Change status" or "Add remark" window for a lead or loan lead. Writes an entry to its activity log.
// Statuses that need money details (property: Confirmed, Registry done, Commission received; loan: Disbursed,
// Commission received) hand over to their own window after "Save".
export function RecordStatusDialog({ kind, id, mode, open, onClose }: { kind: "lead" | "loan"; id: string; mode: "status" | "remark"; open: boolean; onClose: () => void }) {
  const { data, role } = useStore()
  const rec = (kind === "lead" ? data.leads : data.loans).find((x) => x.id === id)
  const [stage, setStage] = useState<{ to: string; remark: string } | null>(null)
  // What the plain window starts with (after coming back from a money window)
  const [pre, setPre] = useState<{ to: string; remark: string } | null>(null)
  const owner = role === "owner"
  const stages = kind === "lead" ? STAGE_STATUSES : LOAN_STAGE_STATUSES
  const options = rec ? data.cfg[kind].statuses.filter((s) => !s.archived || s.id === rec.status).map((s) => ({ id: s.id, label: s.label })) : []
  const done = () => { setStage(null); setPre(null); onClose() }
  // Choosing another status inside a money window: money statuses stay there, the rest go back to the plain window
  const switchTo = (to: string, remark: string) => {
    if (stages.includes(to) && to !== rec?.status) setStage({ to, remark })
    else { setPre({ to, remark }); setStage(null) }
  }
  return (
    <>
      {open && rec && !stage && <RecordBody key={pre?.to ?? "start"} kind={kind} rec={rec} mode={mode} start={pre} onClose={done} onStage={(to, remark) => setStage({ to, remark })} />}
      {kind === "lead" && rec && stage && (
        <LeadStageModal lead={rec as Lead} to={stage.to as StageStatus} remark={stage.remark} owner={owner} options={options} onSwitch={switchTo} open onClose={done} onSaved={() => setStage(null)} />
      )}
      {kind === "loan" && rec && stage && (
        <LoanStageModal loan={rec as Loan} to={stage.to as LoanStageStatus} remark={stage.remark} owner={owner} options={options} onSwitch={switchTo} open onClose={done} onSaved={() => setStage(null)} />
      )}
    </>
  )
}

function RecordBody({ kind, rec, mode, start, onClose, onStage }: { kind: "lead" | "loan"; rec: Lead | Loan; mode: "status" | "remark"; start: { to: string; remark: string } | null; onClose: () => void; onStage: (to: string, remark: string) => void }) {
  const { data, update, uid } = useStore()
  const busy = useRef(false)
  const [to, setTo] = useState(start?.to ?? rec.status)
  const [remark, setRemark] = useState(start?.remark ?? "")
  const [err, setErr] = useState("")
  const [reason, setReason] = useState("")
  const [reasonNote, setReasonNote] = useState("")
  const statuses = data.cfg[kind].statuses.filter((s) => !s.archived || s.id === rec.status)

  const save = () => {
    const text = remark.trim()
    // Picking the same status again counts as a remark
    const isRemark = mode === "remark" || to === rec.status
    if (isRemark && !text) { setErr(mode === "remark" ? "Write a remark first." : "Choose a different status, or write a remark."); return }
    const stages = kind === "lead" ? STAGE_STATUSES : LOAN_STAGE_STATUSES
    if (!isRemark && stages.includes(to)) { onStage(to, text); return }
    const lost = kind === "lead" && !isRemark && to === "Lost"
    if (lost && !reason) { setErr("Choose why the lead was lost."); return }
    if (lost && reason === "Other" && !reasonNote.trim()) { setErr("Write the reason."); return }
    const lostText = lost ? `Reason: ${reason === "Other" ? reasonNote.trim() : reason}` : ""
    const entry = {
      id: uid(), date: todayIso(), at: new Date().toISOString(), type: isRemark ? "remark" as const : "status" as const,
      from: rec.status, to: isRemark ? rec.status : to, remark: [lostText, text].filter(Boolean).join(". "), amount: 0,
    }
    if (busy.current) return
    busy.current = true
    update((s) => {
      const list: (Lead | Loan)[] = kind === "lead" ? s.leads : s.loans
      const r = list.find((x) => x.id === rec.id)
      if (!r) return
      r.log.unshift(entry)
      if (!isRemark) r.status = to
      // The "lost" reason only lives while the lead is lost
      if (!isRemark && "lostReason" in r) { r.lostReason = lost ? reason : ""; r.lostNote = lost && reason === "Other" ? reasonNote.trim() : "" }
    })
    onClose()
    toast.success(isRemark ? "Remark added" : "Status updated")
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={mode === "remark" ? "Add remark" : "Change status"}
      sub={rec.name}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}
    >
      {mode === "status" && (
        <div>
          <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sc_to">New status</label>
          <NativeSelect id="sc_to" value={to} onChange={(e) => {
            const v = e.target.value
            setErr("")
            // Statuses that need money details open their fields straight away
            if ((kind === "lead" ? STAGE_STATUSES : LOAN_STAGE_STATUSES).includes(v) && v !== rec.status) onStage(v, remark.trim())
            else setTo(v)
          }}>
            {statuses.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </NativeSelect>
        </div>
      )}
      {mode === "status" && kind === "lead" && to === "Lost" && to !== rec.status && (
        <div className="grid gap-2.5">
          <div>
            <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sc_lr">Reason</label>
            <NativeSelect id="sc_lr" value={reason} onChange={(e) => { setReason(e.target.value); setErr("") }}>
              <option value="">Choose…</option>
              {LOST_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </NativeSelect>
          </div>
          {reason === "Other" && <Input aria-label="Other reason" value={reasonNote} onChange={(e) => setReasonNote(e.target.value)} placeholder="Write the reason" />}
        </div>
      )}
      <div>
        <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sc_rm">Remarks{mode === "status" && <span className="ml-1.5 type-tiny text-text-placeholder">optional</span>}</label>
        <Textarea id="sc_rm" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="What happened?" />
      </div>
      {err && <div role="alert" className="rounded-control border border-field bg-surface-soft px-3 py-2.5 type-small text-text-primary">{err}</div>}
    </Modal>
  )
}
