"use server"

import { adminDb } from "@/lib/public/property"
import { digits } from "@/lib/format"
import { must, s, type Row } from "@/lib/db/common"

// "Request a visit": anyone can send a name and mobile number. It becomes a new Property lead.
export async function requestVisit(slug: string, name: string, phone: string, trap: string): Promise<{ ok: true } | { ok: false; error: string }> {
  // Hidden field only bots fill in: pretend it worked
  if (trap) return { ok: true }
  const nm = name.trim().slice(0, 80)
  const ph = digits(phone).slice(-10)
  if (!nm) return { ok: false, error: "Please add your name." }
  if (ph.length !== 10) return { ok: false, error: "Please add a 10-digit mobile number." }
  if (!/^[a-z0-9]{6}$/.test(slug)) return { ok: false, error: "This property link is not valid." }

  try {
    const db = adminDb()
    const found = must(await db.from("properties").select("id,shop_id,category,listing,property_type,bhk,locality_id,price").eq("public_slug", slug).is("deleted_at", null).limit(1)) as Row[]
    if (!found.length) return { ok: false, error: "This property is no longer listed." }
    const p = found[0]
    const shop = s(p, "shop_id")

    const st = must(await db.from("statuses").select("id").eq("shop_id", shop).eq("module", "property_lead").eq("key", "New").limit(1)) as Row[]
    if (!st.length) return { ok: false, error: "Could not send your request. Please call us instead." }

    // The same person asking again about the same property does not make a second lead
    const dup = must(await db.from("property_leads").select("id,created_at").eq("shop_id", shop).eq("phone", ph).is("deleted_at", null).order("created_at", { ascending: false }).limit(1)) as Row[]
    if (dup.length && Date.now() - new Date(s(dup[0], "created_at")).getTime() < 24 * 3600 * 1000) return { ok: true }

    const res = must(await db.from("property_leads").insert({
      shop_id: shop, name: nm, phone: ph, category: s(p, "category"), intent: s(p, "listing") === "Sale" ? "Buy" : "Rent in",
      bhks: p.bhk != null ? [Number(p.bhk)] : [], property_types: [s(p, "property_type")], budget_max: Number(p.price ?? 0),
      locality_ids: p.locality_id ? [s(p, "locality_id")] : [], status_id: s(st[0], "id"), follow_up: new Date().toISOString().slice(0, 10),
    }).select("id")) as Row[]
    const leadId = s(res[0], "id")
    must(await db.from("lead_shortlist").insert({ shop_id: shop, lead_id: leadId, property_id: s(p, "id") }).select("id"))
    must(await db.from("activity_log").insert({ shop_id: shop, property_lead_id: leadId, entry_type: "remark", remark: "Asked for a visit from the website." }).select("id"))
    return { ok: true }
  } catch {
    return { ok: false, error: "Could not send your request. Please try again." }
  }
}
