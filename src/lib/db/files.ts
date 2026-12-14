import "server-only"
import { BUCKET, pathFromUrl, type Db } from "./common"

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }

// A photo or file is either brand new (a data: link) or already stored (a signed link)
export async function keepOrUpload(db: Db, url: string, folder: string, name: string): Promise<string | null> {
  if (!url.startsWith("data:")) return pathFromUrl(url)
  const m = /^data:([^;]+);base64,([\s\S]*)$/.exec(url)
  if (!m) return null
  const type = m[1]
  const path = `${folder}/${name}-${crypto.randomUUID().slice(0, 8)}.${EXT[type] ?? "bin"}`
  const { error } = await db.storage.from(BUCKET).upload(path, Buffer.from(m[2], "base64"), { contentType: type })
  if (error) throw new Error(error.message)
  return path
}

// Remove stored files nobody points to any more
export async function removeFiles(db: Db, paths: string[]) {
  if (paths.length) await db.storage.from(BUCKET).remove(paths)
}
