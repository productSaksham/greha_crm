"use client"

import { useState, type ReactNode } from "react"
import { Menu } from "lucide-react"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Sidebar } from "./sidebar"
import { AutoWebsiteSync } from "./auto-website-sync"

// Page frame: sidebar on desktop, menu button + slide-in sidebar on phones
export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen border-r border-divider md:block">
        <Sidebar />
      </aside>
      <div className="flex items-center gap-2 border-b border-divider bg-surface-sidebar px-3 py-2 md:hidden">
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu />
        </Button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/greha-logo.svg" alt="Greha" className="h-6 w-auto" />
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 gap-0 p-0 sm:max-w-64" showCloseButton={false}>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Sidebar onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <AutoWebsiteSync />
      <main className="mx-auto w-full max-w-[1160px] px-4 pt-6 pb-24 md:px-11 md:pt-9">{children}</main>
    </div>
  )
}
