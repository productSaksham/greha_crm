"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, Repeat, Trash2 } from "lucide-react"
import { RowActionsMenu } from "@/components/common/row-actions-menu"
import { DeleteDialog } from "@/components/common/delete-dialog"
import { RecordStatusDialog } from "./status-dialogs"

const BASE = { lead: "/leads", loan: "/loans" }

// The sticky three-dot cell at the end of a lead or loan lead row
export function RecordRowActions({ kind, id }: { kind: "lead" | "loan"; id: string }) {
  const router = useRouter()
  const [status, setStatus] = useState(false)
  const [del, setDel] = useState(false)
  return (
    <>
      <RowActionsMenu items={[
        { label: "View", icon: <Eye />, onSelect: () => router.push(`${BASE[kind]}/${id}`) },
        { label: "Change status", icon: <Repeat />, onSelect: () => setStatus(true) },
        { label: "Delete", icon: <Trash2 />, danger: true, divider: true, onSelect: () => setDel(true) },
      ]} />
      <RecordStatusDialog kind={kind} id={id} mode="status" open={status} onClose={() => setStatus(false)} />
      <DeleteDialog mod={kind} id={id} open={del} onClose={() => setDel(false)} />
    </>
  )
}
