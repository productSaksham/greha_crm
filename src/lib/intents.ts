import type { Intent, Listing } from "./types"

export const INTENTS: { v: Intent; t: string; s: string; listing: Listing }[] = [
  { v: "Buy", t: "Buy", s: "Looking to buy a property", listing: "Sale" },
  { v: "Rent in", t: "Take on rent", s: "Looking for a place to rent", listing: "Rent" },
]
export const intentOf = (v: string) => INTENTS.find((i) => i.v === v) ?? INTENTS[0]
