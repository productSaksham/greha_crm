import "server-only"
import sharp from "sharp"
import { BUCKET, must, s, type Db, type Row } from "./common"

// Website copies of photos. Originals stay in the private bucket; documents are never copied.
export const PUBLIC_BUCKET = "greha-public"
const WIDTH = 1600

async function removePublic(db: Db, paths: string[]) {
  if (paths.length) await db.storage.from(PUBLIC_BUCKET).remove(paths)
}

// Removes every website copy of a property (switched off or deleted)
export async function dropWebsitePhotos(db: Db, propertyId: string) {
  const old = must(await db.from("website_photos").select("file_path").eq("property_id", propertyId)) as Row[]
  must(await db.from("website_photos").delete().eq("property_id", propertyId).select("id"))
  await removePublic(db, old.map((o) => s(o, "file_path")))
}

// Makes the website copies match the property's photos: new ones copied, removed ones deleted,
// order and cover updated. Keeps a copy for a photo that did not change.
export async function syncWebsitePhotos(db: Db, shop: string, propertyId: string) {
  const want = must(await db.from("property_photos").select("storage_path,slot_key,is_cover,sort_order").eq("property_id", propertyId).order("sort_order")) as Row[]
  const have = must(await db.from("website_photos").select("id,source_path,file_path").eq("property_id", propertyId)) as Row[]
  const haveBy = new Map(have.map((h) => [s(h, "source_path"), h]))
  const wantPaths = new Set(want.map((w) => s(w, "storage_path")))

  for (const w of want) {
    const src = s(w, "storage_path")
    const fields = { slot_key: s(w, "slot_key"), is_cover: w.is_cover === true, sort_order: Number(w.sort_order ?? 0) }
    const old = haveBy.get(src)
    if (old) {
      must(await db.from("website_photos").update(fields).eq("id", s(old, "id")).select("id"))
      continue
    }
    const dl = await db.storage.from(BUCKET).download(src)
    if (dl.error || !dl.data) throw new Error("Could not copy a photo to the website. Try again.")
    const jpeg = await sharp(Buffer.from(await dl.data.arrayBuffer())).rotate().resize({ width: WIDTH, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer()
    const path = `${shop}/${propertyId}/${crypto.randomUUID()}.jpg`
    const up = await db.storage.from(PUBLIC_BUCKET).upload(path, jpeg, { contentType: "image/jpeg" })
    if (up.error) throw new Error(up.error.message)
    const url = db.storage.from(PUBLIC_BUCKET).getPublicUrl(path).data.publicUrl
    must(await db.from("website_photos").insert({ shop_id: shop, property_id: propertyId, source_path: src, file_path: path, url, ...fields }).select("id"))
  }

  const gone = have.filter((h) => !wantPaths.has(s(h, "source_path")))
  if (gone.length) {
    must(await db.from("website_photos").delete().in("id", gone.map((g) => s(g, "id"))).select("id"))
    await removePublic(db, gone.map((g) => s(g, "file_path")))
  }
}

