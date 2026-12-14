import { ChevronDown } from "lucide-react"
import { cn } from "cn"

// Plain browser dropdown, styled to match inputs. Simple and works well on phones.
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select
        {...props}
        className="h-9 w-full appearance-none rounded-control border border-field bg-white pr-9 pl-3 type-small text-text-primary outline-none focus-visible:border-brand-coral focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-text-tertiary"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-text-tertiary" />
    </div>
  )
}
