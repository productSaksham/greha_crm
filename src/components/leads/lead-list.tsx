"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, Settings } from "lucide-react"
import { useStore } from "@/lib/store"
import { customText } from "@/lib/fields"
import { budgetTxt, reqShort } from "@/lib/matching"
import { leadLocTxt, leadSizeTxt, leadTypeTxt } from "@/lib/lead-view"
import { filterFields, passFilters } from "@/lib/filters"
import { INTENTS } from "@/lib/intents"
import { locLabel } from "@/lib/fields"
import { LinkButton } from "@/components/ui/link-button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { PageHeader } from "@/components/common/page-header"
import { TabBar } from "@/components/common/tab-bar"
import { EmptyState } from "@/components/common/empty-state"
import { TableBox, Th, Td, Dash } from "@/components/common/table-box"
import { RecordRowActions } from "@/components/records/record-row-actions"
import { StatusPill } from "@/components/records/status-pill"
import { MatchCount } from "./match-parts"

export function LeadList() {
  const { data, role } = useStore()
  const cfg = data.cfg
  const router = useRouter()
  const [intent, setIntent] = useState<string>("Buy")
  const [q, setQ] = useState("")
  const [cat, setCat] = useState("")
  const [status, setStatus] = useState("")
  const [ff, setFf] = useState<Record<string, string>>({})

  const needle = q.trim().toLowerCase()
  const rows = data.leads
    .filter((l) =>
      l.intent === intent && (!cat || l.cat === cat) && (!status || l.status === status) && passFilters(cfg, "lead", l, ff) &&
      (!needle || (l.name + " " + l.phone + " " + reqShort(cfg, l) + " " + l.req.locs.map((x) => locLabel(cfg, x)).join(" ")).toLowerCase().includes(needle))
    )
    .sort((a, b) => b.added.localeCompare(a.added))
  const custom = cfg.lead.fields.filter((f) => !f.core && f.table && !f.hidden)

  return (
    <>
      <PageHeader title="Property leads">
        {role === "owner" && <LinkButton variant="secondary" size="icon" aria-label="Settings" title="Settings" href="/leads/settings"><Settings /></LinkButton>}
        <LinkButton href="/leads/new"><Plus /> New lead</LinkButton>
      </PageHeader>
      <TabBar
        value={intent}
        onChange={setIntent}
        tabs={INTENTS.map((o) => ({ id: o.v, label: o.v === "Buy" ? "Buy" : "Rent", count: data.leads.filter((l) => l.intent === o.v).length }))}
      />
      <div className="mb-3.5 flex flex-wrap gap-2">
        <Input className="max-w-xs flex-1 basis-56" placeholder="Search by name, phone or locality" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <NativeSelect className="w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="">Category</option><option>Residential</option><option>Commercial</option>
        </NativeSelect>
        <NativeSelect className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Status</option>
          {cfg.lead.statuses.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </NativeSelect>
        {filterFields(cfg, "lead").map((f) => (
          <NativeSelect key={f.id} className="w-auto" value={ff[f.id] ?? ""} onChange={(e) => setFf({ ...ff, [f.id]: e.target.value })} aria-label={f.label}>
            <option value="">{f.label}</option>
            {(f.src === "loc" ? cfg.loc : f.opts ?? []).filter((o) => !o.archived).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </NativeSelect>
        ))}
      </div>
      {rows.length === 0 ? (
        <TableBox><tbody><tr><td>{data.leads.length === 0 ? <EmptyState art="lead" title="No leads yet" text="Add your first lead. Matching properties from your inventory appear on each lead."><LinkButton href="/leads/new">New lead</LinkButton></EmptyState> : <EmptyState title="No leads found" text="Try clearing a filter, or create a new lead." />}</td></tr></tbody></TableBox>
      ) : (
        <>
          <p className="mb-2.5 type-tiny text-text-tertiary">{rows.length} shown</p>
          <TableBox>
            <thead>
              <tr><Th>Lead</Th><Th>Looking for</Th><Th>Status</Th><Th>Size</Th><Th>Budget</Th><Th>Locality</Th>{custom.map((c) => <Th key={c.id}>{c.label}</Th>)}<Th>Matches</Th><Th className="sticky right-0 w-14 bg-white shadow-[-1px_0_0_var(--color-divider)]" /></tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} onClick={() => router.push(`/leads/${l.id}`)} className="group cursor-pointer border-b border-divider last:border-0 hover:bg-surface-sidebar">
                  <Td><div className="font-medium text-text-primary">{l.name}</div><div className="type-tiny text-text-tertiary">{l.phone}</div></Td>
                  <Td>{leadTypeTxt(cfg, l)}</Td>
                  <Td><StatusPill cfg={cfg} mod="lead" id={l.status} /></Td>
                  <Td>{leadSizeTxt(cfg, l)}</Td>
                  <Td>{budgetTxt(l)}</Td>
                  <Td><span title={l.req.locs.map((x) => locLabel(cfg, x)).join(", ")}>{leadLocTxt(cfg, l)}</span></Td>
                  {custom.map((c) => <Td key={c.id}>{customText(cfg, c, l.x[c.id]) || <Dash />}</Td>)}
                  <Td><MatchCount lead={l} /></Td>
                  <Td className="sticky right-0 w-14 bg-white p-0 px-1.5 text-right shadow-[-1px_0_0_var(--color-divider)] group-hover:bg-surface-sidebar"><RecordRowActions kind="lead" id={l.id} /></Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        </>
      )}
    </>
  )
}
