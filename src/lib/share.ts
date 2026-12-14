import type { Config, Inventory, Lead } from "./types"
import { locLabel } from "./fields"
import { areaTxt, floorTxt, money, parkTxt, titleOf } from "./inventory"
import { dateTxt, digits, has, rupees } from "./format"

// ALL the WhatsApp wording lives in this one file. Change a line here and every share message changes.
// Rules: no owner name or phone, no emoji, no sign-off. Lines with no value are skipped.

const SITE = "https://greha.in"

// The public page for this property. Empty until the database has given it a code.
export const shareLink = (i: Inventory) => (i.slug ? `${SITE}/p/${i.slug}` : "")

// The highlights, one per line, each starting with "• "
export function buildShareLines(cfg: Config, i: Inventory): string[] {
  const rent = i.listing === "Rent"
  const place = [locLabel(cfg, i.locality), String(i.x.society ?? "").trim()].filter(Boolean).join(", ")
  const parking = has(i.parking) && (i.parking ?? 0) > 0 ? `${parkTxt(cfg, i.parking)} parking` : ""
  const price = rent
    ? rupees(i.price ?? 0) + " per month"
    : money(i) + (String(i.x.priceNeg ?? "").toLowerCase() === "yes" ? " · Negotiable" : "")
  const lines = [
    `${titleOf(cfg, i)} for ${rent ? "rent" : "sale"}`,
    place,
    [areaTxt(i), floorTxt(i)].filter(Boolean).join(" · "),
    [i.furn ?? "", parking].filter(Boolean).join(" · "),
    price,
  ]
  if (rent) {
    if (has(i.x.deposit)) lines.push("Deposit " + rupees(Number(i.x.deposit)))
    if (has(i.availFrom)) lines.push("Available from " + dateTxt(i.availFrom ?? ""))
  }
  return lines.filter((l) => l.trim()).map((l) => "• " + l)
}

// "Photos and full details:" and the link. Nothing at all if there is no link yet.
const linkBlock = (i: Inventory) => (shareLink(i) ? ["", "Photos and full details:", shareLink(i)] : [])

// The message for anyone: bullets, then the link as the very last line
export function buildShareText(cfg: Config, i: Inventory): string {
  return [...buildShareLines(cfg, i), ...linkBlock(i)].join("\n")
}

// The message to one lead, who is told why this property fits
export function buildLeadShareText(cfg: Config, i: Inventory, lead: Pick<Lead, "name">): string {
  const first = lead.name.trim().split(/\s+/)[0] || "there"
  return [`Hi ${first}, here is a property that fits what you are looking for:`, "", ...buildShareLines(cfg, i), ...linkBlock(i), "", "Shall I arrange a visit?"].join("\n")
}

// Opens straight into that lead's WhatsApp chat (Indian numbers: last 10 digits)
export const leadWhatsAppHref = (lead: Pick<Lead, "phone">, text: string) =>
  `https://wa.me/91${digits(lead.phone).slice(-10)}?text=${encodeURIComponent(text)}`

// Opens WhatsApp with the message, you pick the chat
export const whatsAppHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
