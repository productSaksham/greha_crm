import { cn } from "cn"

export interface ChipOpt { v: string; l: string }

// Round choice buttons. mode "one" picks one, "many" picks several.
export function Chips({ opts, value, onChange, mode }: { opts: ChipOpt[]; value: string | string[]; onChange: (v: string | string[]) => void; mode: "one" | "many" }) {
  const isOn = (v: string) => (mode === "many" ? (value as string[]).includes(v) : String(value) === String(v))
  const click = (v: string) => {
    if (mode === "many") {
      const a = value as string[]
      onChange(a.includes(v) ? a.filter((x) => x !== v) : [...a, v])
    } else onChange(v)
  }
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => click(o.v)}
          className={cn(
            "rounded-full border px-3.5 py-1.5 type-small",
            isOn(o.v) ? "border-text-primary bg-surface-soft font-medium text-text-primary" : "border-field bg-white text-text-secondary hover:border-text-primary"
          )}
        >
          {o.l}
        </button>
      ))}
    </div>
  )
}
