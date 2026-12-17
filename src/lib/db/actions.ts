"use server"

import { after } from "next/server"
import type { AppData, Inventory, Lead, Loan } from "@/lib/types"
import { createClient } from "@/lib/supabase/server"
import { getShopId, loadData, NotLinkedError, loadInventory, loadLeads, loadLoans, loadStatusMaps } from "./load"
import { syncWebsitePhotos } from "./website"
import { must, type Row } from "./common"
import { deleteInventory, deleteLeads, deleteLoans, saveConfig, saveInventory, saveLeads, saveLoans, type Changes } from "./save"

export type SaveResult =
  | { ok: true; inv: Inventory[]; leads: Lead[]; loans: Loan[] }
  | { ok: false; error: string }

// Saves what changed, then sends back the fresh copies (with new private links for photos and files)
export async function saveChanges(c: Changes): Promise<SaveResult> {
  try {
    const db = await createClient()
    const shop = await getShopId(db)
    if (c.cfg) await saveConfig(db, shop, c.cfg)
    const maps = await loadStatusMaps(db)
    if (c.inv?.length) await saveInventory(db, shop, maps, c.inv)
    if (c.leads?.length) await saveLeads(db, shop, maps, c.leads)
    if (c.loans?.length) await saveLoans(db, shop, maps, c.loans)
    // Deletes come last, after the lists no longer point at the removed records
    if (c.del?.leads?.length) await deleteLeads(db, c.del.leads)
    if (c.del?.loans?.length) await deleteLoans(db, c.del.loans)
    if (c.del?.inv?.length) await deleteInventory(db, c.del.inv)
    const ids = (l?: { id: string }[]) => (l ?? []).map((x) => x.id)
    // Website copies of the photos are made after the answer is sent, so Save never waits for them
    const saved = ids(c.inv)
    if (saved.length) {
      after(async () => {
        try {
          const db2 = await createClient()
          for (const id of saved) await syncWebsitePhotos(db2, shop, id)
        } catch (e) {
          console.error("Website photo copy failed:", e)
        }
      })
    }
    const [inv, leads, loans] = await Promise.all([
      loadInventory(db, maps, ids(c.inv)), loadLeads(db, maps, ids(c.leads)), loadLoans(db, maps, ids(c.loans)),
    ])
    return { ok: true, inv, leads, loans }
  } catch (e) {
    if (e instanceof NotLinkedError) return { ok: false, error: "Your login session has ended or is not linked to a shop. Refresh the page and log in again." }
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." }
  }
}

// Used after a failed save, to show what is really stored
export async function reloadAll(): Promise<AppData | null> {
  try {
    return await loadData()
  } catch {
    return null
  }
}

export type ResyncResult = { ok: true; photos: number; properties: number } | { ok: false; error: string }

// Owner only: rebuilds the website copies of photos for one property, or for every property that is on
// the website. Safe to run again. Used when a property was switched on outside the app, or a copy failed.
export async function resyncWebsitePhotos(id?: string): Promise<ResyncResult> {
  try {
    const db = await createClient()
    const shop = await getShopId(db)
    const { data: owner } = await db.rpc("is_owner")
    if (owner !== true) return { ok: false, error: "Only the owner can update the website photos." }
    let q = db.from("properties").select("id").eq("show_on_website", true).is("deleted_at", null)
    if (id) q = q.eq("id", id)
    const ids = (must(await q) as Row[]).map((r) => String(r.id))
    if (id && !ids.length) return { ok: false, error: "Switch the property on first." }
    for (const pid of ids) await syncWebsitePhotos(db, shop, pid)
    const photos = ids.length ? (must(await db.from("website_photos").select("id").in("property_id", ids)) as Row[]).length : 0
    return { ok: true, photos, properties: ids.length }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not update the website photos." }
  }
}
