"use client"

import { useState } from "react"
import type { Lead, Loan } from "@/lib/types"
import { useStore } from "@/lib/store"
import { statusLabel } from "@/lib/fields"
import { dateTxt, rupees } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/common/card"
import { StatusPill } from "./status-pill"
import { RecordStatusDialog } from "./status-dialogs"

type Kind = "lead" | "loan"
type Rec = Lead | Loan

// Status card, "Change status" and "Add remark" windows, and the activity list
export function StatusAndActivity({ kind, rec }: { kind: Kind; rec: Rec }) {
  const { data, role } = useStore()
  const cfg = data.cfg
  const [mode, setMode] = useState<"status" | "remark" | null>(null)
  const [last, setLast] = useState<"status" | "remark">("status")
  const owner = role === "owner"
  const commission = rec.log.reduce((a, e) => a + (Number(e.amount) || 0), 0)
  const open = (m: "status" | "remark") => { setLast(m); setMode(m) }

  return (
    <>
      <Card title="Status">
        <div className="mb-3.5"><StatusPill cfg={cfg} mod={kind} id={rec.status} /></div>
        <Button variant="secondary" onClick={() => open("status")}>Change status</Button>
        {owner && commission > 0 && (
          <p className="mt-3.5 type-tiny text-text-tertiary">Commission received so far: <b className="text-text-primary">{rupees(commission)}</b></p>
        )}
      </Card>

      <Card title="Activity" action={<Button size="sm" variant="secondary" onClick={() => open("remark")}>Add remark</Button>}>
        {rec.log.length === 0 && <p className="type-small text-text-tertiary">Nothing yet. Change the status or add a remark.</p>}
        {rec.log.map((e) => (
          <div key={e.id} className="border-t border-divider py-3 first:border-t-0 first:pt-0">
            <div className="flex justify-between gap-2.5">
              <span className="type-small font-medium text-text-primary">
                {e.type === "status" ? `${statusLabel(cfg, kind, e.from ?? "")} → ${statusLabel(cfg, kind, e.to ?? "")}` : "Remark"}
              </span>
              <span className="type-tiny text-text-tertiary">{dateTxt(e.date)}</span>
            </div>
            {owner && e.amount > 0 && <div className="mt-0.5 type-small font-medium text-text-primary">Commission {rupees(e.amount)}</div>}
            {e.remark && <p className="mt-1 whitespace-pre-wrap type-small text-text-secondary">{e.remark}</p>}
          </div>
        ))}
      </Card>

      <RecordStatusDialog kind={kind} id={rec.id} mode={last} open={mode !== null} onClose={() => setMode(null)} />
    </>
  )
}
