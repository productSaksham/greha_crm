"use client"

import { useState } from "react"
import { toast } from "sonner"
import type { Lead, Loan } from "@/lib/types"
import { useStore } from "@/lib/store"
import { statusLabel } from "@/lib/fields"
import { dateTxt, rupees, todayIso } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { Card } from "@/components/common/card"
import { Modal } from "@/components/common/modal"
import { StatusPill } from "./status-pill"

type Kind = "lead" | "loan"
type Rec = Lead | Loan

const COMMISSION = "Commission"

// Status card, "Change status" and "Add remark" windows, and the activity list
export function StatusAndActivity({ kind, rec }: { kind: Kind; rec: Rec }) {
  const { data, role, update, uid } = useStore()
  const cfg = data.cfg
  const [mode, setMode] = useState<"status" | "remark" | null>(null)
  const [to, setTo] = useState(rec.status)
  const [remark, setRemark] = useState("")
  const [amount, setAmount] = useState("")
  const [err, setErr] = useState("")
  const owner = role === "owner"

  const commission = rec.log.reduce((a, e) => a + (Number(e.amount) || 0), 0)
  const statuses = cfg[kind].statuses.filter((s) => !s.archived || s.id === rec.status)

  const open = (m: "status" | "remark") => { setMode(m); setTo(rec.status); setRemark(""); setAmount(""); setErr("") }
  const close = () => setMode(null)

  const save = () => {
    const text = remark.trim()
    const isRemark = mode === "remark" || to === rec.status
    if (isRemark && !text) { setErr(mode === "remark" ? "Write a remark first." : "Choose a different status, or write a remark."); return }
    const withAmount = !isRemark && to === COMMISSION && owner
    if (withAmount && !(Number(amount) > 0)) { setErr("Enter the commission amount you received."); return }
    const entry = { id: uid(), date: todayIso(), type: isRemark ? "remark" as const : "status" as const, from: rec.status, to: isRemark ? rec.status : to, remark: text, amount: withAmount ? Number(amount) : 0 }
    update((s) => {
      const list: Rec[] = kind === "lead" ? s.leads : s.loans
      const r = list.find((x) => x.id === rec.id)
      if (!r) return
      r.log.unshift(entry)
      if (!isRemark) r.status = to
    })
    close()
    toast.success(isRemark ? "Remark added" : "Status updated")
  }

  return (
    <>
      <Card title="Status">
        <div className="mb-3.5"><StatusPill cfg={cfg} mod={kind} id={rec.status} /></div>
        <Button variant="secondary" onClick={() => open("status")}>Change status</Button>
        {owner && commission > 0 && (
          <p className="mt-3.5 type-tiny text-text-tertiary">Commission received so far: <b className="text-text-primary">{rupees(commission)}</b></p>
        )}
      </Card>

      <Card title="Activity" action={<Button size="sm" variant="secondary" onClick={() => open("remark")}>Add remark</Button>}>
        {rec.log.length === 0 && <p className="type-small text-text-tertiary">Nothing yet. Change the status or add a remark.</p>}
        {rec.log.map((e) => (
          <div key={e.id} className="border-t border-divider py-3 first:border-t-0 first:pt-0">
            <div className="flex justify-between gap-2.5">
              <span className="type-small font-medium text-text-primary">
                {e.type === "status" ? `${statusLabel(cfg, kind, e.from ?? "")} → ${statusLabel(cfg, kind, e.to ?? "")}` : "Remark"}
              </span>
              <span className="type-tiny text-text-tertiary">{dateTxt(e.date)}</span>
            </div>
            {owner && e.amount > 0 && <div className="mt-0.5 type-small font-medium text-text-primary">Commission {rupees(e.amount)}</div>}
            {e.remark && <p className="mt-1 whitespace-pre-wrap type-small text-text-secondary">{e.remark}</p>}
          </div>
        ))}
      </Card>

      <Modal open={mode !== null} onClose={close} title={mode === "remark" ? "Add remark" : "Change status"} sub={rec.name}>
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
        <div className="flex justify-end gap-2.5">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </div>
      </Modal>
    </>
  )
}
