"use client"

import { useState } from "react"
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

const COMMISSION = "Commission"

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
export function RecordStatusDialog({ kind, id, mode, open, onClose }: { kind: "lead" | "loan"; id: string; mode: "status" | "remark"; open: boolean; onClose: () => void }) {
  const { data } = useStore()
  const rec = (kind === "lead" ? data.leads : data.loans).find((x) => x.id === id)
  return (
    <Modal open={open && !!rec} onClose={onClose} title={mode === "remark" ? "Add remark" : "Change status"} sub={rec?.name}>
      {rec && <RecordBody kind={kind} rec={rec} mode={mode} onClose={onClose} />}
    </Modal>
  )
}

function RecordBody({ kind, rec, mode, onClose }: { kind: "lead" | "loan"; rec: Lead | Loan; mode: "status" | "remark"; onClose: () => void }) {
  const { data, role, update, uid } = useStore()
  const owner = role === "owner"
  const [to, setTo] = useState(rec.status)
  const [remark, setRemark] = useState("")
  const [amount, setAmount] = useState("")
  const [err, setErr] = useState("")
  const statuses = data.cfg[kind].statuses.filter((s) => !s.archived || s.id === rec.status)

  const save = () => {
    const text = remark.trim()
    const isRemark = mode === "remark" || to === rec.status
    if (isRemark && !text) { setErr(mode === "remark" ? "Write a remark first." : "Choose a different status, or write a remark."); return }
    const withAmount = !isRemark && to === COMMISSION && owner
    if (withAmount && !(Number(amount) > 0)) { setErr("Enter the commission amount you received."); return }
    const entry = { id: uid(), date: todayIso(), type: isRemark ? "remark" as const : "status" as const, from: rec.status, to: isRemark ? rec.status : to, remark: text, amount: withAmount ? Number(amount) : 0 }
    update((s) => {
      const list: (Lead | Loan)[] = kind === "lead" ? s.leads : s.loans
      const r = list.find((x) => x.id === rec.id)
      if (!r) return
      r.log.unshift(entry)
      if (!isRemark) r.status = to
    })
    onClose()
    toast.success(isRemark ? "Remark added" : "Status updated")
  }

  return (
    <>
      <div className="grid gap-3.5">
        {mode === "status" && (
          <div>
            <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sc_to">New status</label>
            <NativeSelect id="sc_to" value={to} onChange={(e) => { setTo(e.target.value); setErr("") }}>
              {statuses.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </NativeSelect>
          </div>
        )}
        {mode === "status" && to === COMMISSION && to !== rec.status && owner && (
          <div>
            <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sc_am">Commission received (₹)</label>
            <Input id="sc_am" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="For example, 25000" />
          </div>
        )}
        <div>
          <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sc_rm">Remarks{mode === "status" && <span className="ml-1.5 type-tiny text-text-placeholder">optional</span>}</label>
          <Textarea id="sc_rm" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="What happened?" />
        </div>
        {err && <div className="rounded-control border border-field bg-surface-soft px-3 py-2.5 type-small text-text-primary">{err}</div>}
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save}>Save</Button>
      </div>
    </>
  )
}

