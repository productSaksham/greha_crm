"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, Plus } from "lucide-react"
import { toast } from "sonner"
import type { Field, FieldType, Module, Option } from "@/lib/types"
import { useStore } from "@/lib/store"
import { hasOpts } from "@/lib/fields"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"

export const TYPE_NAMES: Record<FieldType, string> = {
  pin: "Pincode", floors: "Layout for each floor", date: "Date", longtext: "Long text", text: "Short text", number: "Number",
  phone: "Phone", select: "Dropdown", chips: "Choice chips (pick one)", multi: "Choice chips (pick many)", yesno: "Yes or no",
}
const CUSTOM_TYPES: FieldType[] = ["text", "longtext", "number", "date", "select", "chips", "multi", "yesno"]

type Draft = Field & { hiddenOff: boolean }

const Label = ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block type-small text-text-tertiary">{children}</label>
)
const Row = ({ title, help, children }: { title: string; help?: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3 border-b border-divider py-3 type-small last:border-0">
    <span className="text-text-secondary">{title}{help && <small className="block type-tiny text-text-tertiary">{help}</small>}</span>
    {children}
  </div>
)

// Side panel to edit one input of a form
export function FieldDrawer({ mod, fieldId, onClose }: { mod: Module; fieldId: string | null; onClose: () => void }) {
  const { data, update, uid } = useStore()
  const existing = fieldId ? data.cfg[mod].fields.find((f) => f.id === fieldId) : undefined
  const isNew = !existing
  const [f, setF] = useState<Draft>(() =>
    existing
      ? { ...structuredClone(existing), hiddenOff: !existing.hidden }
      : { id: "", label: "", type: "text", core: false, req: false, table: false, filter: false, pub: true, section: "More details", opts: [], addOpts: true, hiddenOff: true }
  )
  const [confirmDel, setConfirmDel] = useState(false)
  const [newOpt, setNewOpt] = useState("")
  const [newFor, setNewFor] = useState<"Residential" | "Commercial">("Residential")

  const core = !!f.core, lock = !!f.lock
  const choice = (hasOpts(f) && f.type !== "yesno") || f.type === "floors"
  const showTbl = (mod === "inv" && f.id !== "status" && f.id !== "type") || mod === "loan" || !core
  const secs = [...new Set(data.cfg[mod].fields.map((x) => x.section || "Details"))]
  const patch = (p: Partial<Draft>) => setF((o) => ({ ...o, ...p }))
  const opts = f.opts ?? []
  const setOpts = (o: Option[]) => patch({ opts: o })
  const records = mod === "inv" ? data.inv : mod === "lead" ? data.leads : data.loans
  const count = fieldId ? records.filter((r) => (r.x as Record<string, unknown>)[fieldId] != null).length : 0

  const save = () => {
    if (!f.label.trim()) { toast.error("Add a label first"); return }
    if (["select", "chips", "multi"].includes(f.type) && !f.src && !opts.some((o) => !o.archived)) { toast.error("Add at least one option"); return }
    const { hiddenOff, ...rest } = f
    const out: Field = { ...rest, hidden: !hiddenOff, label: f.label.trim(), section: f.section?.trim() || "More details" }
    if (out.label2 !== undefined) out.label2 = out.label2.trim()
    if (core && existing && out.label !== existing.label) delete out.th
    update((d) => {
      const arr = d.cfg[mod].fields
      if (isNew) arr.push({ ...out, id: uid("cf"), core: false })
      else { const k = arr.findIndex((x) => x.id === fieldId); if (k >= 0) arr[k] = out }
    })
    toast.success(isNew ? "Field added" : "Field saved")
    onClose()
  }
  const hide = () => {
    update((d) => { const x = d.cfg[mod].fields.find((y) => y.id === fieldId); if (x) x.hidden = true })
    toast.success("Field hidden from the forms")
    onClose()
  }
  const remove = () => {
    update((d) => {
      const arr = d.cfg[mod].fields
      arr.splice(arr.findIndex((x) => x.id === fieldId), 1)
      const recs = mod === "inv" ? d.inv : mod === "lead" ? d.leads : d.loans
      recs.forEach((r) => { if (fieldId) delete r.x[fieldId] })
    })
    toast.success("Field deleted")
    onClose()
  }
  const addOpt = () => {
    const v = newOpt.trim()
    if (!v) return
    const o: Option = { id: uid("o"), label: v }
    if (f.catOpts) o.for = newFor
    setOpts([...opts, o])
    setNewOpt("")
  }

  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose() }}>
      <SheetContent side="right" className="w-full gap-0 p-0 data-[side=right]:sm:max-w-[460px]" showCloseButton={false}>
        <div className="flex items-center justify-between border-b border-divider px-5 py-4">
          <SheetTitle className="type-section text-text-primary">{isNew ? "Add field" : "Edit field"}</SheetTitle>
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        </div>
        <div className="grid flex-1 content-start gap-5 overflow-y-auto px-5 py-5">
          <div>
            <Label htmlFor="d_label">Label</Label>
            <Input id="d_label" value={f.label} onChange={(e) => patch({ label: e.target.value })} placeholder="For example, Vastu facing" />
            {f.label2 !== undefined && (
              <div className="mt-3">
                <Label htmlFor="d_label2">Label when renting</Label>
                <Input id="d_label2" value={f.label2} onChange={(e) => patch({ label2: e.target.value })} />
              </div>
            )}
          </div>
          <div>
            <Label htmlFor="d_hint">Helper text <span className="type-tiny text-text-placeholder">optional</span></Label>
            <Input id="d_hint" value={f.hint ?? ""} onChange={(e) => patch({ hint: e.target.value })} placeholder="Shown under the input" />
          </div>
          <div>
            <Label htmlFor="d_type">Type</Label>
            {core ? (
              <>
                <Input value={TYPE_NAMES[f.type]} disabled readOnly />
                <p className="mt-1.5 type-tiny text-text-tertiary">The type of a core input is fixed because matching depends on it.</p>
              </>
            ) : (
              <NativeSelect id="d_type" value={f.type} onChange={(e) => patch({ type: e.target.value as FieldType })}>
                {CUSTOM_TYPES.map((t) => <option key={t} value={t}>{TYPE_NAMES[t]}</option>)}
              </NativeSelect>
            )}
          </div>
          {choice && (
            <div>
              <span className="mb-1.5 block type-small text-text-tertiary">Options</span>
              {f.src ? (
                <p className="type-tiny text-text-tertiary">This dropdown reads its options from the {f.src === "loc" ? "Localities" : "Statuses"} tab. Change them there.</p>
              ) : (
                <>
                  {opts.length === 0 && <p className="mb-2 type-tiny text-text-tertiary">No options yet.</p>}
                  {opts.map((o, n) => (
                    <div key={o.id} className={"mb-2 flex items-center gap-2" + (o.archived ? " opacity-60" : "")}>
                      <Input value={o.label} onChange={(e) => setOpts(opts.map((x, k) => (k === n ? { ...x, label: e.target.value } : x)))} aria-label="Option name" />
                      {o.for && <span className="rounded-full bg-surface-soft px-2 py-0.5 type-tiny text-text-tertiary">{o.for}</span>}
                      <Button size="icon-sm" variant="secondary" disabled={n === 0} aria-label="Move up" onClick={() => { const a = [...opts];[a[n - 1], a[n]] = [a[n], a[n - 1]]; setOpts(a) }}><ArrowUp /></Button>
                      <Button size="icon-sm" variant="secondary" disabled={n === opts.length - 1} aria-label="Move down" onClick={() => { const a = [...opts];[a[n + 1], a[n]] = [a[n], a[n + 1]]; setOpts(a) }}><ArrowDown /></Button>
                      <Button size="sm" variant="secondary" onClick={() => setOpts(opts.map((x, k) => (k === n ? { ...x, archived: !x.archived } : x)))}>{o.archived ? "Restore" : "Archive"}</Button>
                    </div>
                  ))}
                  {(!core || f.addOpts) ? (
                    <div className="mt-3 flex items-center gap-2">
                      <Input value={newOpt} onChange={(e) => setNewOpt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addOpt() }} placeholder="Add an option" />
                      {f.catOpts && (
                        <NativeSelect className="w-36" value={newFor} onChange={(e) => setNewFor(e.target.value as "Residential" | "Commercial")} aria-label="For category">
                          <option>Residential</option><option>Commercial</option>
                        </NativeSelect>
                      )}
                      <Button size="sm" onClick={addOpt}><Plus /> Add</Button>
                    </div>
                  ) : <p className="type-tiny text-text-tertiary">You can rename, reorder or archive these. New options are not allowed here because matching uses these exact values.</p>}
                </>
              )}
            </div>
          )}
          <div>
            <Label htmlFor="d_section">Section in the form</Label>
            <Input id="d_section" list="secs" value={f.section ?? ""} onChange={(e) => patch({ section: e.target.value })} />
            <datalist id="secs">{secs.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
          {!core && (
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="d_cat">Show for</Label>
                <NativeSelect id="d_cat" value={f.cat ?? ""} onChange={(e) => patch({ cat: (e.target.value || undefined) as Field["cat"] })}>
                  <option value="">Both categories</option><option>Residential</option><option>Commercial</option>
                </NativeSelect>
              </div>
              {mod === "inv" && (
                <div>
                  <Label htmlFor="d_list">Listing</Label>
                  <NativeSelect id="d_list" value={f.listing ?? ""} onChange={(e) => patch({ listing: (e.target.value || undefined) as Field["listing"] })}>
                    <option value="">Sale and rent</option><option value="Sale">Sale only</option><option value="Rent">Rent only</option>
                  </NativeSelect>
                </div>
              )}
            </div>
          )}
          <div>
            <Row title="Required" help="The form will not save without it."><Switch checked={!!f.req} disabled={lock} onChange={(v) => patch({ req: v })} /></Row>
            <Row title="Show in the form" help="Turn off to hide it without losing data."><Switch checked={f.hiddenOff} disabled={lock} onChange={(v) => patch({ hiddenOff: v })} /></Row>
            {showTbl && <Row title="Show as a column in the list"><Switch checked={!!f.table} onChange={(v) => patch({ table: v })} /></Row>}
            {showTbl && choice && <Row title="Use as a filter above the list"><Switch checked={!!f.filter} onChange={(v) => patch({ filter: v })} /></Row>}
            {mod === "inv" && <Row title="Show on the public website" help="Used when the website is built."><Switch checked={!!f.pub} disabled={f.lockPub} onChange={(v) => patch({ pub: v })} /></Row>}
          </div>
          {confirmDel && (
            <div className="rounded-table border border-field bg-surface-soft p-3.5 type-small">
              <b>Delete this field?</b>
              <p className="mt-1.5 mb-3">{count} {mod === "inv" ? "properties" : mod === "lead" ? "leads" : "loan leads"} have a value in it. Deleting removes those values for good. Hiding it from the form keeps them.</p>
              <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={hide}>Hide it instead</Button><Button size="sm" onClick={remove}>Delete and remove values</Button></div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-2.5 border-t border-divider px-5 py-3.5">
          {!core && !isNew ? <Button variant="ghost" onClick={() => setConfirmDel(true)}>Delete field</Button> : <span />}
          <div className="flex gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>{isNew ? "Add field" : "Save field"}</Button></div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
