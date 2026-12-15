"use client"

import { useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import type { DocStage, Lead, LeadDeal, Loan, LoanDeal } from "@/lib/types"
import { useStore } from "@/lib/store"
import { todayIso } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { Modal } from "@/components/common/modal"
import { AgreedFields, AgreedLine, Difference, LoanAgreedLine, MODES, isAmount, agreedTotal, checkAgreed, tidyAgreed } from "./deal-fields"
import { DocumentsEditor, checkRows, rowsToDocs, type DocRow } from "./documents-editor"

export type StageStatus = "Confirmed" | "Registry" | "Commission"
export type LoanStageStatus = "Disbursed" | "Commission"
// Property statuses that open a window, and loan statuses that open one
export const STAGE_STATUSES: string[] = ["Confirmed", "Registry", "Commission"]
export const LOAN_STAGE_STATUSES: string[] = ["Disbursed", "Commission"]
const STAGE_NAME: Record<StageStatus, DocStage> = { Confirmed: "Confirmed", Registry: "Registry done", Commission: "Commission received" }
const TITLE: Record<StageStatus, string> = { Confirmed: "Confirmed", Registry: "Registry done", Commission: "Commission received" }

const nowIso = () => new Date().toISOString()
const num = (v: string) => (v === "" ? null : Number(v))

function ErrorBox({ text }: { text: string }) {
  return text ? <div role="alert" className="rounded-control border border-danger bg-danger-soft px-3 py-2.5 type-small text-danger">{text}</div> : null
}
function Field({ id, label, optional, children }: { id: string; label: string; optional?: boolean; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block type-small text-text-tertiary" htmlFor={id}>{label}{optional && <span className="ml-1.5 type-tiny text-text-placeholder">optional</span>}</label>
      {children}
    </div>
  )
}
// "New status" picker shown at the top of every stage window, so the status can still be changed
export type StatusChoice = { id: string; label: string }
function StatusPick({ value, options, onPick }: { value: string; options: StatusChoice[]; onPick: (v: string) => void }) {
  return (
    <Field id="st_pick" label="New status">
      <NativeSelect id="st_pick" value={value} onChange={(e) => onPick(e.target.value)}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </NativeSelect>
    </Field>
  )
}
function Note({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field id="st_note" label="Remarks" optional><Textarea id="st_note" value={value} onChange={(e) => onChange(e.target.value)} placeholder="What happened?" /></Field>
  )
}
function Buttons({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  return (<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={onSave}>Save</Button></>)
}

// "Amount received", date and payment mode, shared by both lead types
function ReceivedFields({ agreed, amount, setAmount, date, setDate, mode, setMode, clear }: {
  agreed: number; amount: string; setAmount: (v: string) => void; date: string; setDate: (v: string) => void; mode: string; setMode: (v: string) => void; clear: () => void
}) {
  return (
    <>
      <Field id="cm_amt" label="Amount received (₹)">
        <Input id="cm_amt" type="number" min={0} value={amount} onChange={(e) => { setAmount(e.target.value); clear() }} />
        <div className="mt-1.5"><Difference agreed={agreed} received={Number(amount)} /></div>
      </Field>
      <Field id="cm_date" label="Received date"><Input id="cm_date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field id="cm_mode" label="Payment mode">
        <NativeSelect id="cm_mode" value={mode} onChange={(e) => { setMode(e.target.value); clear() }}>
          <option value="">Choose…</option>
          {MODES.map((m) => <option key={m} value={m}>{m}</option>)}
        </NativeSelect>
      </Field>
    </>
  )
}

// ---------------------------------------------------------------- property lead
// Window for Confirmed, Registry done and Commission received. Cancel leaves the status as it was.
export function LeadStageModal({ lead, to, remark, owner, options, onSwitch, open, onClose, onSaved }: {
  lead: Lead; to: StageStatus; remark: string; owner: boolean; options: StatusChoice[]; onSwitch: (to: string, remark: string) => void
  open: boolean; onClose: () => void; onSaved: () => void
}) {
  return open ? <StageBody key={to} lead={lead} to={to} remark={remark} owner={owner} options={options} onSwitch={onSwitch} onClose={onClose} onSaved={onSaved} /> : null
}

function StageBody({ lead, to, remark, owner, options, onSwitch, onClose, onSaved }: { lead: Lead; to: StageStatus; remark: string; owner: boolean; options: StatusChoice[]; onSwitch: (to: string, remark: string) => void; onClose: () => void; onSaved: () => void }) {
  const { update, uid } = useStore()
  // Guards against a double click saving twice
  const busy = useRef(false)
  const [deal, setDeal] = useState<LeadDeal>(lead.deal)
  const [rows, setRows] = useState<DocRow[]>([])
  const [err, setErr] = useState("")
  const [received, setReceived] = useState(lead.deal.received === null ? "" : String(lead.deal.received))
  const [rDate, setRDate] = useState(lead.deal.receivedDate || todayIso())
  const [mode, setMode] = useState(lead.deal.mode)
  const [note, setNote] = useState(remark)
  // On Registry done the commission may already have come in
  const [gotIt, setGotIt] = useState(lead.deal.received !== null)

  const save = () => {
    let next = deal
    if (owner && to === "Confirmed") {
      const m = checkAgreed(deal)
      if (m) { setErr(m); return }
      next = tidyAgreed(deal)
    }
    if (owner && (to === "Commission" || (to === "Registry" && gotIt))) {
      if (!isAmount(Number(received))) { setErr("Enter the amount received. It must be more than 0."); return }
      if (!rDate) { setErr("Choose the received date."); return }
      if (!mode) { setErr("Choose the payment mode."); return }
      next = { ...deal, received: Math.round(Number(received)), receivedDate: rDate, mode }
    }
    const bad = checkRows(rows)
    if (bad) { setErr(bad); return }
    const entry = { id: uid(), date: todayIso(), at: nowIso(), type: "status" as const, from: lead.status, to, remark: note.trim(), amount: 0 }
    const docs = rowsToDocs(rows, STAGE_NAME[to])
    if (busy.current) return
    busy.current = true
    update((s) => {
      const r = s.leads.find((x) => x.id === lead.id)
      if (!r) return
      r.log.unshift(entry)
      r.status = to
      r.deal = next
      r.docs.push(...docs)
      r.lostReason = ""
      r.lostNote = ""
    })
    onSaved()
    onClose()
    toast.success("Status updated")
  }

  return (
    <Modal open onClose={onClose} title={TITLE[to]} sub={lead.name} footer={<Buttons onClose={onClose} onSave={save} />}>
      <StatusPick value={to} options={options} onPick={(v) => onSwitch(v, note)} />
      {owner && to === "Confirmed" && <AgreedFields deal={deal} onChange={(d) => { setDeal(d); setErr("") }} />}
      {to === "Registry" && (
        <Field id="rg_date" label="Registry date" optional><Input id="rg_date" type="date" value={deal.registryDate} onChange={(e) => setDeal({ ...deal, registryDate: e.target.value })} /></Field>
      )}
      {owner && to === "Registry" && (
        <div>
          <span className="mb-1.5 block type-small text-text-tertiary">Commission received?</span>
          <div role="radiogroup" aria-label="Commission received" className="flex gap-2">
            {[["yes", "Yes"], ["no", "No"]].map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={gotIt === (v === "yes")} onClick={() => { setGotIt(v === "yes"); setErr("") }}
                className={`rounded-control border px-4 py-2 type-small ${gotIt === (v === "yes") ? "border-brand-purple bg-surface-sidebar font-medium text-text-primary" : "border-field text-text-secondary"}`}>{l}</button>
            ))}
          </div>
        </div>
      )}
      {owner && to === "Registry" && gotIt && (
        <>
          <AgreedLine deal={lead.deal} />
          <ReceivedFields agreed={agreedTotal(lead.deal)} amount={received} setAmount={setReceived} date={rDate} setDate={setRDate} mode={mode} setMode={setMode} clear={() => setErr("")} />
        </>
      )}
      {owner && to === "Commission" && (
        <>
          <AgreedLine deal={lead.deal} />
          <ReceivedFields agreed={agreedTotal(lead.deal)} amount={received} setAmount={setReceived} date={rDate} setDate={setRDate} mode={mode} setMode={setMode} clear={() => setErr("")} />
        </>
      )}
      <DocumentsEditor rows={rows} onChange={setRows} uid={uid} error={err} onError={setErr} />
      <Note value={note} onChange={setNote} />
    </Modal>
  )
}

