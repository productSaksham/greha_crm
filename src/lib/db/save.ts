import "server-only"
import type { Config, Inventory, Lead, LeadDoc, Loan, LogEntry, Module } from "@/lib/types"
import { DB_MODULE, must, s, type Db, type Row } from "./common"
import { checkDocument, keepOrUpload, removeFiles, uploadDocument } from "./files"
import { loadStatusMaps, type StatusMaps } from "./load"
import { dropWebsitePhotos, syncWebsitePhotos } from "./website"
import { webBlocker } from "@/lib/website"

export interface Changes { cfg?: Config; inv?: Inventory[]; leads?: Lead[]; loans?: Loan[]; del?: { inv?: string[]; leads?: string[]; loans?: string[] } }

const none = (v: string | null | undefined) => (v ? v : null)

// ---------- settings ----------
export async function saveConfig(db: Db, shop: string, cfg: Config) {
  if (cfg.loc.length) {
    must(await db.from("localities").upsert(
      cfg.loc.map((o, i) => ({ id: o.id, shop_id: shop, name: o.label, sort_order: i, is_active: !o.archived })),
    ).select("id"))
  }
  const rows: Row[] = []
  for (const mod of Object.keys(DB_MODULE) as Module[]) {
    cfg[mod].statuses.forEach((o, i) => rows.push({
      shop_id: shop, module: DB_MODULE[mod], key: o.id, label: o.label, colour: o.hue ?? "grey", sort_order: i,
      is_locked: !!o.lock, is_closed: !!o.closed, is_active: !o.archived || !!o.lock,
    }))
  }
  must(await db.from("statuses").upsert(rows, { onConflict: "shop_id,module,key" }).select("id"))
  const forms = (Object.keys(DB_MODULE) as Module[]).map((mod) => ({
    shop_id: shop, module: DB_MODULE[mod], fields: cfg[mod].fields, photo_spots: mod === "inv" ? cfg.inv.spots : null,
  }))
  must(await db.from("form_settings").upsert(forms, { onConflict: "shop_id,module" }).select("id"))
}

// ---------- inventory ----------
export async function saveInventory(db: Db, shop: string, maps: StatusMaps, list: Inventory[], owner: boolean) {
  for (const r of list) {
    const status = maps.idByKey.inv[r.status]
    if (!status) throw new Error(`Unknown property status: ${r.status}`)
    // "Show on website": only the owner can change it, and only a complete, Available property can go on
    // A new property goes on the website by itself. The owner can switch any property off.
    const found = (must(await db.from("properties").select("show_on_website").eq("id", r.id)) as Row[])[0]
    const isNew = !found
    const was = found?.show_on_website === true
    const web = isNew ? true : owner ? r.showOnWeb === true : was
    if (web && !was && !isNew) {
      const why = webBlocker(r)
      if (why) throw new Error(why)
    }
    must(await db.from("properties").upsert({
      id: r.id, shop_id: shop, category: r.cat, listing: r.listing, property_type: r.type, bhk: r.bhk, bathrooms: r.baths,
      floor_number: r.floor, total_floors: r.tf, house_floor_count: r.hf ?? null, floors: r.floors ?? null,
      area: r.area, area_unit: r.areaUnit || "sqft", furnishing: r.furn, parking: r.parking, locality_id: none(r.locality),
      price: r.price, owner_name: r.owner, owner_phone: r.phone, status_id: status,
      availability: none(r.avail), available_from: none(r.availFrom), custom: r.x, show_on_website: web,
    }).select("id"))

    // Photos: keep stored ones, upload new ones, then rewrite the rows
    const want: [string, string][] = [...Object.entries(r.photos), ...r.extra.map((u, i): [string, string] => ["x" + i, u])]
    const folder = `${shop}/properties/${r.id}`
    const photoRows: Row[] = []
    for (const [slot, url] of want) {
      const path = await keepOrUpload(db, url, folder, slot)
      if (path) photoRows.push({ shop_id: shop, property_id: r.id, slot_key: slot, storage_path: path, is_cover: slot === r.cover, sort_order: photoRows.length })
    }
    const old = must(await db.from("property_photos").select("storage_path").eq("property_id", r.id)) as Row[]
    must(await db.from("property_photos").delete().eq("property_id", r.id).select("id"))
    if (photoRows.length) must(await db.from("property_photos").insert(photoRows).select("id"))
    const keep = new Set(photoRows.map((p) => s(p, "storage_path")))
    await removeFiles(db, old.map((o) => s(o, "storage_path")).filter((p) => !keep.has(p)))

    // Website copies of the photos follow the property while it is on the website
    if (web) await syncWebsitePhotos(db, shop, r.id)
    else if (was) await dropWebsitePhotos(db, r.id)
    if (web !== was) {
      must(await db.from("activity_log").insert({ shop_id: shop, property_id: r.id, entry_type: "remark", remark: web ? "Published on website" : "Removed from website" }).select("id"))
    }
  }
}

