import type { Config, Inventory, Lead, Loan, Val } from "./types"
import { applies, arr, draftFloors, floorTotals, keyOf, str, blankData, photosOf, type Draft } from "./fields"

const NUMERIC_INV = ["bhk", "baths", "floor", "tf", "hf", "area", "parking", "price"]
const isEmpty = (v: unknown) => (Array.isArray(v) ? !v.length : v == null || String(v).trim() === "")
const cleanVal = (type: string, v: Draft[string]): Val =>
  type === "number" ? Number(v) : Array.isArray(v) ? (v as string[]).slice() : String(v).trim()

// ---------- Inventory ----------
export function invFromDraft(cfg: Config, d: Draft): Partial<Inventory> {
  const cat = str(d, "cat"), listing = str(d, "listing"), type = str(d, "type")
  const rec: Record<string, unknown> = { cat, listing }
  const x: Record<string, Val> = {}
  for (const f of cfg.inv.fields) {
    const v = d[keyOf(f)]
    const off = (f.cat && f.cat !== cat) || (f.listing && f.listing !== listing) || (f.forTypes && !f.forTypes.includes(type))
    if (f.core) {
      if (f.id === "floorsLayout" || f.id === "sameLayout") continue
      if (off) { rec[f.id] = null; continue }
      rec[f.id] = NUMERIC_INV.includes(f.id) ? (v === "" || v == null ? null : Number(v)) : typeof v === "string" ? v.trim() : v
    } else if (!off && !isEmpty(v)) x[f.id] = cleanVal(f.type, v)
  }
  rec.x = x
  rec.floors = null
  if (type === "House") {
    const fl = draftFloors(d)
    rec.floors = fl.map((y) => ({ layout: y.layout || "", baths: Number(y.baths) || 0 }))
    const t = floorTotals(fl)
    rec.bhk = t.bhk; rec.baths = t.baths; rec.hf = fl.length
  }
  if (!rec.status) rec.status = "Available"
  return rec as Partial<Inventory>
}

export function draftFromInv(cfg: Config, i: Inventory): Draft {
  const d = blankData(cfg, "inv")
  d.cat = i.cat; d.listing = i.listing
  const rec = i as unknown as Record<string, unknown>
  for (const f of cfg.inv.fields) {
    const v = f.core ? rec[f.id] : i.x[f.id]
    d[keyOf(f)] = f.type === "multi" ? (Array.isArray(v) ? v.map(String) : []) : v == null ? f.def ?? "" : String(v)
  }
  d.photos = { ...i.photos }; d.extra = [...i.extra]; d.cover = i.cover || ""
  d.floorsLayout = []; d.sameLayout = "yes"
  if (i.type === "House" && Array.isArray(i.floors)) {
    const fl = i.floors.map((x) => ({ layout: String(x.layout || ""), baths: String(x.baths || "") }))
    const same = fl.every((x) => x.layout === fl[0].layout && x.baths === fl[0].baths)
    d.sameLayout = same ? "yes" : "no"
    d.floorsLayout = same ? [fl[0]] : fl
  }
  return d
}

// ---------- Property leads ----------
export function applyLead(cfg: Config, L: Lead, d: Draft) {
  const cat = str(d, "cat")
  L.name = str(d, "name").trim(); L.phone = str(d, "phone").trim()
  L.cat = cat as Lead["cat"]; L.intent = str(d, "intent") as Lead["intent"]
  L.req = {
    bhks: cat === "Residential" ? arr(d, "bhks").map(Number) : [],
    types: arr(d, "types"), minArea: Number(str(d, "minArea")) || 0, areaUnit: str(d, "areaUnit") || "sqft",
    bMin: Number(str(d, "bMin")) || 0, bMax: Number(str(d, "bMax")), locs: arr(d, "locs"),
    floorPref: str(d, "floorPref") || "Any", parking: str(d, "parking") === "yes",
  }
  L.x = {}
  const ctx = { cat, intent: L.intent }
  for (const f of cfg.lead.fields) {
    if (f.core) continue
    const v = d[keyOf(f)]
    if (!isEmpty(v) && applies(f, ctx, true)) L.x[f.id] = cleanVal(f.type, v)
  }
}

export function draftFromLead(cfg: Config, L: Lead): Draft {
  const d = blankData(cfg, "lead")
  const r = L.req
  Object.assign(d, {
    cat: L.cat, intent: L.intent, name: L.name, phone: L.phone,
    bhks: r.bhks.map(String), types: [...r.types], minArea: r.minArea ? String(r.minArea) : "", areaUnit: r.areaUnit || "sqft",
    bMin: r.bMin ? String(r.bMin) : "", bMax: String(r.bMax), locs: [...r.locs], floorPref: r.floorPref, parking: r.parking ? "yes" : "no",
  })
  for (const f of cfg.lead.fields) {
    if (f.core) continue
    const v = L.x[f.id]
    d[keyOf(f)] = f.type === "multi" ? (Array.isArray(v) ? v.map(String) : []) : v == null ? "" : String(v)
  }
  return d
}

// ---------- Loan leads ----------
export function applyLoan(cfg: Config, R: Loan, d: Draft) {
  const rec = R as unknown as Record<string, unknown>
  R.x = {}
  for (const f of cfg.loan.fields) {
    const v = d[keyOf(f)]
    if (f.core) rec[f.id] = f.id === "amount" || f.id === "income" ? (v === "" || v == null ? null : Number(v)) : typeof v === "string" ? v.trim() : v
    else if (!isEmpty(v)) R.x[f.id] = cleanVal(f.type, v)
  }
}

export function draftFromLoan(cfg: Config, R: Loan): Draft {
  const d = blankData(cfg, "loan")
  const rec = R as unknown as Record<string, unknown>
  for (const f of cfg.loan.fields) {
    const v = f.core ? rec[f.id] : R.x[f.id]
    d[keyOf(f)] = f.type === "multi" ? (Array.isArray(v) ? v.map(String) : []) : v == null ? f.def ?? "" : String(v)
  }
  return d
}

export { photosOf }
