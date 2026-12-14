"use client"

import { useEffect, useState, type ReactNode } from "react"
import { MoreHorizontal } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"

export interface MenuAction {
  label: string
  icon: ReactNode
  onSelect?: () => void
  // For links such as WhatsApp: opens in a new tab
  href?: string
  danger?: boolean
  // Draws a thin line above this item
  divider?: boolean
}

// The three-dot menu at the end of table rows and on the property page.
// "button" is the quiet 34px version for tables, "toolbar" is the 40px grey one for page headers.
export function RowActionsMenu({ items, variant = "button", className, side = "bottom" }: { items: MenuAction[]; variant?: "button" | "toolbar"; className?: string; side?: "top" | "bottom" }) {
  const [open, setOpen] = useState(false)

  // Close when the page scrolls
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener("scroll", close, true)
    return () => window.removeEventListener("scroll", close, true)
  }, [open])

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant={variant === "toolbar" ? "secondary" : "ghost"}
            size={variant === "toolbar" ? "icon" : undefined}
            aria-label="More actions"
            title="More actions"
            // Never trigger the row click underneath
            onClick={(e) => e.stopPropagation()}
            className={cn(variant === "button" && "size-[34px] px-0 data-popup-open:bg-surface-soft", className)}
          />
        }
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      {/* Menu items sit in a portal, but clicks still bubble up to the row in React, so stop them here */}
      <DropdownMenuContent align="end" side={side} sideOffset={6} className="w-auto min-w-[200px] rounded-card p-1.5 shadow-lg" onClick={(e) => e.stopPropagation()}>
        {items.map((a) => (
          <div key={a.label}>
            {a.divider && <DropdownMenuSeparator className="mx-1 my-1.5 bg-divider" />}
            <DropdownMenuItem
              variant={a.danger ? "destructive" : "default"}
              onClick={a.onSelect}
              className={cn(
                "gap-2.5 rounded-control px-2.5 py-2 type-small font-medium text-text-secondary focus:bg-surface-soft focus:text-text-primary [&_svg:not([class*='size-'])]:size-4 [&_svg]:text-text-tertiary",
                a.danger && "text-danger focus:bg-danger-soft focus:text-danger [&_svg]:text-danger"
              )}
              {...(a.href ? { render: <a href={a.href} target="_blank" rel="noopener noreferrer" /> } : {})}
            >
              {a.icon}
              {a.label}
            </DropdownMenuItem>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
