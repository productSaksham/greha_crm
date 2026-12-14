import type { ReactNode } from "react"
import { cn } from "cn"

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 rounded-card border border-divider bg-white p-5", className)}>
      {(title || action) && (
        <div className="mb-3.5 flex items-center justify-between gap-2.5">
          {title && <h2 className="type-section text-text-primary">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

// Label and value rows
export function KeyValues({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-x-3.5 gap-y-2 type-small">
      {rows.map(([k, v], n) => (
        <div key={n} className="contents">
          <dt className="text-text-tertiary">{k}</dt>
          <dd className="m-0 text-text-secondary">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
