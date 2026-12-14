"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, Lock, Plus } from "lucide-react"
import { toast } from "sonner"
import type { AppData, Module, Option } from "@/lib/types"
import { useStore } from "@/lib/store"
import { STATUS_HUES, type StatusHue } from "@/lib/status-hues"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { StatusBadge } from "@/components/status-badge"
import { TableBox } from "@/components/common/table-box"

export type ListKey = "loc" | "status:inv" | "status:lead" | "status:loan" | "spot:Residential" | "spot:Commercial"

export function getList(d: AppData, key: ListKey): Option[] {
  if (key === "loc") return d.cfg.loc
  if (key.startsWith("status:")) return d.cfg[key.slice(7) as Module].statuses
  return d.cfg.inv.spots[key.slice(5) as "Residential" | "Commercial"]
}

function usage(d: AppData, key: ListKey, id: string): string {
  if (key === "loc") return `${d.inv.filter((i) => i.locality === id).length} properties, ${d.leads.filter((l) => l.req.locs.includes(id)).length} leads`
  if (key === "status:inv") return `${d.inv.filter((i) => i.status === id).length} properties`
  if (key === "status:lead") return `${d.leads.filter((l) => l.status === id).length} leads`
  if (key === "status:loan") return `${d.loans.filter((l) => l.status === id).length} loan leads`
  return ""
}

const HUE_NAMES: Record<StatusHue, string> = { grey: "Grey", blue: "Blue", green: "Green", amber: "Amber", orange: "Orange", red: "Red", violet: "Violet", teal: "Teal", pink: "Pink" }

// Editable list used for localities, statuses and photo spots
export function ListEditor({ listKey, noun, help }: { listKey: ListKey; noun: string; help: string }) {
  const { data, update, uid } = useStore()
  const [newName, setNewName] = useState("")
  const list = getList(data, listKey)
  const isStatus = listKey.startsWith("status:")
  const isSpot = listKey.startsWith("spot:")

  const edit = (fn: (l: Option[]) => void, msg = "Saved") => {
    update((d) => fn(getList(d, listKey)))
    toast.success(msg)
  }
  const find = (l: Option[], id: string) => l.find((x) => x.id === id)
  const move = (id: string, dir: number) => edit((l) => {
    const i = l.findIndex((x) => x.id === id), j = i + dir
    if (j >= 0 && j < l.length) [l[i], l[j]] = [l[j], l[i]]
  }, "Order saved")
  const add = () => {
    const v = newName.trim()
    if (!v) return
    edit((l) => {
      const o: Option = { id: uid(), label: v }
      if (isStatus) o.hue = "grey"
      if (isSpot) o.custom = true
      // New statuses go before the last locked one (Sold / Rented, Lost)
      const endAt = isStatus ? l.map((x) => !!x.lock).lastIndexOf(true) : -1
      if (endAt > 0 && endAt === l.length - 1) l.splice(endAt, 0, o)
      else l.push(o)
    }, "Added")
    setNewName("")
  }

  return (
    <>
      <p className="mb-3.5 max-w-[70ch] type-small text-text-tertiary">{help}</p>
      <TableBox>
        <tbody>
          {list.map((o, n) => {
            const prev = list[n - 1], next = list[n + 1]
            const canUp = !o.lock && !!prev && !prev.lock
            const canDown = !o.lock && !!next && !next.lock
            const fixedRow = !!o.kind
            return (
              <tr key={o.id} className={"border-b border-divider last:border-0" + (o.archived ? " opacity-60" : "")}>
                <td className="p-3.5">
                  {fixedRow ? (
                    <>
                      <div className="font-medium text-text-primary">{o.label}</div>
                      <div className="type-tiny text-text-tertiary">One spot for each {o.kind === "bed" ? "bedroom" : "bathroom"}, based on the property</div>
                    </>
                  ) : (
                    <>
                      <Input
                        className="max-w-[340px]"
                        defaultValue={o.label}
                        aria-label={noun + " name"}
                        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur() }}
                        onBlur={(e) => {
                          const v = e.target.value.trim()
                          if (!v) { e.target.value = o.label; return }
                          if (v !== o.label) edit((l) => { const x = find(l, o.id); if (x) x.label = v }, "Renamed")
                        }}
                      />
                      <div className="mt-1 type-tiny text-text-tertiary">
                        {usage(data, listKey, o.id)}{o.lock ? " · Locked" : ""}{o.archived ? " · Archived" : ""}
                      </div>
                    </>
                  )}
                </td>
                <td className="p-3.5">
                  <div className="flex items-center justify-end gap-1.5">
                    {isStatus && (
                      <>
                        <StatusBadge hue={o.hue} label={o.label} />
                        <NativeSelect
                          className="w-28"
                          aria-label="Colour"
                          value={o.hue ?? "grey"}
                          onChange={(e) => edit((l) => { const x = find(l, o.id); if (x) x.hue = e.target.value as StatusHue }, "Colour saved")}
                        >
                          {STATUS_HUES.map((h) => <option key={h} value={h}>{HUE_NAMES[h]}</option>)}
                        </NativeSelect>
                      </>
                    )}
                    <Button size="icon-sm" variant="secondary" disabled={!canUp && !(isSpot && n > 0)} onClick={() => move(o.id, -1)} aria-label="Move up"><ArrowUp /></Button>
                    <Button size="icon-sm" variant="secondary" disabled={!canDown && !(isSpot && n < list.length - 1)} onClick={() => move(o.id, 1)} aria-label="Move down"><ArrowDown /></Button>
                    {o.lock ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-2.5 py-0.5 type-tiny text-text-tertiary"><Lock className="size-3" />Locked</span>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => edit((l) => { const x = find(l, o.id); if (x) x.archived = !x.archived }, o.archived ? "Restored" : isSpot ? "Hidden" : "Archived")}>
                        {o.archived ? (isSpot ? "Show" : "Restore") : isSpot ? "Hide" : "Deactivate"}
                      </Button>
                    )}
                    {o.custom && <Button size="sm" variant="ghost" onClick={() => edit((l) => { const k = l.findIndex((x) => x.id === o.id); if (k >= 0) l.splice(k, 1) }, "Deleted")}>Delete</Button>}
                  </div>
                </td>
              </tr>
            )
          })}
          <tr>
            <td colSpan={2} className="border-t border-divider p-3.5">
              <div className="flex flex-wrap gap-2">
                <Input className="max-w-[300px]" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add() }} placeholder={`Add a ${noun.toLowerCase()}`} />
                <Button onClick={add}><Plus /> Add</Button>
              </div>
            </td>
          </tr>
        </tbody>
      </TableBox>
    </>
  )
}
