"use client"

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import type { AppData, Role } from "./types"
import { reloadAll, saveChanges } from "./db/actions"
import type { Changes } from "./db/save"

interface Store {
  data: AppData
  // Only the owner uses the dashboard for now
  role: Role
  // Change the data: write your changes inside the function. It is saved to the database.
  update: (fn: (d: AppData) => void) => void
  // A fresh unique id (the database needs real ids)
  uid: (prefix?: string) => string
  saving: boolean
}

const Ctx = createContext<Store | null>(null)

// A save that starts while the page is changing makes the page change wait for the save to finish.
// The add and edit forms call holdSaves(), so the next page opens first and the save runs right after.
let held: Promise<void> | null = null
export function holdSaves(until: Promise<void>) {
  held = Promise.race([until, new Promise<void>((r) => setTimeout(r, 8000))])
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

// Which records are new or different?
function changedRecords<T extends { id: string }>(before: T[], after: T[]): T[] {
  const old = new Map(before.map((r) => [r.id, JSON.stringify(r)]))
  return after.filter((r) => old.get(r.id) !== JSON.stringify(r))
}

// Swap in the fresh copy of a record, unless it was edited again while saving
function merge<T extends { id: string }>(now: T[], sent: T[], fresh: T[]): T[] {
  return now.map((r) => {
    const f = fresh.find((x) => x.id === r.id)
    const s = sent.find((x) => x.id === r.id)
    return f && s && same(r, s) ? f : r
  })
}

// Holds the data on screen and saves every change to Supabase, one at a time
export function StoreProvider({ initial, children }: { initial: AppData; children: ReactNode }) {
  const [data, setData] = useState<AppData>(initial)
  const [saving, setSaving] = useState(false)
  const ref = useRef<AppData>(initial)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const waiting = useRef(0)

  const send = useCallback((c: Changes) => {
    waiting.current++
    setSaving(true)
    queue.current = queue.current.then(async () => {
      if (held) await held
      try {
        const res = await saveChanges(c)
        if (!res.ok) throw new Error(res.error)
        const next: AppData = { ...ref.current }
        next.inv = merge(next.inv, c.inv ?? [], res.inv)
        next.leads = merge(next.leads, c.leads ?? [], res.leads)
        next.loans = merge(next.loans, c.loans ?? [], res.loans)
        ref.current = next
        setData(next)
      } catch (e) {
        toast.error("Could not save: " + (e instanceof Error ? e.message : "unknown problem"))
        const fresh = await reloadAll()
        if (fresh) { ref.current = fresh; setData(fresh) }
      } finally {
        waiting.current--
        if (waiting.current === 0) setSaving(false)
      }
    })
  }, [])

  const update = useCallback((fn: (d: AppData) => void) => {
    const before = ref.current
    const copy = structuredClone(before)
    fn(copy)
    ref.current = copy
    setData(copy)
    const c: Changes = {}
    if (!same(before.cfg, copy.cfg)) c.cfg = copy.cfg
    const inv = changedRecords(before.inv, copy.inv)
    const leads = changedRecords(before.leads, copy.leads)
    const loans = changedRecords(before.loans, copy.loans)
    const gone = (a: { id: string }[], b: { id: string }[]) => a.filter((r) => !b.some((x) => x.id === r.id)).map((r) => r.id)
    const del = { inv: gone(before.inv, copy.inv), leads: gone(before.leads, copy.leads), loans: gone(before.loans, copy.loans) }
    if (del.inv.length || del.leads.length || del.loans.length) c.del = del
    if (inv.length) c.inv = inv
    if (leads.length) c.leads = leads
    if (loans.length) c.loans = loans
    if (Object.keys(c).length) send(c)
  }, [send])

  const uid = useCallback(() => crypto.randomUUID(), [])

  return <Ctx.Provider value={{ data, role: "owner", update, uid, saving }}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error("useStore must be used inside StoreProvider")
  return s
}