// "Edit commission": fix any figure without changing the status
export function CommissionEditModal({ lead, open, onClose }: { lead: Lead; open: boolean; onClose: () => void }) {
  return open ? <EditBody lead={lead} onClose={onClose} /> : null
}

function EditBody({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { update, uid } = useStore()
  // Guards against a double click saving twice
  const busy = useRef(false)
  const [deal, setDeal] = useState<LeadDeal>(lead.deal)
  const [received, setReceived] = useState(lead.deal.received === null ? "" : String(lead.deal.received))
  const [err, setErr] = useState("")

  const save = () => {
    // Everything is optional here, but whatever is filled must make sense
    if (deal.commissionFrom) { const m = checkAgreed(deal); if (m) { setErr(m); return } }
    if (received !== "" && !isAmount(Number(received))) { setErr("Amount received must be more than 0."); return }
    if (received !== "" && (!deal.receivedDate || !deal.mode)) { setErr("Choose the received date and the payment mode."); return }
    const next = { ...(deal.commissionFrom ? tidyAgreed(deal) : deal), received: received === "" ? null : Math.round(Number(received)) }
    const entry = { id: uid(), date: todayIso(), at: nowIso(), type: "remark" as const, from: lead.status, to: lead.status, remark: "Commission details edited.", amount: 0 }
    if (busy.current) return
    busy.current = true
    update((s) => { const r = s.leads.find((x) => x.id === lead.id); if (r) { r.deal = next; r.log.unshift(entry) } })
    onClose()
    toast.success("Commission updated")
  }

  return (
    <Modal open onClose={onClose} title="Edit commission" sub={lead.name} footer={<Buttons onClose={onClose} onSave={save} />}>
      <AgreedFields deal={deal} onChange={(d) => { setDeal(d); setErr("") }} />
      <Field id="ed_rg" label="Registry date" optional><Input id="ed_rg" type="date" value={deal.registryDate} onChange={(e) => setDeal({ ...deal, registryDate: e.target.value })} /></Field>
      <ReceivedFields agreed={agreedTotal(deal)} amount={received} setAmount={setReceived} date={deal.receivedDate} setDate={(v) => setDeal({ ...deal, receivedDate: v })} mode={deal.mode} setMode={(v) => setDeal({ ...deal, mode: v })} clear={() => setErr("")} />
      <ErrorBox text={err} />
    </Modal>
  )
}

// ---------------------------------------------------------------- loan lead
// Window for Disbursed and Commission received
export function LoanStageModal({ loan, to, remark, owner, options, onSwitch, open, onClose, onSaved }: {
  loan: Loan; to: LoanStageStatus; remark: string; owner: boolean; options: StatusChoice[]; onSwitch: (to: string, remark: string) => void
  open: boolean; onClose: () => void; onSaved: () => void
}) {
  return open ? <LoanStageBody key={to} loan={loan} to={to} remark={remark} owner={owner} options={options} onSwitch={onSwitch} onClose={onClose} onSaved={onSaved} /> : null
}

function LoanStageBody({ loan, to, remark, owner, options, onSwitch, onClose, onSaved }: { loan: Loan; to: LoanStageStatus; remark: string; owner: boolean; options: StatusChoice[]; onSwitch: (to: string, remark: string) => void; onClose: () => void; onSaved: () => void }) {
  const { update, uid } = useStore()
  // Guards against a double click saving twice
  const busy = useRef(false)
  const d0 = loan.deal
  const [dAmt, setDAmt] = useState(d0.disbursed === null ? "" : String(d0.disbursed))
  const [dDate, setDDate] = useState(d0.disbursedDate || todayIso())
  const [comm, setComm] = useState(d0.commission === null ? "" : String(d0.commission))
  const [received, setReceived] = useState(d0.received === null ? "" : String(d0.received))
  const [rDate, setRDate] = useState(d0.receivedDate || todayIso())
  const [mode, setMode] = useState(d0.mode)
  const [rows, setRows] = useState<DocRow[]>([])
  const [err, setErr] = useState("")
  const [note, setNote] = useState(remark)

  const save = () => {
    let next: LoanDeal = d0
    if (to === "Disbursed") {
      if (!isAmount(Number(dAmt))) { setErr("Enter the disbursed amount. It must be more than 0."); return }
      if (!dDate) { setErr("Choose the disbursed date."); return }
      if (owner && !isAmount(Number(comm))) { setErr("Enter the commission amount. It must be more than 0."); return }
      next = { ...d0, disbursed: Math.round(Number(dAmt)), disbursedDate: dDate, commission: owner ? Math.round(Number(comm)) : d0.commission }
    } else if (owner) {
      if (!isAmount(Number(received))) { setErr("Enter the amount received. It must be more than 0."); return }
      if (!rDate) { setErr("Choose the received date."); return }
      if (!mode) { setErr("Choose the payment mode."); return }
      next = { ...d0, received: Math.round(Number(received)), receivedDate: rDate, mode }
    }
    const bad = checkRows(rows)
    if (bad) { setErr(bad); return }
    const entry = { id: uid(), date: todayIso(), at: nowIso(), type: "status" as const, from: loan.status, to, remark: note.trim(), amount: 0 }
    const docs = rowsToDocs(rows, to === "Disbursed" ? "Disbursed" : "Commission received")
    if (busy.current) return
    busy.current = true
    update((s) => {
      const r = s.loans.find((x) => x.id === loan.id)
      if (!r) return
      r.log.unshift(entry)
      r.status = to
      r.deal = next
      r.docs.push(...docs)
    })
    onSaved()
    onClose()
    toast.success("Status updated")
  }

  return (
    <Modal open onClose={onClose} title={to === "Disbursed" ? "Disbursed" : "Commission received"} sub={loan.name} footer={<Buttons onClose={onClose} onSave={save} />}>
      <StatusPick value={to} options={options} onPick={(v) => onSwitch(v, note)} />
      {to === "Disbursed" && (
        <>
          <Field id="ds_amt" label="Disbursed amount (₹)"><Input id="ds_amt" type="number" min={0} value={dAmt} onChange={(e) => { setDAmt(e.target.value); setErr("") }} /></Field>
          <Field id="ds_date" label="Disbursed date"><Input id="ds_date" type="date" value={dDate} onChange={(e) => setDDate(e.target.value)} /></Field>
          {owner && <Field id="ds_comm" label="Commission amount (₹)"><Input id="ds_comm" type="number" min={0} value={comm} onChange={(e) => { setComm(e.target.value); setErr("") }} /></Field>}
        </>
      )}
      {to === "Commission" && owner && (
        <>
          <LoanAgreedLine amount={d0.commission} />
          <ReceivedFields agreed={d0.commission ?? 0} amount={received} setAmount={setReceived} date={rDate} setDate={setRDate} mode={mode} setMode={setMode} clear={() => setErr("")} />
        </>
      )}
      <DocumentsEditor rows={rows} onChange={setRows} uid={uid} error={err} onError={setErr} />
      <Note value={note} onChange={setNote} />
    </Modal>
  )
}

export function LoanCommissionEditModal({ loan, open, onClose }: { loan: Loan; open: boolean; onClose: () => void }) {
  return open ? <LoanEditBody loan={loan} onClose={onClose} /> : null
}

function LoanEditBody({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const { update, uid } = useStore()
  // Guards against a double click saving twice
  const busy = useRef(false)
  const [d, setD] = useState<LoanDeal>(loan.deal)
  const [err, setErr] = useState("")
  const set = (p: Partial<LoanDeal>) => { setD({ ...d, ...p }); setErr("") }

  const save = () => {
    for (const v of [d.disbursed, d.commission, d.received]) if (v !== null && !isAmount(v)) { setErr("Amounts must be more than 0."); return }
    if (d.received !== null && (!d.receivedDate || !d.mode)) { setErr("Choose the received date and the payment mode."); return }
    const entry = { id: uid(), date: todayIso(), at: nowIso(), type: "remark" as const, from: loan.status, to: loan.status, remark: "Commission details edited.", amount: 0 }
    if (busy.current) return
    busy.current = true
    update((s) => { const r = s.loans.find((x) => x.id === loan.id); if (r) { r.deal = d; r.log.unshift(entry) } })
    onClose()
    toast.success("Commission updated")
  }

  return (
    <Modal open onClose={onClose} title="Edit commission" sub={loan.name} footer={<Buttons onClose={onClose} onSave={save} />}>
      <Field id="le_da" label="Disbursed amount (₹)" optional><Input id="le_da" type="number" min={0} value={d.disbursed ?? ""} onChange={(e) => set({ disbursed: num(e.target.value) })} /></Field>
      <Field id="le_dd" label="Disbursed date" optional><Input id="le_dd" type="date" value={d.disbursedDate} onChange={(e) => set({ disbursedDate: e.target.value })} /></Field>
      <Field id="le_cm" label="Commission amount (₹)" optional><Input id="le_cm" type="number" min={0} value={d.commission ?? ""} onChange={(e) => set({ commission: num(e.target.value) })} /></Field>
      <ReceivedFields agreed={d.commission ?? 0} amount={d.received === null ? "" : String(d.received)} setAmount={(v) => set({ received: num(v) })} date={d.receivedDate} setDate={(v) => set({ receivedDate: v })} mode={d.mode} setMode={(v) => set({ mode: v })} clear={() => setErr("")} />
      <ErrorBox text={err} />
    </Modal>
  )
}
