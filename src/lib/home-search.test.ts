import { test } from "node:test"
import * as assert from "node:assert/strict"
import { search } from "./search"
import { applyFilters, expectedRows, istToday, lastMonths, receivedRows, toCollectRows, totalsOf } from "./home"
import { blankDeal, blankLoanDeal, type AppData, type Inventory, type Lead, type Loan } from "./types"

const inv = (p: Partial<Inventory>): Inventory => ({ id: "i1", cat: "Residential", listing: "Sale", type: "Flat", bhk: 2, baths: 2, floor: 1, tf: 4, area: 900, areaUnit: "sqft", furn: null, parking: 0, locality: "pitampura", price: 48, owner: "Sanjay Jain", phone: "98100 12345", status: "Available", added: "2026-01-01", photos: {}, extra: [], cover: "", x: {}, ...p })
const lead = (p: Partial<Lead>): Lead => ({ id: "l1", name: "Sanjay Jain", phone: "+91 9810012345", cat: "Residential", intent: "Buy", req: { bhks: [], types: [], minArea: 0, areaUnit: "sqft", bMin: 0, bMax: 0, locs: [], floorPref: "", parking: false }, status: "New", added: "2026-01-01", notes: "", short: [], x: {}, log: [], stages: [], deal: blankDeal(), lostReason: "", lostNote: "", docs: [], ...p })
const loan = (p: Partial<Loan>): Loan => ({ id: "n1", name: "Sanjay Jain", phone: "9810012345", loanType: "Home loan", amount: 40, employment: "", income: null, pincode: "", location: "", status: "New", notes: "", added: "2026-01-01", x: {}, log: [], stages: [], deal: blankLoanDeal(), docs: [], ...p })
const cfg = { loc: [{ id: "pitampura", label: "Pitampura" }], inv: { fields: [{ id: "type", opts: [{ id: "Flat", label: "Flat / Apartment", short: "Flat" }] }] } } as never
const data = (p: Partial<AppData>): AppData => ({ cfg, inv: [], leads: [], loans: [], ...p })

test("search: one person, one block, even across spaces and typos", () => {
  const d = data({ inv: [inv({}), inv({ id: "i2", owner: "Ravi Kumar", phone: "9999900000", locality: "rohini" })], leads: [lead({})], loans: [loan({})] })
  for (const t of ["sanjay jain", "SANJAY   JAIN", "sanjjya jain", "jain sanjay", "2345", "98100"]) {
    const r = search(d, t)
    assert.equal(r.people.length, 1, t)
    assert.equal(r.people[0].recs.length, 3, t)
  }
  assert.equal(search(d, "zzzz").people.length, 0)
  assert.equal(search(d, "").people.length, 0)
})

test("search: places and types, never other words", () => {
  const d = data({ inv: [inv({}), inv({ id: "i2", owner: "Ravi", phone: "9999900000", locality: "rohini" })] })
  assert.equal(search(d, "pitampura").places.length, 1)
  assert.equal(search(d, "2 bhk flat pitampura").places.length, 1)
  assert.equal(search(d, "pitampura shop").places.length, 0)
})

test("search: phone ending ranks first, limits apply", () => {
  const many = Array.from({ length: 12 }, (_, k) => inv({ id: "x" + k, owner: "Owner " + k, phone: "90000000" + String(10 + k) }))
  const r = search(data({ inv: many }), "owner")
  assert.equal(r.people.length, 8)
  const d = data({ leads: [lead({ id: "a", name: "A", phone: "9811123400" }), lead({ id: "b", name: "B", phone: "9400111111" })] })
  assert.equal(search(d, "400").people[0].name, "A")
})

test("received: this month only, lost and old months left out", () => {
  const dl = (received: number, receivedDate: string) => ({ ...blankDeal(), received, receivedDate })
  const d = data({
    leads: [lead({ id: "a", deal: dl(50000, "2026-12-10") }), lead({ id: "b", deal: dl(9, "2026-11-30") }), lead({ id: "c", status: "Lost", deal: dl(5, "2026-12-01") })],
    loans: [loan({ id: "d", deal: { ...blankLoanDeal(), received: 18000, receivedDate: "2026-12-15" } })],
  })
  const r = receivedRows(d, "2026-12")
  assert.equal(totalsOf(r).total, 68000)
  assert.equal(receivedRows(d, "all").length, 3)
})

test("to collect: not yet received and short, never twice", () => {
  const dl = { ...blankDeal(), commissionFrom: "Buyer" as const, buyer: 100000, registryDate: "2026-11-20" }
  const d = data({
    leads: [
      lead({ id: "a", status: "Registry", deal: dl }),
      lead({ id: "b", status: "Registry", deal: { ...dl, received: 40000, receivedDate: "2026-12-01" } }),
      lead({ id: "c", status: "Commission", deal: { ...dl, received: 100000, receivedDate: "2026-12-01" } }),
      lead({ id: "e", status: "Lost", deal: dl }),
    ],
    loans: [loan({ id: "d", status: "Disbursed", deal: { ...blankLoanDeal(), commission: 20000, disbursedDate: "2026-12-01" } })],
  })
  const rows = toCollectRows(d)
  assert.deepEqual(rows.map((r) => r.id), ["a", "b", "d"])
  assert.equal(rows[1].amount, 60000)
  assert.equal(rows[1].reason, "Short-paid")
  assert.equal(totalsOf(rows).total, 180000)
  assert.equal(applyFilters(rows, { type: "all", wait: 15, why: "all" }, "2026-12-15").length, 1)
  assert.equal(applyFilters(rows, { type: "loan", wait: 0, why: "all" }, "2026-12-15").length, 1)
  assert.equal(applyFilters(rows, { type: "all", wait: 0, why: "Short-paid" }, "2026-12-15").length, 1)
})

test("expected: confirmed with an agreed amount only", () => {
  const dl = { ...blankDeal(), commissionFrom: "Both" as const, buyer: 10, seller: 5 }
  const d = data({ leads: [lead({ id: "a", status: "Confirmed", deal: dl, log: [{ id: "1", date: "2026-12-05", type: "status", to: "Confirmed", remark: "", amount: 0 }] }), lead({ id: "b", status: "Confirmed" })] })
  const r = expectedRows(d)
  assert.equal(r.length, 1)
  assert.equal(r[0].amount, 15)
  assert.equal(r[0].date, "2026-12-05")
})

test("months run in India time", () => {
  assert.equal(istToday(new Date("2026-12-31T20:00:00Z")), "2027-01-01")
  const m = lastMonths(new Date("2026-12-15T06:00:00Z"))
  assert.equal(m.length, 12)
  assert.equal(m[0], "2026-12")
  assert.equal(m[11], "2026-01")
  assert.equal(lastMonths(new Date("2026-02-10T06:00:00Z"))[2], "2025-12")
})
