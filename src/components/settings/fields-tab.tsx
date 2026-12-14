"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, Lock, Plus } from "lucide-react"
import { toast } from "sonner"
import type { Module } from "@/lib/types"
import { useStore } from "@/lib/store"
import { defaultConfig } from "@/lib/defaults"
import { Button } from "@/components/ui/button"
import { LinkButton } from "@/components/ui/link-button"
import { FieldDrawer, TYPE_NAMES } from "./field-drawer"

const NEW_PATH: Record<Module, string> = { inv: "/inventory/new", lead: "/leads/new", loan: "/loans/new" }
const MODNAME: Record<Module, string> = { inv: "Inventory", lead: "Property leads", loan: "Loan leads" }

// List of every input in a module's form
export function FieldsTab({ mod }: { mod: Module }) {
  const { data, update } = useStore()
  const fields = data.cfg[mod].fields
  const [editing, setEditing] = useState<{ id: string | null } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const move = (id: string, dir: number) => {
    update((d) => {
      const a = d.cfg[mod].fields
      const i = a.findIndex((f) => f.id === id), j = i + dir
      if (j >= 0 && j < a.length) [a[i], a[j]] = [a[j], a[i]]
    })
  }
  const reset = () => {
    update((d) => {
      // Only the form inputs (and photo spots) are reset. Statuses and localities stay as they are.
      const fresh = defaultConfig()
      d.cfg[mod].fields = fresh[mod].fields
      if (mod === "inv") d.cfg.inv.spots = fresh.inv.spots
    })
    setConfirmReset(false)
    toast.success(MODNAME[mod] + " settings reset")
  }

  return (
    <>
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2.5">
        <p className="max-w-[70ch] text-small text-text-tertiary">
          Each row is one input in the {mod === "inv" ? "Add property" : mod === "loan" ? "New loan lead" : "New lead"} form. Use the arrows to change the order. Core inputs drive matching, so they can be renamed but not removed.
        </p>
        <div className="flex gap-2">
          <LinkButton variant="secondary" href={NEW_PATH[mod]}>Try the form</LinkButton>
          <Button onClick={() => setEditing({ id: null })}><Plus /> Add field</Button>
        </div>
      </div>
      <div className="overflow-hidden rounded-table border border-divider bg-white">
        {fields.map((f, n) => {
          const meta = [TYPE_NAMES[f.type], f.section || "Details"]
          if (f.forTypes) meta.push(f.forTypes.join(" or ") + " only")
          if (f.cat) meta.push(f.cat + " only")
          if (f.listing) meta.push("For " + f.listing.toLowerCase() + " only")
          if (f.req) meta.push("Required")
          if (f.table && f.id !== "status" && (mod !== "lead" || !f.core)) meta.push("In table")
          if (f.filter && (mod !== "lead" || !f.core)) meta.push("Filter")
          if (f.hidden) meta.push("Hidden")
          return (
            <div key={f.id} className={"flex items-center justify-between gap-3.5 border-b border-divider px-4 py-3 last:border-0" + (f.hidden ? " opacity-60" : "")}>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-text-primary">
                  {f.label}
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-surface-soft px-2 py-px align-[1px] text-[11px] font-medium text-text-tertiary">
                    {f.lock && <Lock className="size-3" />}{f.core ? "Core" : "Custom"}
                  </span>
                </div>
                <div className="text-tiny text-text-tertiary">{meta.join(" · ")}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button size="icon-sm" variant="secondary" disabled={n === 0} onClick={() => move(f.id, -1)} aria-label="Move up"><ArrowUp /></Button>
                <Button size="icon-sm" variant="secondary" disabled={n === fields.length - 1} onClick={() => move(f.id, 1)} aria-label="Move down"><ArrowDown /></Button>
                <Button size="sm" variant="secondary" onClick={() => setEditing({ id: f.id })}>Edit</Button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {confirmReset ? (
          <>
            <span className="text-tiny text-text-tertiary">This puts the fields, options, photo spots and statuses back to how they started. Your records stay.</span>
            <Button size="sm" onClick={reset}>Yes, reset {MODNAME[mod]}</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>Keep my settings</Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setConfirmReset(true)}>Reset to default</Button>
        )}
      </div>
      {editing && <FieldDrawer key={editing.id ?? "new"} mod={mod} fieldId={editing.id} onClose={() => setEditing(null)} />}
    </>
  )
}
