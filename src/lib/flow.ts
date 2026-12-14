import type { Config, Field, Module } from "./types"
import { digits } from "./format"
import { applies, arr, keyOf, str, floorsOk, type Draft } from "./fields"
import { INTENTS } from "./intents"
import { photoCount, draftPhotoSet } from "./inventory"

// Steps of the add/edit forms. Sections come from the Settings screens.
export interface Pane {
  name: string
  kind: "pick" | "form" | "photos"
  fields: Field[]
  secs: string[]
  optional?: boolean
  // only for "pick" steps
  field?: string
  title?: string
  sub?: string
  opts?: [string, string, string][]
}

const PANES: Record<Module, [string, string[]][]> = {
  inv: [["Property", ["Property"]], ["Location", ["Location"]], ["Size and floor", ["Size and floor"]], ["Price and owner", ["Pricing", "Availability", "Owner", "Status"]]],
  lead: [["Customer", ["Customer"]], ["Requirement", ["Requirement"]], ["Budget", ["Budget"]], ["Preferences", ["Preferences"]]],
  loan: [["Customer", ["Customer"]], ["Loan", ["Loan"]], ["Income", ["Income"]], ["Location", ["Location"]]],
}
const AFTER: Record<Module, [string, string[]][]> = {
  inv: [["Amenities and features", ["Rooms and layout", "Parking", "Property details", "Amenities", "Rent preferences", "Shop details", "About this property"]]],
  lead: [],
  loan: [],
}

export function panesFor(cfg: Config, mod: Module, d: Draft, isEdit: boolean): Pane[] {
  const ctx = { cat: str(d, "cat") || "Residential", listing: str(d, "listing") || "Sale", intent: str(d, "intent") || "Buy", type: str(d, "type") }
  const fs = cfg[mod].fields.filter((f) => applies(f, ctx, isEdit))
  const known = [...PANES[mod], ...AFTER[mod]].flatMap((p) => p[1])
  const out: Pane[] = []

  if (!isEdit && mod !== "loan") {
    out.push({
      name: "Category", kind: "pick", field: "cat", fields: [], secs: [],
      title: mod === "inv" ? "What kind of property?" : "What is the customer looking for?",
      sub: mod === "inv" ? "Choose a category for the new listing." : "Start with the type of property.",
      opts: [["Residential", "Residential", "Flats, builder floors, independent houses"], ["Commercial", "Commercial", "Shops"]],
    })
    out.push(
      mod === "inv"
        ? { name: "Sale or rent", kind: "pick", field: "listing", fields: [], secs: [], title: "Is it for sale or for rent?", sub: "", opts: [["Sale", "For sale", "Owner wants to sell"], ["Rent", "For rent", "Owner wants to rent it out"]] }
        : { name: "Looking to", kind: "pick", field: "intent", fields: [], secs: [], title: "What do they want to do?", sub: "", opts: INTENTS.map((o) => [o.v, o.t, o.s] as [string, string, string]) }
    )
  }
  for (const [name, secs] of PANES[mod]) {
    const items = fs.filter((f) => secs.includes(f.section || "Details"))
    if (items.length) out.push({ name, secs, fields: items, kind: "form" })
  }
  const extra = [...new Set(fs.map((f) => f.section || "Details"))].filter((x) => !known.includes(x))
  for (const sec of extra) out.push({ name: sec, secs: [sec], fields: fs.filter((f) => (f.section || "Details") === sec), kind: "form" })
  if (mod === "inv") out.push({ name: "Photos", kind: "photos", fields: [], secs: [], optional: true })
  for (const [name, secs] of AFTER[mod]) {
    const items = fs.filter((f) => secs.includes(f.section || "Details"))
    if (items.length) out.push({ name, secs, fields: items, kind: "form", optional: true })
  }
  return out
}

export function hasVal(f: Field, d: Draft) {
  if (f.type === "floors") return floorsOk(d)
  const v = d[keyOf(f)]
  if (Array.isArray(v)) return v.length > 0
  return v != null && String(v).trim() !== "" && !(f.def != null && String(v) === String(f.def) && !f.req)
}

export function paneDone(pane: Pane, d: Draft) {
  if (pane.kind === "pick") return !!d[pane.field ?? ""]
  if (pane.kind === "photos") return photoCount(draftPhotoSet(d)) > 0
  const req = pane.fields.filter((f) => f.req)
  const phonesOk = pane.fields.filter((f) => f.type === "phone").every((f) => !hasVal(f, d) || digits(d[keyOf(f)]).length >= 10)
  if (req.length) return req.every((f) => hasVal(f, d)) && phonesOk
  return pane.fields.some((f) => hasVal(f, d))
}

// "How complete is this listing" meter, 0 to 100
export function strengthOf(cfg: Config, mod: Module, d: Draft, isEdit: boolean) {
  const ctx = { cat: str(d, "cat"), listing: str(d, "listing"), intent: str(d, "intent"), type: str(d, "type") }
  const fs = cfg[mod].fields.filter((f) => applies(f, ctx, isEdit))
  const req = fs.filter((f) => f.req)
  const ok = (f: Field) => hasVal(f, d) && (f.type !== "phone" || digits(d[keyOf(f)]).length >= 10)
  const opt = fs.filter((f) => !f.req && f.id !== "status")
  const a = req.length ? (req.filter(ok).length / req.length) * 60 : 0
  const b = 20 * Math.min(1, photoCount(draftPhotoSet(d)) / 5)
  const c = 20 * Math.min(1, opt.filter((f) => hasVal(f, d)).length / 6)
  return Math.round(a + b + c)
}

export const pickValueText = (p: Pane, d: Draft) => {
  const v = str(d, p.field ?? "")
  if (!v) return ""
  if (p.field === "listing") return v === "Sale" ? "For sale" : "For rent"
  if (p.field === "intent") return INTENTS.find((i) => i.v === v)?.t ?? v
  return v
}
export { arr }
