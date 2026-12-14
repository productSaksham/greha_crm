import type { Config, Module } from "@/lib/types"
import { StatusBadge } from "@/components/status-badge"

// Status badge for a record. "Sold / Rented" reads as Sold or Rented depending on the listing.
export function StatusPill({ cfg, mod, id, listing }: { cfg: Config; mod: Module; id: string; listing?: string }) {
  const o = cfg[mod].statuses.find((s) => s.id === id)
  let label = o?.label ?? id
  if (mod === "inv" && o && o.id === "Sold / Rented" && o.label === "Sold / Rented" && listing) label = listing === "Sale" ? "Sold" : "Rented"
  return <StatusBadge hue={o?.hue} label={label} />
}
