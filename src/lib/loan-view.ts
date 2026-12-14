import type { Config, Field, Loan } from "./types"
import { customText, optLabel } from "./fields"
import { has, lakhTxt, rupees } from "./format"

// Text shown for one field of a loan lead (empty text means "not added")
export function loanText(cfg: Config, f: Field, r: Loan): string {
  const rec = r as unknown as Record<string, unknown>
  const v = f.core ? rec[f.id] : r.x[f.id]
  if (!f.core) return customText(cfg, f, v as never)
  switch (f.id) {
    case "amount": return has(v) ? lakhTxt(Number(v)) : ""
    case "income": return has(v) ? rupees(Number(v)) + "/mo" : ""
    case "loanType": case "employment": return has(v) ? optLabel(cfg, f, v) : ""
    default: return has(v) ? String(v) : ""
  }
}
