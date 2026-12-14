import type { ReactNode } from "react"

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3.5">
      <div className="min-w-0">
        <h1 className="type-title text-text-primary">{title}</h1>
        {sub && <p className="mt-1 type-small text-text-tertiary">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
