import type { ReactNode } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { cn } from "cn"

export function Modal({ open, onClose, title, sub, wide, children }: { open: boolean; onClose: () => void; title: string; sub?: string; wide?: boolean; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className={cn("max-h-[86vh] gap-5 overflow-y-auto p-6 sm:max-w-md", wide && "sm:max-w-2xl")}>
        <DialogHeader>
          <DialogTitle className="type-section text-text-primary">{title}</DialogTitle>
          {sub && <DialogDescription className="type-small text-text-tertiary">{sub}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
