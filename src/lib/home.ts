import type { AppData, Lead, LogEntry, Loan } from "./types"
import { agreedTotal } from "./deal"

// Money numbers for the Home screen. Pure functions: no screens, no database.

export type Kind = "lead" | "loan"
export type Reason = "Not yet received" | "Short-paid"

export interface MoneyRow {
  id: string
  kind: Kind
  name: string
  amount: number
  // Received: the day it came in. To collect and Expected: the day the wait started ("" when unknown)
  date: string
  mode: string
  reason?: Reason
  // Expected: who pays
  from?: string
}

export const LOST = "Lost"
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// Today's date in India, as YYYY-MM-DD
export function istToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}

export const monthKey = (iso: string) => iso.slice(0, 7)

export function monthLabel(key: string): string {
  const [y, m] = key.split("-")
  return MONTHS[Number(m) - 1] + " " + y
}

// This month plus the 11 before it, newest first
export function lastMonths(now: Date = new Date()): string[] {
  const t = istToday(now)
  let y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7))
  const out: string[] = []
  for (let k = 0; k < 12; k++) {
    out.push(y + "-" + String(m).padStart(2, "0"))
    m--
    if (m === 0) { m = 12; y-- }
  }
  return out
}

export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10))
  return Math.round((b - a) / 86_400_000)
}

// Day of the latest change to a status, from the history
function loggedDay(log: LogEntry[], status: string): string {
  let best = ""
  for (const e of log) if (e.type === "status" && e.to === status && e.date > best) best = e.date
  return best
}

const num = (n: number | null | undefined) => (typeof n === "number" && n > 0 ? n : 0)
const live = <T extends { status: string }>(r: T[]) => r.filter((x) => x.status !== LOST)

export function receivedRows(d: AppData, month: string): MoneyRow[] {
  const inMonth = (day: string) => month === "all" || (day !== "" && monthKey(day) === month)
  const out: MoneyRow[] = []
  for (const l of live(d.leads)) {
    if (num(l.deal.received) > 0 && inMonth(l.deal.receivedDate)) out.push({ id: l.id, kind: "lead", name: l.name, amount: l.deal.received!, date: l.deal.receivedDate, mode: l.deal.mode })
  }
  for (const l of live(d.loans)) {
    if (num(l.deal.received) > 0 && inMonth(l.deal.receivedDate)) out.push({ id: l.id, kind: "loan", name: l.name, amount: l.deal.received!, date: l.deal.receivedDate, mode: l.deal.mode })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

function leadOwed(l: Lead): MoneyRow | null {
  const agreed = agreedTotal(l.deal), got = num(l.deal.received)
  if (agreed <= 0) return null
  if (l.status === "Registry" && got === 0) {
    return { id: l.id, kind: "lead", name: l.name, amount: agreed, date: l.deal.registryDate || loggedDay(l.log, "Registry"), mode: "", reason: "Not yet received" }
  }
  if (got > 0 && got < agreed) return { id: l.id, kind: "lead", name: l.name, amount: agreed - got, date: l.deal.receivedDate, mode: l.deal.mode, reason: "Short-paid" }
  return null
}

function loanOwed(l: Loan): MoneyRow | null {
  const agreed = num(l.deal.commission), got = num(l.deal.received)
  if (agreed <= 0) return null
  if (l.status === "Disbursed" && got === 0) {
    return { id: l.id, kind: "loan", name: l.name, amount: agreed, date: l.deal.disbursedDate || loggedDay(l.log, "Disbursed"), mode: "", reason: "Not yet received" }
  }
  if (got > 0 && got < agreed) return { id: l.id, kind: "loan", name: l.name, amount: agreed - got, date: l.deal.receivedDate, mode: l.deal.mode, reason: "Short-paid" }
  return null
}

// Oldest wait first. Rows with no known date go last.
export function toCollectRows(d: AppData): MoneyRow[] {
  const rows = [...live(d.leads).map(leadOwed), ...live(d.loans).map(loanOwed)].filter((r): r is MoneyRow => r !== null)
  return rows.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))
}

const FROM: Record<string, string> = { Buyer: "buyer", Seller: "seller", Both: "both" }

export function expectedRows(d: AppData): MoneyRow[] {
  const out: MoneyRow[] = []
  for (const l of live(d.leads)) {
    const a = agreedTotal(l.deal)
    if (l.status === "Confirmed" && a > 0) out.push({ id: l.id, kind: "lead", name: l.name, amount: a, date: loggedDay(l.log, "Confirmed"), mode: "", from: FROM[l.deal.commissionFrom] ?? "" })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

export interface Totals { total: number; property: number; loans: number; count: number }
export function totalsOf(rows: MoneyRow[]): Totals {
  let property = 0, loans = 0
  for (const r of rows) { if (r.kind === "lead") property += r.amount; else loans += r.amount }
  return { total: property + loans, property, loans, count: rows.length }
}

export interface Filters { type: "all" | Kind; wait: number; why: "all" | Reason }

// Narrow a list by the filters on the list screens. "wait" counts days from the row's date.
export function applyFilters(rows: MoneyRow[], f: Filters, today: string): MoneyRow[] {
  return rows.filter((r) => {
    if (f.type !== "all" && r.kind !== f.type) return false
    if (f.why !== "all" && r.reason !== f.why) return false
    if (f.wait > 0) {
      if (!r.date) return false
      if (daysBetween(r.date, today) <= f.wait) return false
    }
    return true
  })
}
