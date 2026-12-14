import { cn } from "cn"

export interface TabItem { id: string; label: string; count?: number }

// Underlined tabs
export function TabBar({ tabs, value, onChange, className }: { tabs: TabItem[]; value: string; onChange: (id: string) => void; className?: string }) {
  return (
    <div className={cn("mb-5 flex gap-6 overflow-x-auto border-b border-divider", className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "-mb-px whitespace-nowrap border-b-2 py-2.5 type-small font-medium",
            value === t.id ? "border-text-primary text-text-primary" : "border-transparent text-text-tertiary hover:text-text-primary"
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 type-tiny text-text-tertiary">({t.count})</span>}
        </button>
      ))}
    </div>
  )
}
