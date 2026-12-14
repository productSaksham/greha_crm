import { cn } from "cn"

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      className={cn(
        "min-h-24 w-full resize-y rounded-control border border-field bg-white px-3 py-2.5 type-small leading-normal text-text-primary outline-none placeholder:text-text-placeholder focus-visible:border-brand-coral focus-visible:ring-3 focus-visible:ring-ring/30",
        className
      )}
    />
  )
}
