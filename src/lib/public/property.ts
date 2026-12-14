import "server-only"
import type { Config, Inventory } from "@/lib/types"
import { createAdminClient } from "@/lib/supabase/admin"
import type { Db, Row } from "@/lib/db/common"
import { must, s } from "@/lib/db/common"
import { loadConfig, loadInventory, loadStatusMaps } from "@/lib/db/load"

// The public page has no login, so it reads with the server-only admin connection.
// Everything here is scoped to ONE property and its shop, and owner details are blanked
// before anything leaves this file.

export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://greha.in"

export interface PublicProperty { cfg: Config; prop: Inventory; shop: string; similar: Inventory[] }

const clean = (i: Inventory): Inventory => ({ ...i, owner: "", phone: "" })

export const adminDb = () => createAdminClient() as unknown as Db

// Finds a property by its public code. Deleted or unknown codes give null.
export async function loadPublicProperty(slug: string): Promise<PublicProperty | null> {
  if (!/^[a-z0-9]{6}$/.test(slug)) return null
  const db = adminDb()
  const found = must(await db.from("properties").select("id,shop_id,category,listing,locality_id,price").eq("public_slug", slug).is("deleted_at", null).limit(1)) as Row[]
  if (!found.length) return null
  const row = found[0]
  const shop = s(row, "shop_id")
  const maps = await loadStatusMaps(db, shop)
  const [cfg, [prop]] = await Promise.all([loadConfig(db, shop), loadInventory(db, maps, [s(row, "id")])])
  if (!prop) return null

  // A few similar properties that are still Available, same locality first
  let similar: Inventory[] = []
  const availableId = maps.idByKey.inv["Available"]
  if (availableId) {
    const cand = must(await db.from("properties").select("id,locality_id,price").eq("shop_id", shop).eq("status_id", availableId)
      .eq("listing", s(row, "listing")).eq("category", s(row, "category")).neq("id", s(row, "id")).is("deleted_at", null).limit(30)) as Row[]
    const price = Number(row.price ?? 0)
    const ids = cand
      .sort((a, b) => Number(s(b, "locality_id") === s(row, "locality_id")) - Number(s(a, "locality_id") === s(row, "locality_id")) || Math.abs(Number(a.price) - price) - Math.abs(Number(b.price) - price))
      .slice(0, 3).map((c) => s(c, "id"))
    similar = (await loadInventory(db, maps, ids)).map(clean)
  }
  return { cfg, prop: clean(prop), shop, similar }
}
