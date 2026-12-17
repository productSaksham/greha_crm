import "server-only"
import type { AppData, Category, DocStage, LeadDeal, LeadDoc, Config, Field, FloorLayout, Inventory, Intent, Lead, Listing, LogEntry, Loan, Module, Option, Stage, StageFile, Val } from "@/lib/types"
import type { StatusHue } from "@/lib/status-hues"
import { defaultConfig } from "@/lib/defaults"
import { createClient } from "@/lib/supabase/server"
import { BUCKET, DB_MODULE, SIGNED_SECONDS, day, must, n, ns, s, type Db, type Row } from "./common"

// Only sq ft and gaj exist. Older records saved in sq yd (the same size as a gaj) become gaj.
const unit = (r: Row) => (["sqyd", "gaj"].includes(s(r, "area_unit")) ? "gaj" : "sqft")

const REMOVED_INV_FIELDS = ["utilExcl", "avail", "availFrom"]

export class NotLinkedError extends Error {}

export async function getShopId(db: Db): Promise<string> {
  const { data, error } = await db.rpc("my_shop_id")
  if (error) throw new Error(error.message)
  if (!data) throw new NotLinkedError("Your login is not linked to the Greha shop yet.")
  return data as string
}

// ---------- settings: localities, statuses, form fields ----------
export interface StatusMaps {
  idByKey: Record<Module, Record<string, string>>
  keyById: Record<string, string>
}

// "shop" is only given by the public page, which has no login: it must never mix shops
export async function loadStatusMaps(db: Db, shop?: string): Promise<StatusMaps> {
  const q = db.from("statuses").select("id,module,key")
  const rows = must(await (shop ? q.eq("shop_id", shop) : q)) as Row[]
  const maps: StatusMaps = { idByKey: { inv: {}, lead: {}, loan: {} }, keyById: {} }
  for (const r of rows) {
    const mod = (Object.keys(DB_MODULE) as Module[]).find((m) => DB_MODULE[m] === r.module)
    if (!mod) continue
    maps.idByKey[mod][s(r, "key")] = s(r, "id")
    maps.keyById[s(r, "id")] = s(r, "key")
  }
  return maps
}

export async function loadConfig(db: Db, shop?: string): Promise<Config> {
  const cfg = defaultConfig()
  const [loc, st, fs] = await Promise.all([
    shop ? db.from("localities").select("*").eq("shop_id", shop).order("sort_order") : db.from("localities").select("*").order("sort_order"),
    shop ? db.from("statuses").select("*").eq("shop_id", shop).order("sort_order") : db.from("statuses").select("*").order("sort_order"),
    shop ? db.from("form_settings").select("*").eq("shop_id", shop) : db.from("form_settings").select("*"),
  ])
  cfg.loc = (must(loc) as Row[]).map((r): Option => ({ id: s(r, "id"), label: s(r, "name"), archived: r.is_active === false }))
  for (const mod of Object.keys(DB_MODULE) as Module[]) {
    const list = (must(st) as Row[]).filter((r) => r.module === DB_MODULE[mod])
    if (list.length) {
      cfg[mod].statuses = list.map((r): Option => ({
        id: s(r, "key"), label: s(r, "label"), hue: s(r, "colour") as StatusHue,
        lock: r.is_locked === true, closed: r.is_closed === true, archived: r.is_active === false,
      }))
    }
  }
  for (const r of must(fs) as Row[]) {
    const mod = (Object.keys(DB_MODULE) as Module[]).find((m) => DB_MODULE[m] === r.module)
    if (!mod) continue
    if (Array.isArray(r.fields) && r.fields.length) cfg[mod].fields = r.fields as Field[]
    if (mod === "inv" && r.photo_spots) cfg.inv.spots = r.photo_spots as Config["inv"]["spots"]
  }
  // Fields that were removed from the property form. Settings saved earlier may still list them.
  cfg.inv.fields = cfg.inv.fields.filter((f) => !REMOVED_INV_FIELDS.includes(f.id))
  // Settings saved earlier may not know about newer built-in options, so add them
  for (const mod of ["inv", "lead"] as const) {
    const f = cfg[mod].fields.find((x) => x.id === "areaUnit")
    if (f) f.opts = [{ id: "sqft", label: "Sq ft" }, { id: "gaj", label: "Gaj" }]
  }
  return cfg
}

// ---------- private files: one signed link per stored file ----------
async function signPaths(db: Db, paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  if (!paths.length) return out
  const { data, error } = await db.storage.from(BUCKET).createSignedUrls(paths, SIGNED_SECONDS)
  if (error) throw new Error(error.message)
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl
  return out
}

