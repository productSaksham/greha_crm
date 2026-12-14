import type { Config, Field, Module, Option, Val } from "./types"
import { digits, dateTxt } from "./format"

// ---- form data: one value per field, keyed by keyOf(field) ----
export interface FloorDraft { layout?: string; baths?: string }
export type DraftVal = string | string[] | Record<string, string> | FloorDraft[]
export type Draft = Record<string, DraftVal>

export const str = (d: Draft, k: string): string => {
  const v = d[k]
  return typeof v === "string" ? v : ""
}
export const arr = (d: Draft, k: string): string[] => {
  const v = d[k]
  return Array.isArray(v) ? (v as string[]) : []
}
export const photosOf = (d: Draft) => (d.photos ?? {}) as Record<string, string>
export const floorsOf = (d: Draft) => (Array.isArray(d.floorsLayout) ? (d.floorsLayout as FloorDraft[]) : [])

// ---- field and option lookups ----
export const fieldOf = (cfg: Config, mod: Module, id: string) => cfg[mod].fields.find((f) => f.id === id)
export const keyOf = (f: Field) => (f.core ? f.id : "c_" + f.id)
export const isSmall = (f: Field) => ["select", "number", "text", "phone", "date", "pin"].includes(f.type)
export const hasOpts = (f: Field) => ["select", "chips", "multi"].includes(f.type)

export function optsOf(cfg: Config, f: Field): Option[] {
  if (f.src === "loc") return cfg.loc
  if (f.src === "invstatus") return cfg.inv.statuses
  if (f.type === "yesno") return [{ id: "yes", label: "Yes" }, { id: "no", label: "No" }]
  return f.opts ?? []
}
export function optLabel(cfg: Config, f: Field | undefined, id: unknown): string {
  if (!f) return String(id ?? "")
  const o = optsOf(cfg, f).find((o) => String(o.id) === String(id))
  return o ? o.label : String(id ?? "")
}
export const locLabel = (cfg: Config, id: string) => cfg.loc.find((o) => o.id === id)?.label ?? id
export const statusOpt = (cfg: Config, mod: Module, id: string) =>
  cfg[mod].statuses.find((o) => o.id === id)
export const statusLabel = (cfg: Config, mod: Module, id: string) => statusOpt(cfg, mod, id)?.label ?? id

// ---- which fields show for which record ----
export interface Ctx { cat?: string; listing?: string; intent?: string; type?: string }

export const labelFor = (f: Field, d: Ctx) =>
  f.label2 && (d.listing === "Rent" || d.intent === "Rent in") ? f.label2 : f.label

export function applies(f: Field, d: Ctx, isEdit: boolean) {
  return (
    !f.hidden &&
    (!f.cat || f.cat === d.cat) &&
    (!f.listing || f.listing === d.listing) &&
    (!f.forTypes || (d.type !== undefined && f.forTypes.includes(d.type))) &&
    (!f.notTypes || !d.type || !f.notTypes.includes(d.type)) &&
    (!f.edit || isEdit)
  )
}

// Options shown in a form (archived ones only if already chosen)
export function formOpts(cfg: Config, mod: Module, f: Field, d: Draft) {
  const key = keyOf(f)
  const cur = d[key]
  const chosen = Array.isArray(cur) ? (cur as string[]).map(String) : [String(cur)]
  const cat = str(d, "cat"), listing = str(d, "listing")
  return optsOf(cfg, f)
    .filter((o) => (!o.for || o.for === cat) && (!o.archived || chosen.includes(String(o.id))))
    .map((o) => {
      let l = o.label
      if (mod === "inv" && o.id === "Sold / Rented" && o.label === "Sold / Rented") l = listing === "Sale" ? "Sold" : "Rented"
      return { v: o.id, l: l + (o.archived ? " (archived)" : "") }
    })
}

// Text for a custom field value
export function customText(cfg: Config, f: Field, v: Val | undefined): string {
  if (v == null || v === "" || (Array.isArray(v) && !v.length)) return ""
  if (f.type === "date") return dateTxt(String(v))
  if (Array.isArray(v)) return v.map((x) => optLabel(cfg, f, x)).join(", ")
  if (["select", "chips", "yesno"].includes(f.type)) return optLabel(cfg, f, v)
  return String(v)
}

// ---- blank form ----
export function blankData(cfg: Config, mod: Module): Draft {
  const d: Draft = mod === "inv" ? { cat: "", listing: "", photos: {}, extra: [], cover: "" } : mod === "lead" ? { cat: "", intent: "" } : {}
  for (const f of cfg[mod].fields) d[keyOf(f)] = f.type === "multi" || f.type === "floors" ? [] : f.def ?? ""
  return d
}

// ---- house floors (a house has one layout per floor) ----
export const bedsOf = (l?: string) => (!l || l === "hall" ? 0 : Number(l) || 0)

export function draftFloors(d: Draft): FloorDraft[] {
  const n = Math.max(0, Math.min(10, Math.floor(Number(str(d, "hf")) || 0)))
  const list = floorsOf(d)
  const same = str(d, "sameLayout") !== "no"
  return Array.from({ length: n }, (_, k) => (same ? list[0] : list[k]) || {})
}
export function floorTotals(fl: { layout?: string; baths?: number | string }[]) {
  let bhk = 0, baths = 0
  for (const x of fl) { bhk += bedsOf(x.layout); baths += Number(x.baths) || 0 }
  return { bhk, baths, n: fl.length }
}
export const floorsOk = (d: Draft) => {
  const fl = draftFloors(d)
  return fl.length > 0 && fl.every((x) => x.layout && x.baths)
}

// ---- checking a form: returns the fields that are missing ----
export interface Missing { f: Field; nm: string }

export function missing(cfg: Config, mod: Module, d: Draft, isEdit: boolean): Missing[] {
  const out: Missing[] = []
  const ctx: Ctx = { cat: str(d, "cat"), listing: str(d, "listing"), intent: str(d, "intent"), type: str(d, "type") }
  for (const f of cfg[mod].fields) {
    if (!applies(f, ctx, isEdit)) continue
    const v = d[keyOf(f)]
    if (f.type === "floors") { if (!floorsOk(d)) out.push({ f, nm: "the layout and bathrooms of each floor" }); continue }
    if (f.id === "hf" && v !== "" && !(Number(v) >= 1)) { out.push({ f, nm: "at least 1 floor" }); continue }
    const empty = Array.isArray(v) ? !v.length : v == null || String(v).trim() === ""
    const nm = f.errName ?? labelFor(f, ctx).replace(/\s*\(.*\)/, "").toLowerCase()
    if (f.type === "pin") { if (digits(v).length !== 6) out.push({ f, nm: "a 6-digit " + nm }); continue }
    if (f.type === "phone") { if ((f.req || !empty) && digits(v).length < 10) out.push({ f, nm: "a 10-digit " + nm }) }
    else if (f.req && empty) out.push({ f, nm })
  }
  return out
}
