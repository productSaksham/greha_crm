"use client"

import { useRef, useState, type ReactNode } from "react"
import { Download, Eye, FileText, Image as ImageIcon, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import type { Lead, LeadDoc, Loan } from "@/lib/types"
import { useStore } from "@/lib/store"
import { dateTxt, rupees } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Card, KeyValues } from "@/components/common/card"
import { Modal } from "@/components/common/modal"
import { agreedTotal } from "./deal-fields"
import { DocumentsEditor, blankRow, checkRows, rowsToDocs, type DocRow } from "./documents-editor"
import { CommissionEditModal, LoanCommissionEditModal } from "./lead-status-modals"

const kb = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB")

// "₹Y short" in red or "₹Y extra" in green; nothing when equal
function Gap({ agreed, got }: { agreed: number; got: number }): ReactNode {
  if (!agreed || got === agreed) return null
  return got < agreed
    ? <span className="font-medium text-danger">{rupees(agreed - got)} short</span>
    : <span className="font-medium text-success">{rupees(got - agreed)} extra</span>
}

function CommissionShell({ rows, empty, onEdit, children }: { rows: [string, ReactNode][]; empty: string; onEdit: () => void; children: ReactNode }) {
  return (
    <Card title="Commission" action={<Button size="sm" variant="secondary" onClick={onEdit}>Edit</Button>}>
      {rows.length ? <KeyValues rows={rows} /> : <p className="type-small text-text-tertiary">{empty}</p>}
      {children}
    </Card>
  )
}

// Property lead: commission figures (owner only)
export function CommissionCard({ lead }: { lead: Lead }) {
  const { role } = useStore()
  const [edit, setEdit] = useState(false)
  if (role !== "owner") return null
  const d = lead.deal
  const total = agreedTotal(d)
  const rows: [string, ReactNode][] = []
  if (d.commissionFrom) rows.push(["Commission from", d.commissionFrom])
  if (total) rows.push(["Commission agreed", d.commissionFrom === "Both" ? `Buyer ${rupees(d.buyer ?? 0)} · Seller ${rupees(d.seller ?? 0)} · Total ${rupees(total)}` : rupees(total)])
  if (d.value !== null) rows.push(["Deal value", rupees(d.value)])
  if (d.registryDate) rows.push(["Registry date", dateTxt(d.registryDate)])
  if (d.received !== null) {
    rows.push(["Commission received", `${rupees(d.received)}${d.receivedDate ? " · " + dateTxt(d.receivedDate) : ""}`])
    if (d.mode) rows.push(["Payment mode", d.mode])
    if (total && d.received !== total) rows.push(["Difference", <Gap key="g" agreed={total} got={d.received} />])
  }
  return (
    <CommissionShell rows={rows} empty="Nothing entered yet. It is added when the deal is confirmed." onEdit={() => setEdit(true)}>
      <CommissionEditModal lead={lead} open={edit} onClose={() => setEdit(false)} />
    </CommissionShell>
  )
}

// Loan lead: commission figures (owner only)
export function LoanCommissionCard({ loan }: { loan: Loan }) {
  const { role } = useStore()
  const [edit, setEdit] = useState(false)
  if (role !== "owner") return null
  const d = loan.deal
  const rows: [string, ReactNode][] = []
  if (d.disbursed !== null) rows.push(["Disbursed", `${rupees(d.disbursed)}${d.disbursedDate ? " · " + dateTxt(d.disbursedDate) : ""}`])
  if (d.commission !== null) rows.push(["Commission agreed", rupees(d.commission)])
  if (d.received !== null) {
    rows.push(["Commission received", `${rupees(d.received)}${d.receivedDate ? " · " + dateTxt(d.receivedDate) : ""}`])
    if (d.mode) rows.push(["Payment mode", d.mode])
    if (d.commission && d.received !== d.commission) rows.push(["Difference", <Gap key="g" agreed={d.commission} got={d.received} />])
  }
  return (
    <CommissionShell rows={rows} empty="Nothing entered yet. It is added when the loan reaches Disbursed." onEdit={() => setEdit(true)}>
      <LoanCommissionEditModal loan={loan} open={edit} onClose={() => setEdit(false)} />
    </CommissionShell>
  )
}

