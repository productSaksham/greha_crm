import { test } from "node:test"
import * as assert from "node:assert/strict"
import { agreedTotal, checkAgreed, isAmount, tidyAgreed } from "./deal"
import { blankDeal, type LeadDeal } from "./types"

const d = (p: Partial<LeadDeal>): LeadDeal => ({ ...blankDeal(), ...p })

test("amounts: must be more than 0 and sensible", () => {
  for (const bad of [0, -1, NaN, Infinity, 1e12]) assert.equal(isAmount(bad), false)
  for (const good of [1, 25000, 99_999_999_999]) assert.equal(isAmount(good), true)
})

test("agreed total follows who pays", () => {
  assert.equal(agreedTotal(d({})), 0)
  assert.equal(agreedTotal(d({ commissionFrom: "Buyer", buyer: 10 })), 10)
  assert.equal(agreedTotal(d({ commissionFrom: "Seller", seller: 7 })), 7)
  assert.equal(agreedTotal(d({ commissionFrom: "Both", buyer: 10, seller: 7 })), 17)
  // an old seller value is ignored when only the buyer pays
  assert.equal(agreedTotal(d({ commissionFrom: "Buyer", buyer: 10, seller: 99 })), 10)
})

test("confirmed window checks", () => {
  assert.match(checkAgreed(d({})), /who the commission is from/)
  assert.match(checkAgreed(d({ commissionFrom: "Buyer" })), /commission amount/)
  assert.match(checkAgreed(d({ commissionFrom: "Buyer", buyer: 0 })), /commission amount/)
  assert.match(checkAgreed(d({ commissionFrom: "Seller", seller: -5 })), /commission amount/)
  assert.match(checkAgreed(d({ commissionFrom: "Both", buyer: 10 })), /seller/)
  assert.match(checkAgreed(d({ commissionFrom: "Both", seller: 10 })), /buyer/)
  assert.match(checkAgreed(d({ commissionFrom: "Buyer", buyer: 5, value: -1 })), /Deal value/)
  assert.equal(checkAgreed(d({ commissionFrom: "Buyer", buyer: 5, value: null })), "")
  assert.equal(checkAgreed(d({ commissionFrom: "Both", buyer: 5, seller: 6, value: 0 })), "")
})

test("tidy keeps only what applies and rounds to whole rupees", () => {
  const t = tidyAgreed(d({ commissionFrom: "Buyer", buyer: 100.6, seller: 50, value: 999.4 }))
  assert.deepEqual([t.buyer, t.seller, t.value], [101, null, 999])
  const s = tidyAgreed(d({ commissionFrom: "Seller", buyer: 50, seller: 20.2 }))
  assert.deepEqual([s.buyer, s.seller], [null, 20])
  const b = tidyAgreed(d({ commissionFrom: "Both", buyer: 1.5, seller: 2.5 }))
  assert.deepEqual([b.buyer, b.seller], [2, 3])
})
