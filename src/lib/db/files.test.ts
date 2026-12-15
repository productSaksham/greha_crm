/* eslint-disable @typescript-eslint/no-require-imports */
import { test } from "node:test"
import * as assert from "node:assert/strict"

// "server-only" refuses to load outside the server, so let it pass in this test
const M = require("module")
const load = M._load
M._load = (req: string, ...rest: unknown[]) => (req === "server-only" ? {} : load(req, ...rest))
const { uploadDocument, DOC_MAX } = require("./files")
M._load = load

const stored: string[] = []
const db = { storage: { from: () => ({ upload: async (path: string) => { stored.push(path); return { error: null } } }) } }
const url = (mime: string, bytes: number) => `data:${mime};base64,${Buffer.alloc(bytes, 1).toString("base64")}`

test("server accepts PDF, JPG and PNG", async () => {
  for (const [mime, ext] of [["application/pdf", "pdf"], ["image/jpeg", "jpg"], ["image/png", "png"]]) {
    const r = await uploadDocument(db, url(mime, 100), "shop/docs", "d1")
    assert.equal(r.mime, mime)
    assert.match(r.path, new RegExp(`\\.${ext}$`))
  }
})

test("server refuses other file types, however they are named", async () => {
  for (const mime of ["text/plain", "image/gif", "image/webp", "application/zip", "text/html", "application/x-msdownload"])
    await assert.rejects(uploadDocument(db, url(mime, 10), "f", "d"), /Only PDF, JPG, JPEG or PNG files can be added\./)
  await assert.rejects(uploadDocument(db, "not-a-data-link", "f", "d"), /Only PDF/)
  await assert.rejects(uploadDocument(db, "https://evil.example/x.pdf", "f", "d"), /Only PDF/)
})

test("server refuses files over 10 MB, accepts exactly 10 MB", async () => {
  assert.equal(DOC_MAX, 10 * 1024 * 1024)
  await assert.rejects(uploadDocument(db, url("application/pdf", DOC_MAX + 1), "f", "d"), /That file is over 10 MB\./)
  await uploadDocument(db, url("application/pdf", DOC_MAX), "f", "d")
})

test("a refused file is never stored", async () => {
  const before = stored.length
  await assert.rejects(uploadDocument(db, url("text/plain", 10), "f", "d"))
  assert.equal(stored.length, before)
})
