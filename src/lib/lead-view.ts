import type { Config, Lead } from "./types"
import { customText, fieldOf, locLabel, optLabel } from "./fields"
import { typeLabel } from "./inventory"
import { budgetTxt } from "./matching"

export function leadTypeTxt(cfg: Config, l: Lead) {
  const ts = l.req.types.map((t) => typeLabel(cfg, { type: t }))
  return ts.length ? ts.join(", ") : l.cat === "Residential" ? "Any residential" : "Shop"
}
export function leadSizeTxt(cfg: Config, l: Lead) {
  const r = l.req
  const bhk = l.cat === "Residential" && r.bhks.length ? r.bhks.map((b) => optLabel(cfg, fieldOf(cfg, "lead", "bhks"), b)).join(" or ") : ""
  const area = r.minArea ? r.minArea + "+ " + (r.areaUnit === "sqyd" ? "sq yd" : "sq ft") : ""
  return [bhk, area].filter(Boolean).join(" · ") || "Any size"
}
export const leadLocTxt = (cfg: Config, l: Lead) => {
  const L = l.req.locs
  return L.length ? locLabel(cfg, L[0]) + (L.length > 1 ? " +" + (L.length - 1) : "") : "Any"
}

// Label and value rows for the Requirement card
export function reqLines(cfg: Config, L: Lead): [string, string][] {
  const r = L.req
  const out: [string, string][] = []
  for (const f of cfg.lead.fields) {
    if (f.hidden || ["name", "phone", "bMin"].includes(f.id)) continue
    if (f.cat && f.cat !== L.cat) continue
    let v = ""
    switch (f.id) {
      case "bhks": v = r.bhks.length ? r.bhks.map((b) => optLabel(cfg, f, b)).join(", ") : "Any size"; break
      case "types": v = r.types.length ? r.types.map((t) => optLabel(cfg, f, t)).join(", ") : "Any type"; break
      case "minArea": v = r.minArea ? r.minArea + " " + (r.areaUnit === "sqyd" ? "sq yd" : "sq ft") + " or more" : "Any"; break
      case "bMax": out.push(["Budget", budgetTxt(L)]); continue
      case "locs": v = r.locs.length ? r.locs.map((x) => locLabel(cfg, x)).join(", ") : "Any locality"; break
      case "floorPref": v = optLabel(cfg, f, r.floorPref); break
      case "parking": v = optLabel(cfg, f, r.parking ? "yes" : "no"); break
      default:
        if (f.core) continue
        v = customText(cfg, f, L.x[f.id]) || "–"
    }
    out.push([f.label, v])
  }
  return out
}
