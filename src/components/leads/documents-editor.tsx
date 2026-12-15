"use client"

import { Plus, X } from "lucide-react"
import type { DocStage, LeadDoc } from "@/lib/types"
import { todayIso } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const MAX = 10 * 1024 * 1024
const OK = ["application/pdf", "image/jpeg", "image/png"]

// One row in the "Add document" list. The file is kept as a data: link until it is saved.
export interface DocRow { key: string; title: string; name: string; type: "image" | "pdf"; size: number; url: string }

export const blankRow = (key: string): DocRow => ({ key, title: "", name: "", type: "pdf", size: 0, url: "" })

const readFile = (f: File) => new Promise<string>((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result))
  r.onerror = () => no(new Error("Could not read the file."))
  r.readAsDataURL(f)
})

// Checks every row. Returns an error message, or "" when all is fine.
export function checkRows(rows: DocRow[]): string {
  for (const r of rows) {
    if (!r.title.trim() || !r.url) return "Give each document a title and choose its file, or remove the empty row."
  }
  return ""
}

// Turns the rows into saved-document records
export function rowsToDocs(rows: DocRow[], stage: DocStage): LeadDoc[] {
  return rows.map((r) => ({ id: r.key, title: r.title.trim(), stage, date: todayIso(), name: r.name, type: r.type, size: r.size, url: r.url }))
}

export function DocumentsEditor({ rows, onChange, uid, error, onError }: {
  rows: DocRow[]
  onChange: (r: DocRow[]) => void
  uid: () => string
  error?: string
  onError: (m: string) => void
}) {
  const set = (key: string, p: Partial<DocRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...p } : r)))

  const pick = async (key: string, f: File | undefined) => {
    if (!f) return
    if (!OK.includes(f.type)) { onError("Only PDF, JPG, JPEG or PNG files can be added."); return }
    if (f.size > MAX) { onError("That file is over 10 MB."); return }
    onError("")
    set(key, { name: f.name, size: f.size, type: f.type === "application/pdf" ? "pdf" : "image", url: await readFile(f) })
  }

  return (
    <div className="grid gap-2.5">
      <div className="flex items-center justify-between">
        <span className="type-small text-text-tertiary">Documents <span className="type-tiny text-text-placeholder">optional</span></span>
        <Button size="sm" variant="secondary" type="button" onClick={() => onChange([...rows, blankRow(uid())])}><Plus /> Add document</Button>
      </div>
      {rows.map((r) => (
        <div key={r.key} className="grid gap-2 rounded-control border border-field p-3">
          <div className="flex items-center gap-2">
            <Input aria-label="Document title" value={r.title} onChange={(e) => set(r.key, { title: e.target.value })} placeholder="Title, for example Agreement" />
            <Button size="sm" variant="ghost" type="button" aria-label="Remove document" onClick={() => onChange(rows.filter((x) => x.key !== r.key))}><X /> Remove</Button>
          </div>
          <input
            aria-label="Document file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => { void pick(r.key, e.target.files?.[0]); e.target.value = "" }}
            className="type-small text-text-secondary"
          />
          {r.name && <span className="type-tiny text-text-tertiary">Chosen: {r.name}</span>}
        </div>
      ))}
      <p className="type-tiny text-text-tertiary">PDF, JPG, JPEG or PNG, up to 10 MB each.</p>
      {error && <div role="alert" className="rounded-control border border-danger bg-danger-soft px-3 py-2.5 type-small text-danger">{error}</div>}
    </div>
  )
}
