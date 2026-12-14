import type { Config, Field, Module, Inventory, Lead, Loan } from "./types"
import { hasOpts } from "./fields"

// Dropdown filters above a list: any visible field switched on as "filter" in Settings
export const filterFields = (cfg: Config, mod: Module): Field[] =>
  cfg[mod].fields.filter((f) => f.filter && !f.hidden && (hasOpts(f) || f.type === "yesno"))

export function passFilters(cfg: Config, mod: Module, rec: Inventory | Lead | Loan, ff: Record<string, string>) {
  for (const f of filterFields(cfg, mod)) {
    const want = ff[f.id]
    if (!want) continue
    let v: unknown
    if (f.core) v = mod === "lead" ? (rec as Lead).req[f.id as keyof Lead["req"]] : (rec as unknown as Record<string, unknown>)[f.id]
    else v = rec.x[f.id]
    if (Array.isArray(v)) { if (!v.map(String).includes(want)) return false }
    else if (String(v) !== want) return false
  }
  return true
}
