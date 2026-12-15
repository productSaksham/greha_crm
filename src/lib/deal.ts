import type { LeadDeal } from "@/lib/types"

// A usable rupee amount: more than 0 and not absurdly large
export const MAX_RUPEES = 100_000_000_000
export const isAmount = (n: number) => Number.isFinite(n) && n > 0 && n <= MAX_RUPEES

// What was agreed: total commission for a deal (buyer, seller or both)
export const agreedTotal = (d: LeadDeal) =>
  d.commissionFrom === "Buyer" ? d.buyer ?? 0 : d.commissionFrom === "Seller" ? d.seller ?? 0 : d.commissionFrom === "Both" ? (d.buyer ?? 0) + (d.seller ?? 0) : 0

// Checks the agreed-commission fields. Returns a message, or "".
export function checkAgreed(d: LeadDeal): string {
  if (!d.commissionFrom) return "Choose who the commission is from."
  if (d.commissionFrom !== "Seller" && !isAmount(d.buyer ?? 0)) return d.commissionFrom === "Both" ? "Enter the buyer commission amount." : "Enter the commission amount."
  if (d.commissionFrom !== "Buyer" && !isAmount(d.seller ?? 0)) return d.commissionFrom === "Both" ? "Enter the seller commission amount." : "Enter the commission amount."
  if (d.value !== null && !(d.value >= 0 && d.value <= MAX_RUPEES)) return "Deal value must be a valid amount."
  return ""
}

// Keep only the amounts that apply to the chosen source
export function tidyAgreed(d: LeadDeal): LeadDeal {
  const r = (v: number | null) => (v === null ? null : Math.round(v))
  return { ...d, buyer: d.commissionFrom === "Seller" ? null : r(d.buyer), seller: d.commissionFrom === "Buyer" ? null : r(d.seller), value: r(d.value) }
}

