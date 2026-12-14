import { test } from "node:test"
import * as assert from "node:assert/strict"
import { defaultConfig } from "./defaults"
import { buildLeadShareText, buildShareLines, buildShareText, leadWhatsAppHref } from "./share"
import type { Inventory } from "./types"

const cfg = defaultConfig()
const loc = cfg.loc[0]

const base: Inventory = {
  id: "p1", cat: "Residential", listing: "Sale", type: "Builder floor", bhk: 2, baths: 2, floor: 2, tf: 4, area: 900, areaUnit: "sqft",
  furn: "Semi-furnished", parking: 1, locality: loc.id, price: 92, owner: "Secret Owner", phone: "98100 00101", status: "Available",
  added: "2026-12-01", slug: "k3f9xa", photos: {}, extra: [], cover: "", x: { society: "Block B" },
}

test("sale message: bullets, then the link as the last line", () => {
  const t = buildShareText(cfg, base)
  assert.equal(t, [
    "• 2 BHK Builder floor for sale",
    `• ${loc.label}, Block B`,
    "• 900 sq ft · 100 gaj · 2nd floor",
    "• Semi-furnished · 1 car parking",
    "• ₹92 L",
    "",
    "Photos and full details:",
    "https://greha.in/p/k3f9xa",
  ].join("\n"))
})

test("negotiable is added to the sale price", () => {
  const l = buildShareLines(cfg, { ...base, x: { ...base.x, priceNeg: "yes" } })
  assert.ok(l.includes("• ₹92 L · Negotiable"))
})

test("rent message: monthly rent, deposit and available-from", () => {
  const l = buildShareLines(cfg, { ...base, listing: "Rent", price: 45000, availFrom: "2026-12-21", x: { society: "Block B", deposit: 90000 } })
  assert.equal(l[0], "• 2 BHK Builder floor for rent")
  assert.ok(l.includes("• ₹45,000 per month"))
  assert.ok(l.includes("• Deposit ₹90,000"))
  assert.ok(l.includes("• Available from 21 Dec"))
})

test("no parking: the parking part is skipped", () => {
  const l = buildShareLines(cfg, { ...base, parking: 0 })
  assert.ok(l.includes("• Semi-furnished"))
  assert.ok(!l.join("\n").includes("parking"))
})

test("lines with no value are skipped", () => {
  const l = buildShareLines(cfg, { ...base, furn: null, parking: 0, x: {} })
  assert.ok(l.every((x) => x.startsWith("• ") && x.trim().length > 2))
  assert.ok(!l.join("\n").includes("null"))
  assert.equal(l.length, 4)
})

test("never contains the owner's name or phone", () => {
  const t = buildShareText(cfg, base)
  assert.ok(!t.includes("Secret Owner") && !t.includes("98100"))
})

test("a property with no photos still gets a normal message", () => {
  assert.ok(buildShareText(cfg, { ...base, photos: {}, extra: [], cover: "" }).endsWith("https://greha.in/p/k3f9xa"))
})

test("no link yet: no link block, nothing broken", () => {
  const t = buildShareText(cfg, { ...base, slug: undefined })
  assert.ok(!t.includes("Photos and full details"))
  assert.ok(t.endsWith("• ₹92 L"))
})

test("lead message: greeting, same bullets and link, then the question", () => {
  const t = buildLeadShareText(cfg, base, { name: "Anita Sharma" })
  assert.ok(t.startsWith("Hi Anita, here is a property that fits what you are looking for:\n\n• 2 BHK Builder floor for sale"))
  assert.ok(t.endsWith("https://greha.in/p/k3f9xa\n\nShall I arrange a visit?"))
})

test("lead link opens that lead's chat with the last 10 digits", () => {
  const h = leadWhatsAppHref({ phone: "+91 98710 11001" }, "Hi there")
  assert.equal(h, "https://wa.me/919871011001?text=Hi%20there")
})
