"use client"

import { useCallback, useEffect, useRef } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"

export interface GalleryItem { k: string; url: string; label: string }

// The open photo lives in the web address (?photos=...&i=2): Back closes it, a refresh keeps it, the link can be shared.
// "key" says which photos: "1" on a property page, the property's id in a list.
export function usePhotosUrl() {
  const pathname = usePathname()
  const sp = useSearchParams()
  const pushed = useRef(false)
  const url = useCallback((key: string | null, n: number) => {
    const p = new URLSearchParams(sp.toString())
    if (key) { p.set("photos", key); p.set("i", String(n)) } else { p.delete("photos"); p.delete("i") }
    const q = p.toString()
    return q ? `${pathname}?${q}` : pathname
  }, [sp, pathname])
  return {
    key: sp.get("photos"),
    index: Math.max(0, Number(sp.get("i")) || 0),
    // The browser history is changed directly: Next.js sees it, but nothing is fetched from the server
    open: (key: string, n: number) => { pushed.current = true; window.history.pushState(null, "", url(key, n)) },
    setIndex: (key: string, n: number) => window.history.replaceState(null, "", url(key, n)),
    // If we opened it ourselves, go back in history; if the page was opened straight from a link, just remove it
    close: () => { if (pushed.current) { pushed.current = false; window.history.back() } else window.history.replaceState(null, "", url(null, 0)) },
  }
}

// Full-screen photos page: one tab per photo, the photo shown whole, arrows, keys and swipe
export function PhotoGalleryPage({ items, index, name, type, onIndex, onClose, onAdd }: {
  items: GalleryItem[]; index: number; name: string; type: string
  onIndex: (n: number) => void; onClose: () => void; onAdd?: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const touchX = useRef<number | null>(null)
  const count = items.length
  const k = ((index % count) + count) % count
  const x = items[k]
  const go = useCallback((n: number) => onIndex(((n % count) + count) % count), [onIndex, count])

  // Focus moves in on open and goes back to the photo button on close; the page behind does not scroll
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const old = document.body.style.overflow
    document.body.style.overflow = "hidden"
    root.current?.focus()
    return () => { document.body.style.overflow = old; before?.focus?.() }
  }, [])

  // Keys: arrows, Esc, and Tab stays inside the page
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose() }
      else if (e.key === "ArrowRight") go(k + 1)
      else if (e.key === "ArrowLeft") go(k - 1)
      else if (e.key === "Tab" && root.current) {
        const f = [...root.current.querySelectorAll<HTMLElement>("button, a[href], [tabindex='0']")].filter((el) => el.offsetParent)
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener("keydown", h)
    return () => window.removeEventListener("keydown", h)
  }, [k, go, onClose])

  // The active tab slides to the middle of the row
  useEffect(() => {
    const el = tabs.current?.querySelector<HTMLElement>("[aria-selected=true]")
    el?.scrollIntoView({ inline: "center", block: "nearest" })
  }, [k])

  // Load the next and the previous photo ahead of time
  useEffect(() => {
    for (const n of [k + 1, k - 1]) { const it = items[((n % count) + count) % count]; if (it) new Image().src = it.url }
  }, [k, items, count])

  const arrow = "absolute top-1/2 grid size-[38px] -translate-y-1/2 place-items-center rounded-full bg-white text-text-primary shadow-md outline-none hover:bg-surface-sidebar focus-visible:ring-3 focus-visible:ring-ring/60 md:size-11"

  return (
    <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Photos of ${name}`} className="fixed inset-0 z-[80] flex flex-col bg-white outline-none">
      <div className="shrink-0 border-b border-divider">
        <div className="flex items-center justify-between gap-3 px-3.5 py-3 md:px-6">
          <Button variant="ghost" size="sm" onClick={onClose} className="shrink-0"><ArrowLeft /> Back</Button>
          <div className="min-w-0 flex-1 text-center">
            <div className="truncate text-[15px] font-semibold text-text-primary">{name}</div>
            <div className="hidden text-[12.5px] text-text-tertiary md:block">{type} · {count} photo{count > 1 ? "s" : ""}</div>
          </div>
          {onAdd ? <Button variant="secondary" size="sm" onClick={onAdd} className="shrink-0">Add or change photos</Button> : <span className="w-14 shrink-0" />}
        </div>
        <div ref={tabs} role="tablist" aria-label="Photos" className="flex overflow-x-auto border-t border-divider px-3.5 [scrollbar-width:none] md:px-6 [&::-webkit-scrollbar]:hidden">
          {items.map((it, n) => (
            <button
              key={it.k}
              role="tab"
              aria-selected={n === k}
              onClick={() => go(n)}
              className={cn("-mb-px shrink-0 border-b-2 px-3.5 py-3 text-[13.5px] whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/60", n === k ? "border-brand-purple font-semibold text-brand-purple" : "border-transparent font-medium text-text-tertiary hover:text-text-primary")}
            >{it.label}</button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1040px] px-3.5 pt-4 pb-[60px] md:px-6 md:pt-7 md:pb-12">
          <div className="mb-3.5 flex items-center gap-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">{x.label}</h2>
            {k === 0 && <span className="rounded-full bg-surface-soft px-2.5 py-0.5 type-tiny font-medium text-text-secondary">Cover</span>}
          </div>
          <div
            className="relative flex items-center justify-center overflow-hidden rounded-xl bg-surface-soft md:rounded-2xl"
            onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
            onTouchEnd={(e) => {
              if (touchX.current === null || count < 2) return
              const dx = e.changedTouches[0].clientX - touchX.current
              touchX.current = null
              if (Math.abs(dx) > 50) go(dx < 0 ? k + 1 : k - 1)
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={x.k} src={x.url} alt={x.label} className="block max-h-[calc(100vh-250px)] min-h-48 w-full object-contain" />
            {count > 1 && (
              <>
                <button onClick={() => go(k - 1)} aria-label="Previous photo" className={cn(arrow, "left-2.5 md:left-4")}><ArrowLeft className="size-[18px]" /></button>
                <button onClick={() => go(k + 1)} aria-label="Next photo" className={cn(arrow, "right-2.5 md:right-4")}><ArrowRight className="size-[18px]" /></button>
                <span className="absolute right-3 bottom-3 rounded-full bg-black/70 px-2.5 py-1 type-tiny font-medium text-white">{k + 1} / {count}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
