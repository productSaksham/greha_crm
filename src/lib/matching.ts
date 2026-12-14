import type { Config, Inventory, Lead } from "./types"
import { fieldOf, optLabel, locLabel } from "./fields"
import { intentOf } from "./intents"
import { lakhTxt, rupees } from "./format"

const floorOk = (f: number, pref: string) =>
  pref === "Any" || (pref === "Ground" && f === 0) || (pref === "1-3" && f >= 1 && f <= 3) || (pref === "4+" && f >= 4)

export interface Match { i: Inventory; pct: number; tags: { t: string; ok: boolean }[] }

// Finds available properties that fit a lead, best match first
export function matchFor(inv: Inventory[], L: Lead): Match[] {
  const want = intentOf(L.intent).listing
  const r = L.req
  const out: Match[] = []
  for (const i of inv) {
    if (i.cat !== L.cat || i.listing !== want || i.status !== "Available") continue
    if (L.cat === "Residential") {
      if (r.bhks.length && !r.bhks.some((b) => b === i.bhk || (b >= 4 && (i.bhk ?? 0) >= 4))) continue
      if (r.types.length && !r.types.includes(i.type)) continue
    } else if (r.types.length && !r.types.includes(i.type)) continue
    const area = (i.areaUnit === "sqyd" ? 9 : 1) * (i.area ?? 0)
    if (r.minArea && area < (r.areaUnit === "sqyd" ? 9 : 1) * r.minArea) continue
    if (r.locs.length && !r.locs.includes(i.locality)) continue
    const max = r.bMax || Infinity
    const price = i.price ?? 0
    if (price > max * 1.1) continue
    let sc = 55, tot = 55
    const tags = [{ t: "Type and size", ok: true }, { t: r.locs.length ? "Locality" : "Any locality", ok: true }]
    tot += 25
    if (price <= max) { sc += 25; tags.push({ t: "In budget", ok: true }) }
    else { sc += 12; tags.push({ t: "Slightly above budget", ok: false }) }
    if (r.floorPref && r.floorPref !== "Any") {
      tot += 10
      const ok = floorOk(i.type === "House" ? 0 : i.floor ?? 0, r.floorPref)
      if (ok) sc += 10
      tags.push({ t: ok ? "Floor" : "Different floor", ok })
    }
    if (r.parking) {
      tot += 10
      const ok = (i.parking ?? 0) > 0
      if (ok) sc += 10
      tags.push({ t: ok ? "Parking" : "No parking", ok })
    }
    out.push({ i, pct: Math.round((sc / tot) * 100), tags })
  }
  return out.sort((a, b) => b.pct - a.pct || (a.i.price ?? 0) - (b.i.price ?? 0))
}

// ---- readable text for a lead's requirement ----
export function budgetTxt(L: Lead) {
  const r = L.req, buy = L.intent === "Buy"
  const f = (v: number) => (buy ? lakhTxt(v) : rupees(v))
  return (r.bMin ? f(r.bMin) + " to " : "Up to ") + f(r.bMax) + (buy ? "" : "/mo")
}

export function reqShort(cfg: Config, L: Lead) {
  const r = L.req
  const bf = fieldOf(cfg, "lead", "bhks"), tf = fieldOf(cfg, "lead", "types")
  const a = L.cat === "Residential"
    ? (r.bhks.length ? r.bhks.map((b) => optLabel(cfg, bf, b)).join(" or ") : "Any size")
    : (r.types.length ? r.types.map((t) => optLabel(cfg, tf, t)).join(" or ") : "Any type")
  const loc = r.locs.length ? (r.locs.length > 1 ? locLabel(cfg, r.locs[0]) + " +" + (r.locs.length - 1) : locLabel(cfg, r.locs[0])) : "Any locality"
  return a + ", " + budgetTxt(L) + ", " + loc
}