// Money is stored as whole rupees
const whole = (v: number | null) => (v === null || v === undefined ? null : Math.round(v))

// ---------- history ----------
async function saveLog(db: Db, shop: string, maps: StatusMaps, owner: { property_lead_id?: string; loan_lead_id?: string }, log: LogEntry[]) {
  const col = owner.property_lead_id ? "property_lead_id" : "loan_lead_id"
  const id = (owner.property_lead_id ?? owner.loan_lead_id) as string
  const have = new Set((must(await db.from("activity_log").select("id").eq(col, id)) as Row[]).map((x) => s(x, "id")))
  const fresh = log.filter((e) => !have.has(e.id)).map((e) => ({
    id: e.id, shop_id: shop, ...owner, entry_type: e.type, remark: e.remark, commission_amount: e.amount || 0,
    from_status_id: e.from ? maps.idByKey[col === "loan_lead_id" ? "loan" : "lead"][e.from] ?? null : null,
    to_status_id: e.to ? maps.idByKey[col === "loan_lead_id" ? "loan" : "lead"][e.to] ?? null : null,
  }))
  if (fresh.length) must(await db.from("activity_log").insert(fresh).select("id"))
}

// ---------- property leads ----------
export async function saveLeads(db: Db, shop: string, maps: StatusMaps, list: Lead[]) {
  for (const l of list) {
    const status = maps.idByKey.lead[l.status]
    if (!status) throw new Error(`Unknown lead status: ${l.status}`)
    checkNewDocs(l.docs)
    must(await db.from("property_leads").upsert({
      id: l.id, shop_id: shop, name: l.name, phone: l.phone, category: l.cat, intent: l.intent,
      bhks: l.req.bhks, property_types: l.req.types, min_area: l.req.minArea || 0, area_unit: l.req.areaUnit || "sqft",
      budget_min: l.req.bMin || 0, budget_max: l.req.bMax || 0, locality_ids: l.req.locs, floor_pref: l.req.floorPref || "Any",
      needs_parking: l.req.parking, status_id: status, follow_up: none(l.follow), custom: l.x,
      commission_from: none(l.deal.commissionFrom), commission_buyer: whole(l.deal.buyer), commission_seller: whole(l.deal.seller),
      total_commission: l.deal.commissionFrom ? (whole(l.deal.buyer) ?? 0) + (whole(l.deal.seller) ?? 0) : null, deal_value: whole(l.deal.value),
      registry_date: none(l.deal.registryDate), received_amount: whole(l.deal.received), received_date: none(l.deal.receivedDate), payment_mode: none(l.deal.mode),
      lost_reason: none(l.lostReason), lost_note: none(l.lostNote),
    }).select("id"))

    // Shortlist: add new, remove dropped
    const have = (must(await db.from("lead_shortlist").select("property_id").eq("lead_id", l.id)) as Row[]).map((x) => s(x, "property_id"))
    const drop = have.filter((p) => !l.short.includes(p))
    if (drop.length) must(await db.from("lead_shortlist").delete().eq("lead_id", l.id).in("property_id", drop).select("id"))
    const add = l.short.filter((p) => !have.includes(p)).map((p) => ({ shop_id: shop, lead_id: l.id, property_id: p }))
    if (add.length) must(await db.from("lead_shortlist").insert(add).select("id"))

    await saveLog(db, shop, maps, { property_lead_id: l.id }, l.log)
    await saveStages(db, shop, l)
    await saveDocs(db, shop, "property", l.id, l.docs)
  }
}

// Check every new document BEFORE anything is saved, so a refused file never leaves a half-done status change
function checkNewDocs(docs: LeadDoc[]) {
  for (const d of docs) {
    if (!d.url.startsWith("data:")) continue
    if (!d.title.trim()) throw new Error("Give each document a title and choose its file, or remove the empty row.")
    checkDocument(d.url)
  }
}

// Documents (property and loan leads): new ones are checked and uploaded.
// A removed one is only marked deleted (soft delete); its file stays in storage.
async function saveDocs(db: Db, shop: string, type: "property" | "loan", leadId: string, docs: LeadDoc[]) {
  const have = must(await db.from("lead_documents").select("id").eq("lead_id", leadId).eq("lead_type", type).is("deleted_at", null)) as Row[]
  const gone = have.filter((h) => !docs.some((d) => d.id === s(h, "id"))).map((g) => s(g, "id"))
  if (gone.length) must(await db.from("lead_documents").update({ deleted_at: new Date().toISOString() }).in("id", gone).select("id"))
  const known = new Set(have.map((h) => s(h, "id")))
  for (const d of docs) {
    if (known.has(d.id) || !d.url.startsWith("data:")) continue
    if (!d.title.trim()) throw new Error("Give each document a title and choose its file, or remove the empty row.")
    const up = await uploadDocument(db, d.url, `${shop}/${type}-leads/${leadId}/docs`, d.id)
    must(await db.from("lead_documents").insert({
      id: d.id, shop_id: shop, lead_type: type, lead_id: leadId, title: d.title.trim(), stage: d.stage, file_name: d.name,
      mime_type: up.mime, size: d.size, file_path: up.path,
    }).select("id"))
  }
}

