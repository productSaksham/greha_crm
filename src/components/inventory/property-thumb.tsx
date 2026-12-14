import { Home } from "lucide-react"
import type { Config, Inventory } from "@/lib/types"
import { coverUrl } from "@/lib/inventory"

// Small cover photo (or a house icon when there are no photos)
export function PropertyThumb({ cfg, i, size, onClick }: { cfg: Config; i: Inventory; size: number; onClick?: () => void }) {
  const u = coverUrl(cfg, i)
  const st = { width: size, height: size }
  if (!u) return <span style={st} className="grid shrink-0 place-items-center rounded-control border border-divider bg-surface-soft text-text-placeholder"><Home className="size-4" /></span>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={u} alt="" style={st} onClick={onClick ? (e) => { e.stopPropagation(); onClick() } : undefined} className={"shrink-0 rounded-control border border-divider bg-surface-soft object-cover" + (onClick ? " cursor-pointer" : "")} />
  )
}
