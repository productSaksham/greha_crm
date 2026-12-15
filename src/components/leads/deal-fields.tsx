"use client"

import type { LeadDeal } from "@/lib/types"
import { MAX_RUPEES, agreedTotal, checkAgreed, isAmount, tidyAgreed } from "@/lib/deal"
import { rupees } from "@/lib/format"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"

export const MODES = ["UPI", "Bank transfer", "Cheque", "Cash"]
export { MAX_RUPEES, agreedTotal, checkAgreed, isAmount, tidyAgreed }

const num = (v: string) => (v === "" ? null : Number(v))

export function AgreedFields({ deal, onChange }: { deal: LeadDeal; onChange: (d: LeadDeal) => void }) {
  const f = deal.commissionFrom
  // Buyer or Seller: one amount, kept in the matching field
  const one = f === "Buyer" ? deal.buyer : deal.seller
  return (
    <>
      <div>
        <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="dl_from">Commission from</label>
        <NativeSelect id="dl_from" value={f} onChange={(e) => onChange({ ...deal, commissionFrom: e.target.value as LeadDeal["commissionFrom"] })}>
          <option value="">Choose…</option>
          <option value="Buyer">Buyer</option>
          <option value="Seller">Seller</option>
          <option value="Both">Both</option>
        </NativeSelect>
      </div>
      {(f === "Buyer" || f === "Seller") && (
        <div>
          <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="dl_one">Commission amount (₹)</label>
          <Input id="dl_one" type="number" min={0} value={one ?? ""} onChange={(e) => onChange(f === "Buyer" ? { ...deal, buyer: num(e.target.value) } : { ...deal, seller: num(e.target.value) })} />
        </div>
      )}
      {f === "Both" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="dl_b">Buyer commission (₹)</label>
              <Input id="dl_b" type="number" min={0} value={deal.buyer ?? ""} onChange={(e) => onChange({ ...deal, buyer: num(e.target.value) })} />
            </div>
            <div>
              <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="dl_s">Seller commission (₹)</label>
              <Input id="dl_s" type="number" min={0} value={deal.seller ?? ""} onChange={(e) => onChange({ ...deal, seller: num(e.target.value) })} />
            </div>
          </div>
          <p className="type-small font-medium text-text-primary">Total commission: {rupees(Math.round(agreedTotal(deal)))}</p>
        </>
      )}
      <div>
        <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="dl_val">Deal value (₹) <span className="type-tiny text-text-placeholder">optional</span></label>
        <Input id="dl_val" type="number" min={0} value={deal.value ?? ""} onChange={(e) => onChange({ ...deal, value: num(e.target.value) })} />
      </div>
    </>
  )
}

// "Commission agreed" read-only block (property: split shown when both pay)
export function AgreedLine({ deal }: { deal: LeadDeal }) {
  const total = agreedTotal(deal)
  if (!deal.commissionFrom || !total) return <p className="type-small text-text-secondary">Commission agreed: <b className="text-text-primary">Not entered</b></p>
  return (
    <p className="type-small text-text-secondary">
      Commission agreed: <b className="text-text-primary">{deal.commissionFrom === "Both" ? `Buyer ${rupees(deal.buyer ?? 0)} · Seller ${rupees(deal.seller ?? 0)} · Total ${rupees(total)}` : rupees(total)}</b>
    </p>
  )
}

// Same for a loan lead
export function LoanAgreedLine({ amount }: { amount: number | null }) {
  return <p className="type-small text-text-secondary">Commission agreed: <b className="text-text-primary">{amount && amount > 0 ? rupees(amount) : "Not entered"}</b></p>
}

// Live short / extra line
export function Difference({ agreed, received }: { agreed: number; received: number }) {
  if (!agreed || !(received > 0) || received === agreed) return null
  return received < agreed
    ? <p className="type-small font-medium text-danger">{rupees(agreed - received)} short</p>
    : <p className="type-small font-medium text-success">{rupees(received - agreed)} extra</p>
}
