import type { ReactNode } from "react"
import { cn } from "cn"
import { EmptyArt, type Art } from "./empty-art"

export function EmptyState({ title, text, children, className, art }: { title?: string; text?: string; children?: ReactNode; className?: string; art?: Art }) {
  return (
    <div className={cn("px-5 py-14 text-center text-text-tertiary", className)}>
      {art && <EmptyArt art={art} />}
      {title && <h2 className="mb-1.5 type-section text-text-primary">{title}</h2>}
      {text && <p className="type-small">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}
