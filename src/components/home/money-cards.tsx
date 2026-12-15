"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { useStore } from "@/lib/store"
import { rupees } from "@/lib/format"
import { expectedRows, lastMonths, monthLabel, receivedRows, toCollectRows, totalsOf } from "@/lib/home"
import { NativeSelect } from "@/components/ui/native-select"

const plural = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many)

function Card({ title, helper, total, property, loans, link, href, label, extra }: {
  title: string; helper: string; total: number; property: number; loans: number; link: string; href: string; label: string; extra?: React.ReactNode
}) {
  return (
    <div className="rounded-[14px] border border-divider bg-white p-[18px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
          <p className="type-tiny text-text-tertiary">{helper}</p>
        </div>
        {extra}
      </div>
      <Link href={href} aria-label={label} className="mt-3 block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-coral focus-visible:ring-offset-2">
        <div className="text-[30px] leading-tight font-semibold text-text-primary">{rupees(total)}</div>
        <div className="mt-1 type-tiny text-text-tertiary">Property {rupees(property)} · Loans {rupees(loans)}</div>
        <div className="mt-3 inline-flex items-center gap-0.5 type-small font-medium text-brand-purple">{link} <ChevronRight className="size-4" /></div>
      </Link>
    </div>
  )
}

// Received, To collect and Expected. Owner only.
export function MoneyCards() {
  const { data } = useStore()
  const months = useMemo(() => lastMonths(), [])
  const [month, setMonth] = useState(months[0])

  const got = totalsOf(receivedRows(data, month))
  const owed = totalsOf(toCollectRows(data))
  const soon = totalsOf(expectedRows(data))

  return (
    <div className="grid grid-cols-1 gap-3.5 min-[900px]:grid-cols-3">
      <Card
        title="Received" helper="Money that has come in" {...got}
        link={plural(got.count, "payment", "payments")} label="See received details" href={"/home/commission?kind=received&month=" + month}
        extra={
          <NativeSelect className="w-auto shrink-0" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
            {months.map((m, k) => <option key={m} value={m}>{k === 0 ? "This month" : monthLabel(m)}</option>)}
            <option value="all">All time</option>
          </NativeSelect>
        }
      />
      <Card title="To collect" helper="Deal done, payment not in yet" {...owed} link={plural(owed.count, "deal", "deals")} label="See to collect details" href="/home/commission?kind=collect" />
      <Card title="Expected" helper="Deal confirmed, not finished yet" {...soon} link={plural(soon.count, "deal", "deals")} label="See expected details" href="/home/commission?kind=expected" />
    </div>
  )
}
