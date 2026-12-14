"use client"

import { useState } from "react"
import { Paperclip, Plus } from "lucide-react"
import { toast } from "sonner"
import type { Lead, Stage, StageFile } from "@/lib/types"
import { useStore } from "@/lib/store"
import { dateTxt, todayIso } from "@/lib/format"
import { shrinkImage } from "@/lib/inventory"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/common/card"
import { Modal } from "@/components/common/modal"

interface Draft { id: string | null; title: string; desc: string; files: StageFile[] }

// Steps of a confirmed deal, each with notes and photo or PDF attachments
export function DealStages({ lead }: { lead: Lead }) {
  const { update, uid } = useStore()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [err, setErr] = useState("")
  const [confirmDel, setConfirmDel] = useState(false)
  const [lightbox, setLightbox] = useState<StageFile | null>(null)

  const openNew = () => { setDraft({ id: null, title: "", desc: "", files: [] }); setErr(""); setConfirmDel(false) }
  const openEdit = (s: Stage) => { setDraft({ id: s.id, title: s.title, desc: s.desc, files: [...s.files] }); setErr(""); setConfirmDel(false) }
  const close = () => setDraft(null)

  const attach = async (list: File[]) => {
    if (!draft) return
    const files = [...draft.files]
    let e = ""
    for (const f of list) {
      if (files.length >= 6) { e = "You can attach up to 6 files."; break }
      if (f.type.startsWith("image/")) {
        const url = await shrinkImage(f)
        if (url) files.push({ name: f.name, type: "image", url })
      } else if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
        if (f.size > 5e6) { e = "That PDF is over 5 MB. Please use a smaller file."; continue }
        const url = await new Promise<string | null>((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.onerror = () => r(null); fr.readAsDataURL(f) })
        if (url) files.push({ name: f.name, type: "pdf", url })
      } else e = "Only photos and PDF files can be attached."
    }
    setDraft({ ...draft, files })
    setErr(e)
  }

  const save = () => {
    if (!draft) return
    if (!draft.title.trim()) { setErr("Add a title for the stage."); return }
    update((s) => {
      const L = s.leads.find((l) => l.id === lead.id)
      if (!L) return
      if (draft.id) {
        const x = L.stages.find((y) => y.id === draft.id)
        if (x) Object.assign(x, { title: draft.title.trim(), desc: draft.desc.trim(), files: draft.files })
      } else L.stages.push({ id: uid(), date: todayIso(), title: draft.title.trim(), desc: draft.desc.trim(), files: draft.files })
    })
    close()
    toast.success("Stage saved")
  }
  const remove = () => {
    if (!draft?.id) return
    update((s) => { const L = s.leads.find((l) => l.id === lead.id); if (L) L.stages = L.stages.filter((y) => y.id !== draft.id) })
    close()
    toast.success("Stage deleted")
  }

  return (
    <>
      <Card
        title="Deal stages"
        action={<Button size="sm" onClick={openNew}><Plus /> Add stage</Button>}
      >
        <p className="-mt-2 mb-3 type-small text-text-tertiary">Add each step of the deal with its notes and papers.</p>
        {lead.stages.length === 0 && <p className="py-5 text-center type-small text-text-tertiary">No stages yet. Add the first one, for example when the token money comes in.</p>}
        {lead.stages.map((s, k) => (
          <div key={s.id} className="flex gap-3.5 border-t border-divider py-4 first:border-t-0 first:pt-1">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-field type-tiny text-text-secondary">{k + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2.5">
                <div>
                  <div className="type-small font-medium text-text-primary">{s.title}</div>
                  <div className="type-tiny text-text-tertiary">{dateTxt(s.date)}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>Edit</Button>
              </div>
              {s.desc && <p className="mt-1 whitespace-pre-wrap type-small text-text-secondary">{s.desc}</p>}
              {s.files.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {s.files.map((f, i) => f.type === "image"
                    ? (
                      <button key={i} onClick={() => setLightbox(f)} aria-label={"Open " + f.name} className="size-16 overflow-hidden rounded-control border border-divider">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.url} alt={f.name} className="size-full object-cover" />
                      </button>
                    )
                    : (
                      <a key={i} href={f.url} download={f.name} target="_blank" rel="noopener" className="inline-flex max-w-64 items-center gap-1.5 truncate rounded-full border border-field px-3 py-1 type-tiny text-text-secondary hover:border-text-primary">
                        <Paperclip className="size-3.5" />{f.name}
                      </a>
                    ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </Card>

      <Modal open={!!draft} onClose={close} title={draft?.id ? "Edit stage" : "Add stage"}>
        {draft && (
          <>
            <div className="grid gap-3.5">
              <div>
                <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sg_t">Title</label>
                <Input id="sg_t" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="For example, Token money received" />
              </div>
              <div>
                <label className="mb-1.5 block type-small text-text-tertiary" htmlFor="sg_d">Description <span className="ml-1 type-tiny text-text-placeholder">optional</span></label>
                <Textarea id="sg_d" value={draft.desc} onChange={(e) => setDraft({ ...draft, desc: e.target.value })} placeholder="Amount, who paid, what was agreed" />
              </div>
              <div>
                <span className="mb-1.5 block type-small text-text-tertiary">Attachments <span className="ml-1 type-tiny text-text-placeholder">optional</span></span>
                {draft.files.map((f, i) => (
                  <div key={i} className="mb-2 flex items-center gap-2">
                    <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate rounded-full border border-field px-3 py-1 type-tiny text-text-secondary"><Paperclip className="size-3.5 shrink-0" />{f.name}</span>
                    <Button size="icon-sm" variant="secondary" aria-label={"Remove " + f.name} onClick={() => setDraft({ ...draft, files: draft.files.filter((_, j) => j !== i) })}>×</Button>
                  </div>
                ))}
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control bg-surface-soft px-3 type-small font-medium text-text-secondary hover:bg-surface-hover">
                  <input type="file" hidden multiple accept="image/*,application/pdf" onChange={(e) => { attach(Array.from(e.target.files ?? [])); e.target.value = "" }} />
                  <Paperclip className="size-4" /> Attach photos or PDFs
                </label>
                <p className="mt-2 type-tiny text-text-tertiary">Up to 6 files. Photos and PDFs only.</p>
              </div>
              {err && <div className="rounded-control border border-field bg-surface-soft px-3 py-2.5 type-small text-text-primary">{err}</div>}
            </div>
            {confirmDel && (
              <div className="rounded-table border border-field bg-surface-soft p-3.5 type-small">
                <b>Delete this stage?</b>
                <p className="mt-1.5 mb-3">The stage and its attachments will be removed.</p>
                <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setConfirmDel(false)}>Keep it</Button><Button size="sm" onClick={remove}>Delete stage</Button></div>
              </div>
            )}
            <div className="flex items-center justify-between gap-2.5">
              {draft.id ? <Button variant="ghost" onClick={() => setConfirmDel(true)}>Delete stage</Button> : <span />}
              <div className="flex gap-2"><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={save}>Save stage</Button></div>
            </div>
          </>
        )}
      </Modal>

      <Modal open={!!lightbox} onClose={() => setLightbox(null)} title={lightbox?.name ?? ""} wide>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {lightbox && <img src={lightbox.url} alt={lightbox.name} className="max-h-[70vh] w-full rounded-control object-contain" />}
      </Modal>
    </>
  )
}
