"use server"

import type { AppData, Inventory, Lead, Loan } from "@/lib/types"
import { createClient } from "@/lib/supabase/server"
import { getShopId, loadData, NotLinkedError, loadInventory, loadLeads, loadLoans, loadStatusMaps } from "./load"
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
