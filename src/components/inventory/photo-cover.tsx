"use client"

import { Image as ImageIcon } from "lucide-react"
import { cn } from "cn"
import { LinkButton } from "@/components/ui/link-button"
import type { GalleryItem } from "./photo-gallery"

// The one photo shown first. The whole photo is a button; the white pill is just its label.
// "empty" says how the no-photos state looks: a dashed box (desktop) or a grey block (phone).
export function PhotoCover({ items, onOpen, addHref, rounded = true, pillClass = "bottom-3.5", empty = "box", className }: {
  items: GalleryItem[]
  onOpen: () => void
  addHref?: string
  rounded?: boolean
  pillClass?: string
  empty?: "box" | "block"
  className?: string
}) {
  if (!items.length) {
    return empty === "block" ? (
      <div className={cn("flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-surface-soft pb-6", className)}>
        <ImageIcon className="size-7 text-text-placeholder" />
        <p className="type-small font-semibold text-text-primary">No photos yet</p>
        {addHref && <LinkButton variant="secondary" href={addHref} className="mt-1 h-11 bg-white">Add photos</LinkButton>}
      </div>
    ) : (
      <div className={cn("rounded-2xl border border-dashed border-field bg-surface-sidebar px-5 py-9 text-center", className)}>
        <ImageIcon className="mx-auto size-7 text-text-placeholder" />
        <h3 className="mt-2.5 mb-1 type-section text-text-primary">No photos yet</h3>
        {addHref ? (
          <>
            <p className="mb-3.5 type-small text-text-tertiary">Add photos so buyers and renters can see the property.</p>
            <LinkButton variant="secondary" href={addHref}>Add photos</LinkButton>
          </>
        ) : <p className="type-small text-text-tertiary">Photos will be added soon.</p>}
      </div>
    )
  }
  const label = items.length === 1 ? "See 1 photo" : `See all ${items.length} photos`
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className={cn("relative block aspect-[4/3] w-full overflow-hidden bg-surface-soft outline-none focus-visible:ring-3 focus-visible:ring-ring/60", rounded && "rounded-2xl", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={items[0].url} alt={items[0].label} className="size-full object-cover" />
      <span className={cn("absolute right-3.5 rounded-[10px] bg-white px-4 py-[9px] text-[13.5px] font-semibold text-text-primary shadow-md", pillClass)}>{label}</span>
    </button>
  )
}
