import type { ReactNode } from "react"
import { cn } from "cn"

// Grid that holds tiles: 3 columns, 2 on small screens
export function TileGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-2.5 min-[1100px]:grid-cols-3", className)}>{children}</div>
}

// Small label on top, value below. Leave out tiles that have no value.
export function DataTile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-card border border-divider p-3.5">
      <span className="type-tiny text-text-tertiary">{label}</span>
      <span className="type-body font-medium wrap-anywhere text-text-primary">{children}</span>
    </div>
  )
}

// One fact with an icon, for the "At a glance" block
export function GlanceTile({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-card border border-divider p-3.5 type-body font-medium text-text-secondary">
      <span className="text-text-tertiary [&_svg]:size-[17px]">{icon}</span>
      <span className="min-w-0">{children}</span>
    </div>
  )
}
