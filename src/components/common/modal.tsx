import type { ReactNode } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { cn } from "cn"

// Pop-up window. With a `footer`, the title and the buttons stay in place and only the middle scrolls.
export function Modal({ open, onClose, title, sub, wide, footer, children }: { open: boolean; onClose: () => void; title: string; sub?: string; wide?: boolean; footer?: ReactNode; children: ReactNode }) {
  const head = (
    <DialogHeader>
      <DialogTitle className="type-section text-text-primary">{title}</DialogTitle>
      {sub && <DialogDescription className="type-small text-text-tertiary">{sub}</DialogDescription>}
    </DialogHeader>
  )
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      {footer ? (
        <DialogContent className={cn("flex max-h-[86vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-md", wide && "sm:max-w-2xl")}>
          <div className="shrink-0 px-6 pt-6 pb-4">{head}</div>
          <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto px-6 pb-5">{children}</div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-divider bg-white px-6 py-4">{footer}</div>
        </DialogContent>
      ) : (
        <DialogContent className={cn("max-h-[86vh] gap-5 overflow-y-auto p-6 sm:max-w-md", wide && "sm:max-w-2xl")}>
          {head}
          {children}
        </DialogContent>
      )}
    </Dialog>
  )
}
