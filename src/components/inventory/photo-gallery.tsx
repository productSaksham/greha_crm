"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Modal } from "@/components/common/modal"

export interface GalleryItem { k: string; url: string; label: string }

// Big photo viewer with Previous and Next
export function PhotoGallery({ items, index, title, onIndex, onClose }: { items: GalleryItem[]; index: number | null; title: string; onIndex: (n: number) => void; onClose: () => void }) {
  const open = index !== null && items.length > 0
  const k = open ? ((index % items.length) + items.length) % items.length : 0
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndex(k + 1)
      if (e.key === "ArrowLeft") onIndex(k - 1)
    }
    window.addEventListener("keydown", h)
    return () => window.removeEventListener("keydown", h)
  }, [open, k, onIndex])
  const x = items[k]
  return (
    <Modal open={open} onClose={onClose} title={title} sub={x ? `${x.label} · ${k + 1} of ${items.length}` : ""} wide>
      {x && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={x.url} alt={x.label} className="max-h-[60vh] w-full rounded-control bg-surface-soft object-contain" />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => onIndex(k - 1)}>Previous</Button>
            <Button variant="secondary" onClick={() => onIndex(k + 1)}>Next</Button>
          </div>
        </>
      )}
    </Modal>
  )
}
