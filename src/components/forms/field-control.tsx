"use client"

import type { Config, Field, Module } from "@/lib/types"
import { arr, formOpts, floorsOf, keyOf, labelFor, optsOf, str, isSmall, type Draft, type DraftVal, type FloorDraft } from "@/lib/fields"
import { floorTotals, draftFloors } from "@/lib/fields"
import { floorName } from "@/lib/inventory"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { Chips } from "@/components/common/chips"

export interface FormProps {
  cfg: Config
  mod: Module
  d: Draft
  set: (key: string, v: DraftVal) => void
}

const Label = ({ children, optional, htmlFor }: { children: React.ReactNode; optional?: boolean; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block type-small text-text-tertiary">
    {children}
    {optional && <span className="ml-1.5 type-tiny text-text-placeholder">optional</span>}
  </label>
)
const Hint = ({ text }: { text?: string }) => (text ? <p className="mt-2 type-tiny text-text-tertiary">{text}</p> : null)

// Layout of each floor (houses only)
function FloorsControl({ cfg, f, d, set }: FormProps & { f: Field }) {
  const n = Math.max(0, Math.min(10, Math.floor(Number(str(d, "hf")) || 0)))
  if (!n) {
    return (
      <div>
        <Label>{f.label}</Label>
        <p className="type-tiny text-text-tertiary">Enter the number of floors above, then set the layout of each floor.</p>
      </div>
    )
  }
  const same = str(d, "sameLayout") !== "no"
  const list = floorsOf(d)
  const lay = (f.opts ?? []).filter((o) => !o.archived)
  const bathF = cfg.inv.fields.find((x) => x.id === "baths")
  const baths = (bathF?.opts ?? []).filter((o) => !o.archived)
  const pick = (k: number, key: keyof FloorDraft, v: string) => {
    const next: FloorDraft[] = [...list]
    next[k] = { ...next[k], [key]: v }
    set("floorsLayout", next)
  }
  const rows = same ? [0] : Array.from({ length: n }, (_, k) => k)
  const t = floorTotals(draftFloors(d))
  return (
    <div>
      <Label>{f.label}</Label>
      {rows.map((k) => (
        <div key={k} className="mb-2.5 rounded-table border border-divider p-4">
          <p className="mb-2 type-small text-text-tertiary">{same ? `Every floor (${n})` : floorName(k)}</p>
          <Chips mode="one" opts={lay.map((o) => ({ v: o.id, l: o.label }))} value={list[k]?.layout ?? ""} onChange={(v) => pick(k, "layout", v as string)} />
          <p className="mt-3 mb-2 type-small text-text-tertiary">Bathrooms</p>
          <Chips mode="one" opts={baths.map((o) => ({ v: o.id, l: o.label }))} value={list[k]?.baths ?? ""} onChange={(v) => pick(k, "baths", v as string)} />
        </div>
      ))}
      <p className="type-tiny text-text-tertiary">
        Total: {t.bhk > 0 ? t.bhk + " BHK" : "open space"}, {t.baths} bathrooms, {n} {n === 1 ? "floor" : "floors"}.
      </p>
    </div>
  )
}

// One input, drawn from the field settings
export function FieldControl(p: FormProps & { f: Field }) {
  const { cfg, mod, f, d, set } = p
  const k = keyOf(f)
  const ctx = { cat: str(d, "cat"), listing: str(d, "listing"), intent: str(d, "intent") }
  const lab = labelFor(f, ctx)
  const opt = !f.req

  if (f.type === "floors") return <FloorsControl {...p} />

  if (f.type === "chips" || f.type === "multi" || f.type === "yesno") {
    const list = f.type === "yesno" ? [{ v: "yes", l: "Yes" }, { v: "no", l: "No" }] : formOpts(cfg, mod, f, d)
    const many = f.type === "multi"
    return (
      <div>
        <Label optional={opt}>{lab}</Label>
        <Chips mode={many ? "many" : "one"} opts={list} value={many ? arr(d, k) : str(d, k)} onChange={(v) => set(k, v)} />
        <Hint text={f.hint} />
      </div>
    )
  }
  if (f.type === "select") {
    return (
      <div>
        <Label optional={opt} htmlFor={"f_" + k}>{lab}</Label>
        <NativeSelect id={"f_" + k} value={str(d, k)} onChange={(e) => set(k, e.target.value)}>
          <option value="">Select</option>
          {formOpts(cfg, mod, f, d).map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}
        </NativeSelect>
        <Hint text={f.hint} />
      </div>
    )
  }
  if (f.type === "longtext") {
    return (
      <div>
        <Label optional={opt} htmlFor={"f_" + k}>{lab}</Label>
        <Textarea id={"f_" + k} value={str(d, k)} onChange={(e) => set(k, e.target.value)} />
        <Hint text={f.hint} />
      </div>
    )
  }
  const type = f.type === "number" ? "number" : f.type === "phone" ? "tel" : f.type === "date" ? "date" : "text"
  return (
    <div>
      <Label optional={opt} htmlFor={"f_" + k}>{lab}</Label>
      <Input
        id={"f_" + k}
        type={type}
        min={f.type === "number" ? 0 : undefined}
        inputMode={f.type === "pin" ? "numeric" : undefined}
        maxLength={f.type === "pin" ? 6 : undefined}
        value={str(d, k)}
        onChange={(e) => set(k, e.target.value)}
      />
      <Hint text={f.hint} />
    </div>
  )
}

// Fields grouped under their section headings
export function FormSections({ fields, heads, ...p }: FormProps & { fields: Field[]; heads: boolean }) {
  const secs = [...new Set(fields.map((f) => f.section || "Details"))]
  return (
    <div className="grid gap-7">
      {secs.map((sec) => {
        const items = fields.filter((f) => (f.section || "Details") === sec)
        return (
          <div key={sec}>
            {heads && <h3 className="mb-3 type-small font-semibold text-text-secondary">{sec}</h3>}
            <div className="grid gap-4">
              {items.map((f) => (
                <div key={f.id} className={isSmall(f) ? "max-w-[440px]" : ""}>
                  <FieldControl {...p} f={f} />
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export { optsOf }
