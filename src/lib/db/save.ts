import "server-only"
import type { Config, Inventory, Lead, Loan, LogEntry, Module } from "@/lib/types"
import { DB_MODULE, must, s, type Db, type Row } from "./common"
import { keepOrUpload, removeFiles } from "./files"
import { loadStatusMaps, type StatusMaps } from "./load"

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
export async function saveInventory(db: Db, shop: string, maps: StatusMaps, list: Inventory[]) {
  for (const r of list) {
    const status = maps.idByKey.inv[r.status]
    if (!status) throw new Error(`Unknown property status: ${r.status}`)
    must(await db.from("properties").upsert({
      id: r.id, shop_id: shop, category: r.cat, listing: r.listing, property_type: r.type, bhk: r.bhk, bathrooms: r.baths,
      floor_number: r.floor, total_floors: r.tf, house_floor_count: r.hf ?? null, floors: r.floors ?? null,
      area: r.area, area_unit: r.areaUnit || "sqft", furnishing: r.furn, parking: r.parking, locality_id: none(r.locality),
      price: r.price, owner_name: r.owner, owner_phone: r.phone, status_id: status,
      availability: none(r.avail), available_from: none(r.availFrom), custom: r.x,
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
  }
}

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
    must(await db.from("property_leads").upsert({
      id: l.id, shop_id: shop, name: l.name, phone: l.phone, category: l.cat, intent: l.intent,
      bhks: l.req.bhks, property_types: l.req.types, min_area: l.req.minArea || 0, area_unit: l.req.areaUnit || "sqft",
      budget_min: l.req.bMin || 0, budget_max: l.req.bMax || 0, locality_ids: l.req.locs, floor_pref: l.req.floorPref || "Any",
      needs_parking: l.req.parking, status_id: status, follow_up: none(l.follow), custom: l.x,
    }).select("id"))

    // Shortlist: add new, remove dropped
    const have = (must(await db.from("lead_shortlist").select("property_id").eq("lead_id", l.id)) as Row[]).map((x) => s(x, "property_id"))
    const drop = have.filter((p) => !l.short.includes(p))
    if (drop.length) must(await db.from("lead_shortlist").delete().eq("lead_id", l.id).in("property_id", drop).select("id"))
    const add = l.short.filter((p) => !have.includes(p)).map((p) => ({ shop_id: shop, lead_id: l.id, property_id: p }))
    if (add.length) must(await db.from("lead_shortlist").insert(add).select("id"))

    await saveLog(db, shop, maps, { property_lead_id: l.id }, l.log)
    await saveStages(db, shop, l)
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
    must(await db.from("loan_leads").upsert({
      id: l.id, shop_id: shop, name: l.name, phone: l.phone, loan_type: l.loanType, amount_lakh: l.amount,
      employment: none(l.employment), monthly_income: l.income, pincode: none(l.pincode), location: none(l.location),
      status_id: status, custom: l.x,
    }).select("id"))
    await saveLog(db, shop, maps, { loan_lead_id: l.id }, l.log)
  }
}

export { loadStatusMaps }

// ---------- deleting ----------
const NEED_SQL = "Delete is not switched on in the database yet. Run supabase/migrations/0004_delete.sql in the Supabase SQL Editor."

// Delete the main row and make sure it really went (a missing rule would silently delete nothing)
async function deleteMain(db: Db, table: string, ids: string[]) {
  const found = (must(await db.from(table).select("id").in("id", ids)) as Row[]).length
  if (!found) return
  const gone = (must(await db.from(table).delete().in("id", ids).select("id")) as Row[]).length
  if (gone < found) throw new Error(NEED_SQL)
}

export async function deleteInventory(db: Db, ids: string[]) {
  if (!ids.length) return
  const photos = must(await db.from("property_photos").select("storage_path").in("property_id", ids)) as Row[]
  must(await db.from("lead_shortlist").delete().in("property_id", ids).select("id"))
  must(await db.from("property_photos").delete().in("property_id", ids).select("id"))
  await deleteMain(db, "properties", ids)
  await removeFiles(db, photos.map((p) => s(p, "storage_path")))
}

export async function deleteLeads(db: Db, ids: string[]) {
  if (!ids.length) return
  const stages = must(await db.from("deal_stages").select("id").in("lead_id", ids)) as Row[]
  const sids = stages.map((x) => s(x, "id"))
  const files = sids.length ? (must(await db.from("stage_files").select("storage_path").in("stage_id", sids)) as Row[]) : []
  if (sids.length) must(await db.from("stage_files").delete().in("stage_id", sids).select("id"))
  must(await db.from("deal_stages").delete().in("lead_id", ids).select("id"))
  must(await db.from("lead_shortlist").delete().in("lead_id", ids).select("id"))
  must(await db.from("activity_log").delete().in("property_lead_id", ids).select("id"))
  await deleteMain(db, "property_leads", ids)
  await removeFiles(db, files.map((f) => s(f, "storage_path")))
}

export async function deleteLoans(db: Db, ids: string[]) {
  if (!ids.length) return
  must(await db.from("activity_log").delete().in("loan_lead_id", ids).select("id"))
  await deleteMain(db, "loan_leads", ids)
}
