import type { createClient } from "@/lib/supabase/server"
import type { Module } from "@/lib/types"

export type Db = Awaited<ReturnType<typeof createClient>>
export type Row = Record<string, unknown>

export const BUCKET = "greha-files"
export const SIGNED_SECONDS = 60 * 60 * 12

// App module names -> database module names
export const DB_MODULE: Record<Module, string> = { inv: "inventory", lead: "property_lead", loan: "loan_lead" }

// Small readers for loosely typed database rows
export const s = (r: Row, k: string) => String(r[k] ?? "")
export const ns = (r: Row, k: string) => (r[k] == null ? null : String(r[k]))
export const n = (r: Row, k: string) => (r[k] == null ? null : Number(r[k]))
export const day = (r: Row, k: string) => s(r, k).slice(0, 10)

// Throws a readable error when a database call failed
export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return (res.data ?? ([] as unknown as T)) as T
}

// The storage path is inside every signed link, so we can recover it from the link
export function pathFromUrl(url: string): string | null {
  const m = /\/object\/sign\/greha-files\/([^?]+)/.exec(url)
  return m ? decodeURIComponent(m[1]) : null
}
