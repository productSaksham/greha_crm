import type { Config, Field, Inventory } from "./types"
import { customText, optLabel, locLabel } from "./fields"
import { areaTxt, floorName, money, typeLabel } from "./inventory"
import { dateTxt, has, ord } from "./format"

// Text shown for one field of a property (empty text means "not added")
export function invValueText(cfg: Config, f: Field, i: Inventory): string {
  const rec = i as unknown as Record<string, unknown>
  const v = f.core ? rec[f.id] : i.x[f.id]
  if (!f.core) return customText(cfg, f, v as never)
  switch (f.id) {
    case "type": return typeLabel(cfg, i)
    case "locality": return locLabel(cfg, i.locality)
    case "floor": return has(i.floor) ? (i.floor === 0 ? "Ground floor" : ord(i.floor ?? 0) + " floor") : ""
    case "tf": return has(v) ? String(v) : ""
    case "area": return areaTxt(i)
    case "availFrom": return has(v) ? dateTxt(String(v)) : ""
    case "floorsLayout":
      return Array.isArray(i.floors)
        ? i.floors.map((x, k) => floorName(k) + ": " + (optLabel(cfg, f, x.layout) || x.layout) + ", " + x.baths + (x.baths === 1 ? " bath" : " baths")).join(" · ")
        : ""
    case "sameLayout": return ""
    case "hf": return has(v) ? ((v as number) > 1 ? v + " floors (Ground + " + ((v as number) - 1) + ")" : "1 floor (ground only)") : ""
    case "price": return money(i)
    case "owner": case "phone": return String(v ?? "")
    default: return has(v) ? optLabel(cfg, f, v) : ""
  }
}
