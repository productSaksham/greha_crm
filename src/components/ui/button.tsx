import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Buttons: primary (coral), secondary (grey), quiet (text only)
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-control border border-transparent whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Main action
        default:
          "bg-brand-coral text-white type-body font-semibold hover:bg-brand-coral-hover",
        // Grey button
        secondary:
          "bg-surface-soft text-text-secondary type-body font-medium hover:bg-surface-hover",
        // Quiet, text only
        ghost:
          "bg-transparent text-text-tertiary type-body font-medium hover:bg-surface-soft hover:text-text-primary",
        // Dialog "cancel" style buttons use the grey look
        outline:
          "bg-surface-soft text-text-secondary type-body font-medium hover:bg-surface-hover",
        destructive:
          "bg-brand-coral text-white type-body font-semibold hover:bg-brand-coral-hover",
        link: "text-text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 gap-2 px-4",
        sm: "h-8 gap-1.5 px-3 type-small!",
        xs: "h-6 gap-1 px-2 type-tiny!",
        lg: "h-10 gap-2 px-5",
        icon: "size-10",
        "icon-sm": "size-8",
        "icon-xs": "size-6",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
