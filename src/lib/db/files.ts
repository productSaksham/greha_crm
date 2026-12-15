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

// ---- lead documents: only PDF, JPG, JPEG and PNG, up to 10 MB ----
export const DOC_MAX = 10 * 1024 * 1024
const DOC_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }

// Checks a new file on the server (the browser check can be bypassed). Returns its type and bytes.
export function checkDocument(url: string): { mime: string; bytes: Buffer } {
  const m = /^data:([^;]+);base64,([\s\S]*)$/.exec(url)
  if (!m || !DOC_TYPES[m[1]]) throw new Error("Only PDF, JPG, JPEG or PNG files can be added.")
  const bytes = Buffer.from(m[2], "base64")
  if (bytes.length > DOC_MAX) throw new Error("That file is over 10 MB.")
  return { mime: m[1], bytes }
}

// Stores a checked file
export async function uploadDocument(db: Db, url: string, folder: string, name: string): Promise<{ path: string; mime: string }> {
  const { mime, bytes } = checkDocument(url)
  const path = `${folder}/${name}-${crypto.randomUUID().slice(0, 8)}.${DOC_TYPES[mime]}`
  const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: mime })
  if (error) throw new Error(error.message)
  return { path, mime }
}