async function saveStages(db: Db, shop: string, l: Lead) {
  const have = must(await db.from("deal_stages").select("id").eq("lead_id", l.id)) as Row[]
  const gone = have.map((x) => s(x, "id")).filter((id) => !l.stages.some((st) => st.id === id))
  if (gone.length) {
    const files = must(await db.from("stage_files").select("storage_path").in("stage_id", gone)) as Row[]
    must(await db.from("stage_files").delete().in("stage_id", gone).select("id"))
    must(await db.from("deal_stages").delete().in("id", gone).select("id"))
    await removeFiles(db, files.map((f) => s(f, "storage_path")))
  }
  for (const [i, st] of l.stages.entries()) {
    must(await db.from("deal_stages").upsert({
      id: st.id, shop_id: shop, lead_id: l.id, title: st.title, description: st.desc, stage_date: st.date, sort_order: i,
    }).select("id"))
    const folder = `${shop}/stages/${st.id}`
    const rows: Row[] = []
    for (const f of st.files) {
      const path = await keepOrUpload(db, f.url, folder, "file")
      if (path) rows.push({ shop_id: shop, stage_id: st.id, file_name: f.name, file_type: f.type, storage_path: path })
    }
    const old = must(await db.from("stage_files").select("storage_path").eq("stage_id", st.id)) as Row[]
    must(await db.from("stage_files").delete().eq("stage_id", st.id).select("id"))
    if (rows.length) must(await db.from("stage_files").insert(rows).select("id"))
    const keep = new Set(rows.map((r) => s(r, "storage_path")))
    await removeFiles(db, old.map((o) => s(o, "storage_path")).filter((p) => !keep.has(p)))
  }
}

// ---------- loan leads ----------
export async function saveLoans(db: Db, shop: string, maps: StatusMaps, list: Loan[]) {
  for (const l of list) {
    const status = maps.idByKey.loan[l.status]
    if (!status) throw new Error(`Unknown loan status: ${l.status}`)
    checkNewDocs(l.docs)
    must(await db.from("loan_leads").upsert({
      id: l.id, shop_id: shop, name: l.name, phone: l.phone, loan_type: l.loanType, amount_lakh: l.amount,
      employment: none(l.employment), monthly_income: l.income, pincode: none(l.pincode), location: none(l.location),
      status_id: status, custom: l.x,
      disbursed_amount: whole(l.deal.disbursed), disbursed_date: none(l.deal.disbursedDate), commission_amount: whole(l.deal.commission),
      received_amount: whole(l.deal.received), received_date: none(l.deal.receivedDate), payment_mode: none(l.deal.mode),
    }).select("id"))
    await saveLog(db, shop, maps, { loan_lead_id: l.id }, l.log)
    await saveDocs(db, shop, "loan", l.id, l.docs)
  }
}

export { loadStatusMaps }

// ---------- deleting ----------
const NEED_SQL = "Delete is not switched on in the database yet. Run supabase/migrations/0005_soft_delete.sql in the Supabase SQL Editor."

// Soft delete: the row stays in the database with a deleted_at time, and every list hides it.
// We check that a row really changed (a missing column or rule would otherwise fail quietly).
async function softDelete(db: Db, table: string, ids: string[]) {
  const found = (must(await db.from(table).select("id").in("id", ids).is("deleted_at", null)) as Row[]).length
  if (!found) return
  const res = await db.from(table).update({ deleted_at: new Date().toISOString() }).in("id", ids).is("deleted_at", null).select("id")
  if (res.error) throw new Error(NEED_SQL)
  if ((res.data as Row[]).length < found) throw new Error(NEED_SQL)
}

// A deleted property leaves every lead's shortlist, so no lead keeps pointing at it
export async function deleteInventory(db: Db, ids: string[]) {
  if (!ids.length) return
  for (const id of ids) await dropWebsitePhotos(db, id)
  must(await db.from("lead_shortlist").delete().in("property_id", ids).select("id"))
  await softDelete(db, "properties", ids)
}

// Deleting a lead writes a "Deleted" line to its history first, so there is a record of it
export async function deleteLeads(db: Db, ids: string[]) {
  if (!ids.length) return
  await softDelete(db, "property_leads", ids)
  must(await db.from("activity_log").insert(ids.map((id) => ({ property_lead_id: id, entry_type: "remark", remark: "Deleted" }))).select("id"))
}

export async function deleteLoans(db: Db, ids: string[]) {
  if (!ids.length) return
  await softDelete(db, "loan_leads", ids)
  must(await db.from("activity_log").insert(ids.map((id) => ({ loan_lead_id: id, entry_type: "remark", remark: "Deleted" }))).select("id"))
}
