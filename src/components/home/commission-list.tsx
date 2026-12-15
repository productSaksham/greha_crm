"use client"

import { useEffect, useMemo } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { useStore } from "@/lib/store"
import { dateTxt, rupees } from "@/lib/format"
import { applyFilters, daysBetween, expectedRows, istToday, monthLabel, receivedRows, toCollectRows, totalsOf, type Filters, type MoneyRow, type Reason } from "@/lib/home"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState } from "@/components/common/empty-state"
import { TableBox, Td, Th } from "@/components/common/table-box"
import { NativeSelect } from "@/components/ui/native-select"

type KindName = "received" | "collect" | "expected"
const KINDS: Record<KindName, { title: string; helper: string; empty: string }> = {
  received: { title: "Received", helper: "Money that has come in", empty: "No commission was received in this period." },
  collect: { title: "To collect", helper: "Deal done, payment not in yet", empty: "No commission is waiting to be collected with these filters." },
  expected: { title: "Expected", helper: "Deal confirmed, not finished yet", empty: "No confirmed deals are waiting to be completed." },
}
const WAITS = [0, 15, 30, 60]

function detail(kind: KindName, r: MoneyRow, today: string): string {
  if (kind === "received") return [r.date ? dateTxt(r.date) : "Date not added", r.mode].filter(Boolean).join(" · ")
  if (kind === "expected") return [r.from ? "From " + r.from : "", r.date ? "confirmed " + dateTxt(r.date) : ""].filter(Boolean).join(" · ")
  if (!r.date) return r.reason + " · date not recorded"
  const n = daysBetween(r.date, today)
  return `${r.reason} · waiting since ${dateTxt(r.date)} · ${n} ${n === 1 ? "day" : "days"}`
}

// The list behind one Home card. Filters live in the address, so Back keeps them.
export function CommissionList() {
  const { data, role } = useStore()
  const router = useRouter()
  const sp = useSearchParams()
  const k = sp.get("kind")
  const kind: KindName = k === "collect" || k === "expected" ? k : "received"
  const month = sp.get("month") ?? istToday().slice(0, 7)
  const waitN = Number(sp.get("wait") ?? 0)
  const why = sp.get("why")
  const filters: Filters = {
    type: sp.get("type") === "lead" || sp.get("type") === "loan" ? (sp.get("type") as "lead" | "loan") : "all",
    wait: WAITS.includes(waitN) ? waitN : 0,
    why: why === "Not yet received" || why === "Short-paid" ? (why as Reason) : "all",
  }

  // Only the owner sees commission
  useEffect(() => { if (role !== "owner") router.replace("/home") }, [role, router])

  const today = istToday()
  const rows = useMemo(() => {
    const base = kind === "received" ? receivedRows(data, month) : kind === "collect" ? toCollectRows(data) : expectedRows(data)
    return applyFilters(base, filters, today)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, kind, month, filters.type, filters.wait, filters.why, today])
  if (role !== "owner") return null

  const set = (key: string, value: string) => {
    const u = new URLSearchParams(sp.toString())
    if (value && value !== "all" && value !== "0") u.set(key, value); else u.delete(key)
    router.replace("/home/commission?" + u.toString(), { scroll: false })
  }
  const t = totalsOf(rows)
  const meta = KINDS[kind]
  const sub = (kind === "received" ? (month === "all" ? "All time" : monthLabel(month)) : meta.helper) + ` · ${rupees(t.total)} in ${t.count} ${t.count === 1 ? "item" : "items"}`

  return (
    <div className="mx-auto max-w-[1040px]">
      <Link href="/home" className="-ml-1 mb-4 inline-flex items-center gap-1.5 rounded-md px-1 py-1 type-small font-medium text-text-secondary outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-brand-coral">
        <ArrowLeft className="size-4" /> Home
      </Link>
      <PageHeader title={meta.title} sub={sub} />
      <div className="mb-3.5 flex flex-wrap gap-2">
        <NativeSelect className="w-auto" value={filters.type} onChange={(e) => set("type", e.target.value)} aria-label="Type">
          <option value="all">All types</option><option value="lead">Property</option><option value="loan">Loans</option>
        </NativeSelect>
        {kind === "collect" && (
          <>
            <NativeSelect className="w-auto" value={String(filters.wait)} onChange={(e) => set("wait", e.target.value)} aria-label="Waiting for">
              <option value="0">Any wait</option>{WAITS.slice(1).map((w) => <option key={w} value={w}>Over {w} days</option>)}
            </NativeSelect>
            <NativeSelect className="w-auto" value={filters.why} onChange={(e) => set("why", e.target.value)} aria-label="Reason">
              <option value="all">All reasons</option><option value="Not yet received">Not yet received</option><option value="Short-paid">Short-paid</option>
            </NativeSelect>
          </>
        )}
      </div>
      {rows.length === 0 ? (
        <TableBox><tbody><tr><td><EmptyState title="Nothing here" text={meta.empty} /></td></tr></tbody></TableBox>
      ) : (
        <TableBox>
          <thead><tr><Th>Name</Th><Th>{kind === "collect" ? "Still owed" : "Amount"}</Th><Th>Details</Th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const href = (r.kind === "lead" ? "/leads/" : "/loans/") + r.id
              return (
                <tr key={r.kind + r.id + (r.reason ?? "")} onClick={() => router.push(href)} className="cursor-pointer border-b border-divider last:border-0 hover:bg-surface-sidebar">
                  <Td>
                    <Link href={href} onClick={(e) => e.stopPropagation()} className="block font-medium text-text-primary outline-none focus-visible:underline">{r.name}</Link>
                    <span className="type-tiny text-text-tertiary">{r.kind === "lead" ? "Property lead" : "Loan lead"}</span>
                  </Td>
                  <Td className="font-medium text-text-primary">{rupees(r.amount)}</Td>
                  <Td className="text-text-secondary">{detail(kind, r, today)}</Td>
                </tr>
              )
            })}
          </tbody>
        </TableBox>
      )}
    </div>
  )
}
