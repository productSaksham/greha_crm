"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import type { Module } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { DeleteDialog } from "./delete-dialog"

const BACK: Record<Module, string> = { inv: "/inventory", lead: "/leads", loan: "/loans" }

// A Delete button for a record's own page. It goes back to the list after deleting.
export function DeleteRecord({ mod, id }: { mod: Module; id: string; name?: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><Trash2 /> Delete</Button>
      <DeleteDialog mod={mod} id={id} open={open} onClose={() => setOpen(false)} onDeleted={() => router.push(BACK[mod])} />
    </>
  )
}
