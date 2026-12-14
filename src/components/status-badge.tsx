import { cn } from "cn"
import type { StatusHue } from "@/lib/status-hues"

// The only place status colours are used. Reads the tokens in globals.css.
export function StatusBadge({ hue, label, className }: { hue?: StatusHue; label: string; className?: string }) {
  const h = hue ?? "grey"
  const v = (part: string) => `var(--color-status-${h}-${part})`
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 type-tiny font-medium", className)}
      style={{ background: v("bg"), borderColor: v("border"), color: v("text") }}
    >
      <span className="size-1.5 rounded-full" style={{ background: v("dot") }} />
      {label}
    </span>
  )
}