// ---------- inventory ----------
export async function loadInventory(db: Db, maps: StatusMaps, ids?: string[]): Promise<Inventory[]> {
  if (ids && !ids.length) return []
  let q = db.from("properties").select("*").is("deleted_at", null).order("created_at", { ascending: false })
  if (ids) q = q.in("id", ids)
  const props = must(await q) as Row[]
  if (!props.length) return []
  const photoRows = must(await db.from("property_photos").select("*").in("property_id", props.map((p) => s(p, "id"))).order("sort_order")) as Row[]
  const urls = await signPaths(db, photoRows.map((p) => s(p, "storage_path")))

  return props.map((r): Inventory => {
    const photos: Record<string, string> = {}
    const extraAt: [number, string][] = []
    let cover = ""
    for (const p of photoRows.filter((x) => x.property_id === r.id)) {
      const url = urls[s(p, "storage_path")]
      if (!url) continue
      const slot = s(p, "slot_key")
      const x = /^x(\d+)$/.exec(slot)
      if (x) extraAt.push([Number(x[1]), url])
      else photos[slot] = url
      if (p.is_cover === true) cover = slot
    }
    const extra = extraAt.sort((a, b) => a[0] - b[0]).map((e) => e[1])
    return {
      id: s(r, "id"), cat: s(r, "category") as Category, listing: s(r, "listing") as Listing, type: s(r, "property_type"),
      bhk: n(r, "bhk"), baths: n(r, "bathrooms"), floor: n(r, "floor_number"), tf: n(r, "total_floors"),
      hf: n(r, "house_floor_count"), floors: (r.floors as FloorLayout[] | null) ?? null,
      area: n(r, "area"), areaUnit: unit(r), furn: ns(r, "furnishing"), parking: n(r, "parking"),
      locality: s(r, "locality_id"), price: n(r, "price"), owner: s(r, "owner_name"), phone: s(r, "owner_phone"),
      status: maps.keyById[s(r, "status_id")] ?? "Available", added: day(r, "created_at"), slug: ns(r, "public_slug") ?? undefined,
      avail: ns(r, "availability") ?? undefined, availFrom: ns(r, "available_from") ?? undefined,
      photos, extra, cover, x: (r.custom as Record<string, Val>) ?? {},
    }
  })
}

// ---------- activity history ----------
function toLog(rows: Row[], maps: StatusMaps): LogEntry[] {
  return rows
    .sort((a, b) => s(b, "created_at").localeCompare(s(a, "created_at")))
    .map((r): LogEntry => ({
      id: s(r, "id"), date: day(r, "created_at"), at: s(r, "created_at"), type: s(r, "entry_type") as LogEntry["type"],
      from: maps.keyById[s(r, "from_status_id")], to: maps.keyById[s(r, "to_status_id")],
      remark: s(r, "remark"), amount: Number(r.commission_amount ?? 0),
    }))
}

// Documents of a lead (property or loan)
function toDocs(rows: Row[], urls: Record<string, string>): LeadDoc[] {
  return rows.map((d): LeadDoc => ({
    id: s(d, "id"), title: s(d, "title"), stage: s(d, "stage") as DocStage, date: day(d, "uploaded_at"), name: s(d, "file_name"),
    type: s(d, "mime_type") === "application/pdf" ? "pdf" : "image", size: Number(d.size ?? 0), url: urls[s(d, "file_path")] ?? "",
  }))
}

