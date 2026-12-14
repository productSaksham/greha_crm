"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useStore } from "@/lib/store"
import type { Module } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Modal } from "./modal"

const WORD: Record<Module, string> = { inv: "property", lead: "lead", loan: "loan lead" }
const BACK: Record<Module, string> = { inv: "/inventory", lead: "/leads", loan: "/loans" }
const WARN: Record<Module, string> = {
  inv: "Its photos are removed too, and it leaves every lead's shortlist.",
  lead: "Its status history, deal stages and attached files are removed too.",
  loan: "Its status history is removed too.",
}

// A Delete button that asks "are you sure?" first, then removes the record for good
export function DeleteRecord({ mod, id, name }: { mod: Module; id: string; name: string }) {
  const router = useRouter()
  const { update } = useStore()
  const [open, setOpen] = useState(false)

  const remove = () => {
    router.push(BACK[mod])
    update((s) => {
      if (mod === "inv") {
        s.inv = s.inv.filter((x) => x.id !== id)
        for (const l of s.leads) l.short = l.short.filter((p) => p !== id)
      } else if (mod === "lead") s.leads = s.leads.filter((x) => x.id !== id)
      else s.loans = s.loans.filter((x) => x.id !== id)
    })
    toast.success("Deleted " + WORD[mod])
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><Trash2 /> Delete</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Delete this ${WORD[mod]}?`} sub={`${name}. ${WARN[mod]} This cannot be undone.`}>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>Keep it</Button>
          <Button variant="destructive" onClick={remove}>Yes, delete</Button>
        </div>
      </Modal>
    </>
  )
}
