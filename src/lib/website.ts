import type { Inventory } from "./types"

// Rules for showing a property on the public website. Pure functions.

export const SITE = "https://greha.in"
export const publicLink = (slug: string) => `${SITE}/p/${slug}`

// Why a property cannot go on the website yet. Empty text means it can.
export function webBlocker(i: Pick<Inventory, "status" | "price" | "locality" | "cover" | "photos" | "extra">): string {
  const x = /^x(\d+)$/.exec(i.cover)
  const photoUrl = !i.cover ? "" : x ? (i.extra[Number(x[1])] ?? "") : (i.photos[i.cover] ?? "")
  if (!photoUrl) return "Add a cover photo first."
  if (!(typeof i.price === "number" && i.price > 0)) return "Add a price first."
  if (!i.locality) return "Add a locality first."
  if (i.status !== "Available") return "Only Available properties can be on the website."
  return ""
}
