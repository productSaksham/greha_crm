"use client"

import { Check, Copy, Globe } from "lucide-react"
import { toast } from "sonner"
import { useStore } from "@/lib/store"
import { publicLink, webBlocker } from "@/lib/website"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"

// Switches a property on or off the public website. Shared by the detail page and the table menu.
export function useWebToggle() {
  const { data, update, role } = useStore()
  return (id: string, on: boolean) => {
    const i = data.inv.find((x) => x.id === id)
    if (!i || role !== "owner") return
    if (on) {
      const why = webBlocker(i)
      if (why) { toast.error(why); return }
    }
    update((s) => { const r = s.inv.find((x) => x.id === id); if (r) r.showOnWeb = on })
  }
}

export function WebsiteCard({ id }: { id: string }) {
  const { data, role } = useStore()
  const toggle = useWebToggle()
  const i = data.inv.find((x) => x.id === id)
  if (!i) return null
  const on = i.showOnWeb === true
  const why = on ? "" : webBlocker(i)
  const owner = role === "owner"
  const link = i.slug ? publicLink(i.slug) : ""
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast.success("Link copied.") } catch { toast.error("Could not copy. Select the link and copy it by hand.") }
  }

  return (
    <section className="mb-7 rounded-card border border-divider p-4" aria-label="Show on website">
      <div className="flex items-center gap-3">
        <Globe className="size-5 shrink-0 text-text-tertiary" />
        <div className="min-w-0 flex-1">
          <div className="type-small font-semibold text-text-primary">Show on website</div>
          <div className="type-tiny text-text-tertiary">
            {!owner ? "Only the owner can change this." : why || (on ? "This property is on greha.in." : "Off. Visitors cannot see this property.")}
          </div>
        </div>
        <Switch checked={on} onChange={(v) => toggle(i.id, v)} disabled={!owner || (!on && why !== "")} />
      </div>
      {on && link && (
        <div className="mt-3 flex items-center gap-2">
          <input readOnly value={link} aria-label="Public link" onFocus={(e) => e.currentTarget.select()} className="h-9 min-w-0 flex-1 rounded-control border border-field bg-surface-soft px-3 type-small text-text-secondary" />
          <Button variant="secondary" onClick={copy}><Copy /> Copy</Button>
        </div>
      )}
      {on && i.status !== "Available" && (
        <p className="mt-3 type-tiny text-text-tertiary">This property is not Available right now, so it is hidden from the website. It comes back when it is Available again.</p>
      )}
    </section>
  )
}

// "Published on website" lines, newest first
export function WebsiteHistory({ id }: { id: string }) {
  const { data } = useStore()
  const log = data.inv.find((x) => x.id === id)?.webLog ?? []
  if (!log.length) return null
  return (
    <section className="pb-7">
      <h2 className="mb-3.5 text-[17px] font-semibold tracking-tight text-text-primary">Website history</h2>
      <ul className="flex flex-col gap-2">
        {log.map((e) => (
          <li key={e.id} className="flex items-center gap-2 type-small text-text-secondary">
            <Check className="size-4 text-brand-purple" />
            <span className="font-medium text-text-primary">{e.remark}</span>
            <span className="text-text-tertiary">{new Date(e.at ?? e.date).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
