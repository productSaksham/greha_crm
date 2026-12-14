import type { Config, Inventory } from "./types"
import { fieldOf, optLabel, optsOf, floorTotals, draftFloors, str, photosOf, type Draft } from "./fields"
import { has, ord, lakhTxt, rupees } from "./format"

export const floorName = (k: number) => (k === 0 ? "Ground floor" : ord(k) + " floor")

// ---- names and short texts for a property ----
export const typeLabel = (cfg: Config, i: { type: string }) => {
  const f = fieldOf(cfg, "inv", "type")
  const o = f ? optsOf(cfg, f).find((o) => String(o.id) === String(i.type)) : undefined
  return o ? o.short || o.label : String(i.type)
}
export const bhkLabel = (cfg: Config, i: Inventory) => {
  if (i.type === "House") return (i.bhk ?? 0) > 0 ? i.bhk + " BHK" : "Open space"
  return optLabel(cfg, fieldOf(cfg, "inv", "bhk"), i.bhk)
}
export const titleOf = (cfg: Config, i: Inventory) =>
  i.cat === "Residential" ? bhkLabel(cfg, i) + " " + typeLabel(cfg, i) : typeLabel(cfg, i)
export const areaTxt = (i: Inventory) =>
  has(i.area) ? i.area + " " + (i.areaUnit === "sqyd" ? "sq yd" : "sq ft") : ""
export const floorTxt = (i: Inventory) => {
  if (i.type === "House") {
    return has(i.hf) ? ((i.hf ?? 0) > 1 ? "Ground + " + ((i.hf ?? 0) - 1) + ((i.hf ?? 0) > 2 ? " floors" : " floor") : "Ground floor") : ""
  }
  return !has(i.floor) ? "" : i.floor === 0 ? "Ground floor" : ord(i.floor ?? 0) + " floor"
}
export const money = (i: Inventory) =>
  i.listing === "Sale" ? lakhTxt(i.price ?? 0) : rupees(i.price ?? 0) + "/mo"
export const parkTxt = (cfg: Config, n: number | null) => optLabel(cfg, fieldOf(cfg, "inv", "parking"), n)

export function propName(cfg: Config, i: Inventory) {
  let size = ""
  if (i.type === "House") size = [bhkLabel(cfg, i), has(i.hf) && (i.hf ?? 0) > 1 ? "G+" + ((i.hf ?? 1) - 1) : ""].filter(Boolean).join(", ")
  else if (i.cat === "Residential") size = bhkLabel(cfg, i)
  else size = areaTxt(i)
  const place = String(i.x.society ?? i.x.landmark ?? "")
  return [size, place].filter(Boolean).join(" · ")
}

// Message sent from the WhatsApp button on the property page. Edit this to change it.
export function propShareText(cfg: Config, i: Inventory, locality: string) {
  return `${titleOf(cfg, i)} ${i.listing === "Sale" ? "for sale" : "for rent"} in ${locality}\n${floorTxt(i)} · ${areaTxt(i)}\n${money(i)}\n– Greha`
}

// ---- photo spots ----
// How many bedrooms, bathrooms and floors a property has (they decide the photo spots)
export interface SlotCounts { cat: string; nb: number; nt: number; nf: number }
export function countsOfRecord(i: Inventory): SlotCounts {
  if (i.type === "House") {
    const t = floorTotals(i.floors ?? [])
    return { cat: i.cat, nb: t.bhk, nt: t.baths, nf: t.n }
  }
  return { cat: i.cat, nb: i.bhk ?? 0, nt: i.baths ?? 0, nf: 0 }
}
export function countsOfDraft(d: Draft): SlotCounts {
  const cat = str(d, "cat")
  if (str(d, "type") === "House") {
    const t = floorTotals(draftFloors(d))
    return { cat, nb: t.bhk, nt: t.baths, nf: t.n }
  }
  return { cat, nb: Number(str(d, "bhk")) || 0, nt: Number(str(d, "baths")) || 0, nf: 0 }
}

export function slotsFor(cfg: Config, c: SlotCounts) {
  const out: { id: string; label: string }[] = []
  const list = c.cat === "Commercial" ? cfg.inv.spots.Commercial : cfg.inv.spots.Residential
  for (const s of list.filter((s) => !s.archived)) {
    if (s.kind === "bed") {
      for (let k = 0; k < c.nf; k++) out.push({ id: "fl" + (k + 1), label: floorName(k) })
      for (let k = 1; k <= c.nb; k++) out.push({ id: "bed" + k, label: "Bedroom " + k })
    } else if (s.kind === "bath") {
      for (let k = 1; k <= c.nt; k++) out.push({ id: "bath" + k, label: "Bathroom " + k })
    } else out.push({ id: s.id, label: s.label })
  }
  return out
}

export interface PhotoSet { photos: Record<string, string>; extra: string[]; cover: string }
export const photoCount = (o: PhotoSet) => Object.keys(o.photos).length + o.extra.length
export const draftPhotoSet = (d: Draft): PhotoSet => ({ photos: photosOf(d), extra: (d.extra ?? []) as string[], cover: str(d, "cover") })

export const urlOf = (o: PhotoSet, k: string): string | undefined =>
  /^x\d+$/.test(k) ? o.extra[Number(k.slice(1))] : o.photos[k]

export function coverKeyOf(o: PhotoSet, slots: { id: string }[]): string | null {
  if (o.cover && urlOf(o, o.cover)) return o.cover
  const f = slots.find((s) => o.photos[s.id])
  if (f) return f.id
  return o.extra.length ? "x0" : null
}
export function coverUrl(cfg: Config, i: Inventory) {
  const k = coverKeyOf(i, slotsFor(cfg, countsOfRecord(i)))
  return k ? urlOf(i, k) ?? null : null
}
export function galItems(cfg: Config, i: Inventory) {
  const slots = slotsFor(cfg, countsOfRecord(i))
  const items = [
    ...slots.filter((s) => i.photos[s.id]).map((s) => ({ k: s.id, url: i.photos[s.id], label: s.label })),
    ...i.extra.map((u, n) => ({ k: "x" + n, url: u, label: "Photo " + (n + 1) })),
  ]
  const c = coverKeyOf(i, slots)
  const ci = items.findIndex((x) => x.k === c)
  if (ci > 0) items.unshift(items.splice(ci, 1)[0])
  return items
}

// Shrinks a chosen photo so it fits in browser storage
export function shrinkImage(file: File): Promise<string | null> {
  return new Promise((res) => {
    const r = new FileReader()
    r.onload = () => {
      const im = new Image()
      im.onload = () => {
        const sc = Math.min(1, 1000 / Math.max(im.width, im.height))
        const c = document.createElement("canvas")
        c.width = Math.round(im.width * sc)
        c.height = Math.round(im.height * sc)
        c.getContext("2d")?.drawImage(im, 0, 0, c.width, c.height)
        res(c.toDataURL("image/jpeg", 0.75))
      }
      im.onerror = () => res(null)
      im.src = String(r.result)
    }
    r.onerror = () => res(null)
    r.readAsDataURL(file)
  })
}
