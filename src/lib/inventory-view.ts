import type { Config, Field, Inventory } from "./types"
import { customText, labelFor, optLabel, locLabel } from "./fields"
import { areaTxt, bhkLabel, floorName, money, typeLabel } from "./inventory"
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

const SKIP = ["type", "bhk", "baths", "areaUnit", "status"]
const GROUP: Record<string, string> = { Location: "loc", "Size and floor": "size", Pricing: "price", Availability: "price", Owner: "owner" }

export interface Tile { id: string; label: string; value: string }
export interface Built { G: Record<"prop" | "loc" | "size" | "price" | "owner", Tile[]>; chips: { label: string; items: string[] }[]; about: string }

// Sort a property's filled-in fields into tiles, chip lists and the description
export function buildSections(cfg: Config, i: Inventory, publicOnly = false): Built {
  const out: Built = { G: { prop: [], loc: [], size: [], price: [], owner: [] }, chips: [], about: "" }
  const fs = cfg.inv.fields.filter((f) =>
    !f.hidden && !(publicOnly && f.pub === false) && !SKIP.includes(f.id) && !(f.cat && f.cat !== i.cat) && !(f.listing && f.listing !== i.listing) &&
    !(f.forTypes && !f.forTypes.includes(i.type)) && !(f.notTypes && f.notTypes.includes(i.type))
  )
  for (const f of fs) {
    // Owner details never go on a public page
    if (publicOnly && f.section === "Owner") continue
    const t = invValueText(cfg, f, i)
    if (!t) continue
    const label = labelFor(f, { listing: i.listing }).replace(/\s*\(.*\)\s*$/, "")
    if (f.type === "longtext") out.about = t
    else if (f.type === "multi") out.chips.push({ label, items: t.split(/,\s*/) })
    else out.G[(GROUP[f.section ?? ""] ?? "prop") as keyof Built["G"]].push({ id: f.id, label, value: t })
  }
  return out
}


// Title: "3 BHK · Block B", "4 BHK, G+1", or "Shop" for commercial
export function titleLine(cfg: Config, i: Inventory) {
  const size = i.type === "House"
    ? [bhkLabel(cfg, i), (i.hf ?? 0) > 1 ? "G+" + ((i.hf ?? 1) - 1) : ""].filter(Boolean).join(", ")
    : i.cat === "Residential" ? bhkLabel(cfg, i) : typeLabel(cfg, i)
  const society = String(i.x.society ?? "")
  return [size, society].filter(Boolean).join(" · ")
}

