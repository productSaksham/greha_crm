"use client"

import { toast } from "sonner"
import { useStore } from "@/lib/store"
import { propName } from "@/lib/inventory"
import type { Module } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Modal } from "./modal"

const TITLE: Record<Module, string> = { inv: "Delete this property?", lead: "Delete this lead?", loan: "Delete this loan lead?" }
const WITH: Record<Module, string> = { inv: "with its photos", lead: "with its history", loan: "with its history" }
const DONE: Record<Module, string> = { inv: "Property deleted", lead: "Lead deleted", loan: "Lead deleted" }

// "Are you sure?" window for deleting a property, lead or loan lead
export function DeleteDialog({ mod, id, open, onClose, onDeleted }: { mod: Module; id: string; open: boolean; onClose: () => void; onDeleted?: () => void }) {
  const { data, update } = useStore()
  const rec = (mod === "inv" ? data.inv : mod === "lead" ? data.leads : data.loans).find((x) => x.id === id)
  const name = !rec ? "This record" : mod === "inv" ? propName(data.cfg, data.inv.find((x) => x.id === id)!) : (rec as { name: string }).name

  const remove = () => {
    onClose()
    onDeleted?.()
    update((s) => {
      if (mod === "inv") {
        s.inv = s.inv.filter((x) => x.id !== id)
        for (const l of s.leads) l.short = l.short.filter((p) => p !== id)
      } else if (mod === "lead") s.leads = s.leads.filter((x) => x.id !== id)
      else s.loans = s.loans.filter((x) => x.id !== id)
    })
    toast.success(DONE[mod])
  }

  return (
    <Modal open={open} onClose={onClose} title={TITLE[mod]}>
      <p className="type-body text-text-secondary"><b>{name}</b> will be removed, {WITH[mod]}. This can&apos;t be undone.</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="destructive" onClick={remove}>Delete</Button>
      </div>
    </Modal>
  )
}
