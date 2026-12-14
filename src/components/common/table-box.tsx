import type { ReactNode } from "react"
import { cn } from "cn"

export const TableBox = ({ children }: { children: ReactNode }) => (
  <div className="overflow-x-auto rounded-table border border-divider bg-white">
    <table className="w-full border-collapse type-small">{children}</table>
  </div>
)
export const Th = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <th className={cn("border-b border-divider px-3.5 py-3 text-left type-tiny font-medium whitespace-nowrap text-text-tertiary", className)}>{children}</th>
)
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <td className={cn("px-3.5 py-3 align-middle whitespace-nowrap", className)}>{children}</td>
)
export const Muted = ({ children }: { children: ReactNode }) => <span className="type-tiny text-text-tertiary">{children}</span>
export const Dash = () => <span className="type-tiny text-text-tertiary">–</span>
