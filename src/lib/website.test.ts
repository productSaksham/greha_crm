import { test } from "node:test"
import * as assert from "node:assert/strict"
import { publicLink, webBlocker } from "./website"

const ok = { status: "Available", price: 48, locality: "pit", cover: "r_front", photos: { r_front: "u" }, extra: [] as string[] }

test("website: a complete, available property can go on", () => {
  assert.equal(webBlocker(ok), "")
})

test("website: each missing piece gives its own short reason", () => {
  assert.match(webBlocker({ ...ok, cover: "" }), /cover photo/)
  assert.match(webBlocker({ ...ok, cover: "r_front", photos: {} }), /cover photo/)
  assert.match(webBlocker({ ...ok, price: null }), /price/)
  assert.match(webBlocker({ ...ok, price: 0 }), /price/)
  assert.match(webBlocker({ ...ok, locality: "" }), /locality/)
  assert.match(webBlocker({ ...ok, status: "Sold / Rented" }), /Available/)
})

test("website: the public link uses the existing code", () => {
  assert.equal(publicLink("k3f9xa"), "https://greha.in/p/k3f9xa")
})