// ---------- property leads ----------
export async function loadLeads(db: Db, maps: StatusMaps, ids?: string[]): Promise<Lead[]> {
  if (ids && !ids.length) return []
  let q = db.from("property_leads").select("*").is("deleted_at", null).order("created_at", { ascending: false })
  if (ids) q = q.in("id", ids)
  const leads = must(await q) as Row[]
  if (!leads.length) return []
  const lids = leads.map((l) => s(l, "id"))
  const [sl, log, st, dc] = await Promise.all([
    db.from("lead_shortlist").select("*").in("lead_id", lids).order("created_at"),
    db.from("activity_log").select("*").in("property_lead_id", lids),
    db.from("deal_stages").select("*").in("lead_id", lids).order("sort_order"),
    db.from("lead_documents").select("*").in("lead_id", lids).eq("lead_type", "property").is("deleted_at", null).order("uploaded_at"),
  ])
  const docs = must(dc) as Row[]
  const stages = must(st) as Row[]
  const files = stages.length ? (must(await db.from("stage_files").select("*").in("stage_id", stages.map((x) => s(x, "id")))) as Row[]) : []
  const urls = await signPaths(db, [...files.map((f) => s(f, "storage_path")), ...docs.map((f) => s(f, "file_path"))])

  return leads.map((r): Lead => ({
    id: s(r, "id"), name: s(r, "name"), phone: s(r, "phone"), cat: s(r, "category") as Category, intent: s(r, "intent") as Intent,
    req: {
      bhks: ((r.bhks as number[]) ?? []).map(Number), types: (r.property_types as string[]) ?? [],
      minArea: Number(r.min_area ?? 0), areaUnit: unit(r), bMin: Number(r.budget_min ?? 0), bMax: Number(r.budget_max ?? 0),
      locs: (r.locality_ids as string[]) ?? [], floorPref: s(r, "floor_pref"), parking: r.needs_parking === true,
    },
    status: maps.keyById[s(r, "status_id")] ?? "New", added: day(r, "created_at"), follow: ns(r, "follow_up") ?? "", notes: "",
    short: ((sl.data ?? []) as Row[]).filter((x) => x.lead_id === r.id).map((x) => s(x, "property_id")),
    source: s(r, "source") === "Website" ? "Website" : "Dashboard",
    x: (r.custom as Record<string, Val>) ?? {},
    deal: {
      commissionFrom: (ns(r, "commission_from") ?? "") as LeadDeal["commissionFrom"], buyer: n(r, "commission_buyer"), seller: n(r, "commission_seller"),
      value: n(r, "deal_value"), registryDate: ns(r, "registry_date") ?? "", received: n(r, "received_amount"),
      receivedDate: ns(r, "received_date") ?? "", mode: ns(r, "payment_mode") ?? "",
    },
    lostReason: ns(r, "lost_reason") ?? "", lostNote: ns(r, "lost_note") ?? "",
    docs: toDocs(docs.filter((d) => d.lead_id === r.id), urls),
    log: toLog(((log.data ?? []) as Row[]).filter((x) => x.property_lead_id === r.id), maps),
    stages: stages.filter((x) => x.lead_id === r.id).map((x): Stage => ({
      id: s(x, "id"), date: s(x, "stage_date"), title: s(x, "title"), desc: s(x, "description"),
      files: files.filter((f) => f.stage_id === x.id).map((f): StageFile => ({ name: s(f, "file_name"), type: s(f, "file_type") as StageFile["type"], url: urls[s(f, "storage_path")] ?? "" })),
    })),
  }))
}

// ---------- loan leads ----------
export async function loadLoans(db: Db, maps: StatusMaps, ids?: string[]): Promise<Loan[]> {
  if (ids && !ids.length) return []
  let q = db.from("loan_leads").select("*").is("deleted_at", null).order("created_at", { ascending: false })
  if (ids) q = q.in("id", ids)
  const loans = must(await q) as Row[]
  if (!loans.length) return []
  const lids = loans.map((l) => s(l, "id"))
  const log = must(await db.from("activity_log").select("*").in("loan_lead_id", lids)) as Row[]
  const docs = must(await db.from("lead_documents").select("*").in("lead_id", lids).eq("lead_type", "loan").is("deleted_at", null).order("uploaded_at")) as Row[]
  const urls = await signPaths(db, docs.map((d) => s(d, "file_path")))
  return loans.map((r): Loan => ({
    id: s(r, "id"), name: s(r, "name"), phone: s(r, "phone"), loanType: s(r, "loan_type"), amount: n(r, "amount_lakh"),
    employment: s(r, "employment"), income: n(r, "monthly_income"), pincode: s(r, "pincode"), location: s(r, "location"),
    status: maps.keyById[s(r, "status_id")] ?? "New", notes: "", added: day(r, "created_at"),
    x: (r.custom as Record<string, Val>) ?? {}, stages: [],
    deal: {
      disbursed: n(r, "disbursed_amount"), disbursedDate: ns(r, "disbursed_date") ?? "", commission: n(r, "commission_amount"),
      received: n(r, "received_amount"), receivedDate: ns(r, "received_date") ?? "", mode: ns(r, "payment_mode") ?? "",
    },
    docs: toDocs(docs.filter((d) => d.lead_id === r.id), urls),
    log: toLog(log.filter((x) => x.loan_lead_id === r.id), maps),
  }))
}

// ---------- everything the dashboard needs ----------
export async function loadData(): Promise<AppData> {
  const db = await createClient()
  await getShopId(db)
  const maps = await loadStatusMaps(db)
  const [cfg, inv, leads, loans] = await Promise.all([loadConfig(db), loadInventory(db, maps), loadLeads(db, maps), loadLoans(db, maps)])
  return { cfg, inv, leads, loans }
}