// Documents list with View, Download, Delete and "Add document" (property and loan leads)
export function DocumentsCard({ kind, rec }: { kind: "lead" | "loan"; rec: Lead | Loan }) {
  const { update } = useStore()
  const [add, setAdd] = useState(false)
  const [del, setDel] = useState<LeadDoc | null>(null)

  const remove = () => {
    if (!del) return
    const id = del.id
    setDel(null)
    update((s) => { const r = (kind === "lead" ? s.leads : s.loans).find((x) => x.id === rec.id); if (r) r.docs = r.docs.filter((x) => x.id !== id) })
    toast.success("Document deleted")
  }
  const dl = (u: string) => (u.startsWith("data:") ? u : u + (u.includes("?") ? "&" : "?") + "download=")

  return (
    <Card title="Documents" action={<Button size="sm" variant="secondary" onClick={() => setAdd(true)}><Plus /> Add document</Button>}>
      {rec.docs.length === 0 && <p className="type-small text-text-tertiary">No documents yet.</p>}
      {rec.docs.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center gap-3 border-t border-divider py-3 first:border-t-0 first:pt-0">
          <span className="text-text-tertiary">{d.type === "pdf" ? <FileText className="size-5" /> : <ImageIcon className="size-5" />}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate type-small font-medium text-text-primary">{d.title}</div>
            <div className="type-tiny text-text-tertiary">{d.stage} · {dateTxt(d.date)} · {kb(d.size)}</div>
          </div>
          <div className="flex gap-1.5">
            <a href={d.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-control border border-field px-2.5 type-small text-text-primary hover:bg-surface-sidebar"><Eye className="size-4" /> View</a>
            <a href={dl(d.url)} download={d.name || d.title} className="inline-flex h-8 items-center gap-1 rounded-control border border-field px-2.5 type-small text-text-primary hover:bg-surface-sidebar"><Download className="size-4" /> Download</a>
            <Button size="sm" variant="ghost" aria-label={`Delete ${d.title}`} onClick={() => setDel(d)}><Trash2 /> Delete</Button>
          </div>
        </div>
      ))}
      {add && <AddBody kind={kind} rec={rec} onClose={() => setAdd(false)} />}
      <Modal
        open={!!del}
        onClose={() => setDel(null)}
        title="Delete this document?"
        footer={<><Button variant="secondary" onClick={() => setDel(null)}>Cancel</Button><Button variant="destructive" onClick={remove}>Delete</Button></>}
      >
        <p className="type-small text-text-secondary"><b className="text-text-primary">{del?.title}</b> will be removed. This can&apos;t be undone.</p>
      </Modal>
    </Card>
  )
}

function AddBody({ kind, rec, onClose }: { kind: "lead" | "loan"; rec: Lead | Loan; onClose: () => void }) {
  const { update, uid } = useStore()
  const busy = useRef(false)
  const [rows, setRows] = useState<DocRow[]>([blankRow(uid())])
  const [err, setErr] = useState("")
  const save = () => {
    const bad = checkRows(rows)
    if (bad) { setErr(bad); return }
    const docs = rowsToDocs(rows, "Added later")
    if (busy.current) return
    busy.current = true
    update((s) => { const r = (kind === "lead" ? s.leads : s.loans).find((x) => x.id === rec.id); if (r) r.docs.push(...docs) })
    onClose()
    toast.success("Document added")
  }
  return (
    <Modal open onClose={onClose} title="Add document" sub={rec.name} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <DocumentsEditor rows={rows} onChange={setRows} uid={uid} error={err} onError={setErr} />
    </Modal>
  )
}
