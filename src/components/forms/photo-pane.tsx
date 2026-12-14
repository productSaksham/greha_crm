"use client"

import { Plus } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import type { Config } from "@/lib/types"
import { str, type Draft, type DraftVal } from "@/lib/fields"
import { countsOfDraft, coverKeyOf, draftPhotoSet, photoCount, shrinkImage, slotsFor, urlOf } from "@/lib/inventory"

// The Photos step: one labelled box per area, plus extra photos
export function PhotoPane({ cfg, d, set }: { cfg: Config; d: Draft; set: (k: string, v: DraftVal) => void }) {
  const set1 = draftPhotoSet(d)
  const counts = countsOfDraft(d)
  const slots = slotsFor(cfg, counts)
  const total = photoCount(set1)
  const filled = slots.filter((s) => set1.photos[s.id]).length
  const cover = coverKeyOf(set1, slots)
  const needBhk = counts.cat === "Residential" && str(d, "type") !== "House" && (!str(d, "bhk") || !str(d, "baths"))

  const add = async (key: string, files: File[]) => {
    const photos = { ...set1.photos }
    const extra = [...set1.extra]
    for (const f of files) {
      if (key === "__extra" && Object.keys(photos).length + extra.length >= 20) break
      const url = await shrinkImage(f)
      if (!url) { toast.error("That file could not be read as a photo."); continue }
      if (key === "__extra") extra.push(url)
      else photos[key] = url
    }
    set("photos", photos)
    set("extra", extra)
  }
  const remove = (k: string) => {
    const photos = { ...set1.photos }
    const extra = [...set1.extra]
    let cov = set1.cover
    if (/^x\d+$/.test(k)) {
      const n = Number(k.slice(1))
      extra.splice(n, 1)
      if (/^x\d+$/.test(cov)) { const c = Number(cov.slice(1)); cov = c === n ? "" : c > n ? "x" + (c - 1) : cov }
    } else { delete photos[k]; if (cov === k) cov = "" }
    set("photos", photos); set("extra", extra); set("cover", cov)
  }

  const tile = (k: string, label: string) => {
    const u = urlOf(set1, k)
    if (u) {
      return (
        <div key={k} className="group relative aspect-[4/3] overflow-hidden rounded-table border border-divider">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u} alt={label} className="absolute inset-0 size-full object-cover" />
          <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent px-2.5 pt-5 pb-2 type-tiny text-white">{label}</span>
          <button onClick={() => remove(k)} aria-label={"Remove " + label} className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-black/55 text-white">×</button>
          {cover === k
            ? <span className="absolute top-1.5 left-1.5 rounded-full bg-text-primary px-2.5 py-0.5 type-tiny text-white">Cover photo</span>
            : <button onClick={() => set("cover", k)} className="absolute top-1.5 left-1.5 rounded-full bg-white/95 px-2.5 py-0.5 type-tiny font-medium text-text-primary">Set as cover</button>}
        </div>
      )
    }
    return (
      <label key={k} className={cn("flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-table border-[1.5px] border-dashed border-field p-2 text-center type-tiny text-text-tertiary hover:border-text-primary hover:text-text-primary")}>
        <input type="file" accept="image/*" hidden onChange={(e) => { add(k, Array.from(e.target.files ?? []).slice(0, 1)); e.target.value = "" }} />
        <Plus className="size-4" />
        <span>{label}</span>
      </label>
    )
  }

  return (
    <div>
      <p className="type-tiny text-text-tertiary">Add a photo for each area. Every spot is optional. {filled} of {slots.length} spots filled, {total} of 20 photos in total.</p>
      {needBhk && <p className="mt-2 type-tiny text-text-tertiary">Choose the BHK and bathrooms in the Property step to get a spot for each bedroom and bathroom.</p>}
      <div className="mt-6 grid gap-7">
        <div>
          <h3 className="mb-3 type-small font-semibold text-text-secondary">Photo spots</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{slots.map((s) => tile(s.id, s.label))}</div>
        </div>
        <div>
          <h3 className="mb-3 type-small font-semibold text-text-secondary">More photos</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {set1.extra.map((_, n) => tile("x" + n, "Photo " + (n + 1)))}
            {total < 20 && (
              <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-table border-[1.5px] border-dashed border-field p-2 text-center type-tiny text-text-tertiary hover:border-text-primary hover:text-text-primary">
                <input type="file" accept="image/*" multiple hidden onChange={(e) => { add("__extra", Array.from(e.target.files ?? []).slice(0, 20)); e.target.value = "" }} />
                <Plus className="size-4" />
                <span>Add more photos</span>
              </label>
            )}
          </div>
        </div>
        <p className="type-tiny text-text-tertiary">The cover photo is the first one you add. Tap Set as cover on any photo to change it.</p>
      </div>
    </div>
  )
}
