"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, Settings } from "lucide-react"
import { useStore } from "@/lib/store"
import { fieldOf, optsOf } from "@/lib/fields"
import { loanText } from "@/lib/loan-view"
import { filterFields, passFilters } from "@/lib/filters"
import { LinkButton } from "@/components/ui/link-button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { PageHeader } from "@/components/common/page-header"
import { TabBar } from "@/components/common/tab-bar"
import { EmptyState } from "@/components/common/empty-state"
import { TableBox, Th, Td, Dash } from "@/components/common/table-box"
import { RecordRowActions } from "@/components/records/record-row-actions"
import { StatusPill } from "@/components/records/status-pill"

export function LoanList() {
  const { data, role } = useStore()
  const cfg = data.cfg
  const router = useRouter()
  const types = optsOf(cfg, fieldOf(cfg, "loan", "loanType")!).filter((o) => !o.archived)
  const [type, setType] = useState(types[0]?.id ?? "")
  const [q, setQ] = useState("")
  const [status, setStatus] = useState("")
  const [ff, setFf] = useState<Record<string, string>>({})

  const cols = cfg.loan.fields.filter((f) => f.table && !f.hidden && f.id !== "name" && f.id !== "phone")
  const needle = q.trim().toLowerCase()
  const rows = data.loans
    .filter((r) =>
      r.loanType === type && (!status || r.status === status) && passFilters(cfg, "loan", r, ff) &&
      (!needle || [r.name, r.phone, r.pincode, r.location].join(" ").toLowerCase().includes(needle))
    )
    .sort((a, b) => b.added.localeCompare(a.added))

  return (
    <>
      <PageHeader title="Loan leads">
        {role === "owner" && <LinkButton variant="secondary" size="icon" aria-label="Settings" title="Settings" href="/loans/settings"><Settings /></LinkButton>}
        <LinkButton href="/loans/new"><Plus /> New loan lead</LinkButton>
      </PageHeader>
      <TabBar value={type} onChange={setType} tabs={types.map((o) => ({ id: o.id, label: o.label, count: data.loans.filter((r) => r.loanType === o.id).length }))} />
      <div className="mb-3.5 flex flex-wrap gap-2">
        <Input className="max-w-xs flex-1 basis-56" placeholder="Search by name, mobile, pincode or location" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <NativeSelect className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Status</option>
          {cfg.loan.statuses.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </NativeSelect>
        {filterFields(cfg, "loan").map((f) => (
          <NativeSelect key={f.id} className="w-auto" value={ff[f.id] ?? ""} onChange={(e) => setFf({ ...ff, [f.id]: e.target.value })} aria-label={f.th || f.label}>
            <option value="">{(f.th || f.label).replace(/\s*\(.*\)/, "")}</option>
            {optsOf(cfg, f).filter((o) => !o.archived).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </NativeSelect>
        ))}
      </div>
      {rows.length === 0 ? (
        <TableBox><tbody><tr><td>{data.loans.length === 0 ? <EmptyState art="loan" title="No loan leads yet" text="Add your first loan lead to track it from documents to disbursal."><LinkButton href="/loans/new">New loan lead</LinkButton></EmptyState> : <EmptyState title="No loan leads found" text="Try clearing a filter, or add a new loan lead." />}</td></tr></tbody></TableBox>
      ) : (
        <>
          <p className="mb-2.5 type-tiny text-text-tertiary">{rows.length} shown</p>
          <TableBox>
            <thead><tr><Th>Customer</Th><Th>Status</Th>{cols.map((c) => <Th key={c.id}>{c.th || c.label}</Th>)}<Th className="sticky right-0 w-14 bg-white shadow-[-1px_0_0_var(--color-divider)]" /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} onClick={() => router.push(`/loans/${r.id}`)} className="group cursor-pointer border-b border-divider last:border-0 hover:bg-surface-sidebar">
                  <Td><div className="font-medium text-text-primary">{r.name}</div><div className="type-tiny text-text-tertiary">{r.phone}</div></Td>
                  <Td><StatusPill cfg={cfg} mod="loan" id={r.status} /></Td>
                  {cols.map((c) => <Td key={c.id}>{loanText(cfg, c, r) || <Dash />}</Td>)}
                  <Td className="sticky right-0 w-14 bg-white p-0 px-1.5 text-right shadow-[-1px_0_0_var(--color-divider)] group-hover:bg-surface-sidebar"><RecordRowActions kind="loan" id={r.id} /></Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        </>
      )}
    </>
  )
}
