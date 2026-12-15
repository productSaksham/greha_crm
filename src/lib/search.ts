import type { AppData, Config, Inventory, Lead, Loan } from "./types"

// Search over what is already loaded. Pure functions.

export const MAX_PEOPLE = 8
export const MAX_PLACES = 6

export type PersonRec =
  | { kind: "lead"; rec: Lead }
  | { kind: "loan"; rec: Loan }
  | { kind: "owner"; rec: Inventory }

export interface Person { key: string; name: string; phone: string; recs: PersonRec[]; score: number }
export interface Found { people: Person[]; places: Inventory[] }

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
const words = (s: string) => norm(s).split(" ").filter(Boolean)
const onlyDigits = (s: string) => s.replace(/\D/g, "")
const last10 = (s: string) => onlyDigits(s).slice(-10)

function grams(w: string): Set<string> {
  const p = "  " + w + " "
  const out = new Set<string>()
  for (let i = 0; i + 3 <= p.length; i++) out.add(p.slice(i, i + 3))
  return out
}
// 0 to 1: how alike two words are (shared 3-letter pieces)
export function similarity(a: string, b: string): number {
  const x = grams(a), y = grams(b)
  let both = 0
  for (const g of x) if (y.has(g)) both++
  return both / (x.size + y.size - both)
}

// How well one typed word matches one real word: 3 starts, 2 contains, 1 typo, 0 none
function wordScore(q: string, w: string): number {
  if (w.startsWith(q)) return 3
  if (q.length >= 2 && w.includes(q)) return 2
  if (q.length >= 3 && q[0] === w[0] && similarity(q, w) >= 0.3) return 1
  return 0
}

// Every typed word must match one of the real words. Returns the weakest word's score, or 0.
function allWords(q: string[], target: string[]): number {
  let worst = 3
  for (const qw of q) {
    let best = 0
    for (const w of target) best = Math.max(best, wordScore(qw, w))
    if (best === 0) return 0
    worst = Math.min(worst, best)
  }
  return worst
}


// Text used to find a property by place or type
function placeText(cfg: Config, i: Inventory): string[] {
  const loc = cfg.loc.find((o) => o.id === i.locality)?.label ?? i.locality
  const type = cfg.inv.fields.find((f) => f.id === "type")?.opts?.find((o) => o.id === i.type)
  return words([loc, String(i.x.society ?? ""), String(i.x.landmark ?? ""), type?.label ?? i.type, type?.short ?? "", i.listing === "Sale" ? "sale" : "rent", i.cat, i.bhk ? i.bhk + " bhk" : ""].join(" "))
}

export function search(d: AppData, text: string): Found {
  const q = words(text)
  const empty: Found = { people: [], places: [] }
  if (q.length === 0) return empty
  const qDigits = onlyDigits(text)
  const phoneMode = qDigits.length >= 3 && /^[\d\s+\-()]+$/.test(text.trim())

  // Group every record by person (same last 10 digits of the phone)
  const groups = new Map<string, Person>()
  const add = (name: string, phone: string, r: PersonRec, id: string) => {
    const key = last10(phone).length >= 7 ? last10(phone) : "id:" + id
    const g = groups.get(key) ?? { key, name, phone, recs: [], score: 0 }
    if (!g.name) g.name = name
    if (!g.phone) g.phone = phone
    g.recs.push(r)
    groups.set(key, g)
  }
  for (const r of d.leads) add(r.name, r.phone, { kind: "lead", rec: r }, r.id)
  for (const r of d.loans) add(r.name, r.phone, { kind: "loan", rec: r }, r.id)
  for (const r of d.inv) add(r.owner, r.phone, { kind: "owner", rec: r }, r.id)

  const people: Person[] = []
  for (const g of groups.values()) {
    let score = 0
    if (phoneMode) {
      const p = onlyDigits(g.phone)
      if (p.endsWith(qDigits)) score = 100
      else if (p.includes(qDigits)) score = 60
    } else {
      // The typed words must all fit one name on the person
      const names = new Set(g.recs.map((r) => (r.kind === "owner" ? r.rec.owner : r.rec.name)))
      for (const n of names) {
        const s = allWords(q, words(n))
        if (s === 0) continue
        const starts = norm(n).startsWith(norm(text))
        score = Math.max(score, starts ? 90 : s === 3 ? 80 : s === 2 ? 70 : 40)
      }
    }
    if (score > 0) people.push({ ...g, score })
  }
  people.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))

  const places: Inventory[] = []
  if (!phoneMode) {
    for (const i of d.inv) if (allWords(q, placeText(d.cfg, i)) > 0) places.push(i)
  }
  return { people: people.slice(0, MAX_PEOPLE), places: places.slice(0, MAX_PLACES) }
}
