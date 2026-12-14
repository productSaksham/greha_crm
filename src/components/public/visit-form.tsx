"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { requestVisit } from "@/app/p/[slug]/actions"

// "Request a visit": name and mobile. Becomes a lead in the dashboard.
export function VisitForm({ slug }: { slug: string }) {
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [trap, setTrap] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [done, setDone] = useState(false)

  if (done) {
    return <p className="rounded-control bg-surface-soft px-4 py-3.5 type-body text-text-primary">Thank you. We have your request and will call you soon to arrange the visit.</p>
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr("")
    const r = await requestVisit(slug, name, phone, trap)
    setBusy(false)
    if (r.ok) setDone(true); else setErr(r.error)
  }
  return (
    <form onSubmit={submit} className="grid gap-3">
      <div>
        <label htmlFor="v_name" className="mb-1.5 block type-small text-text-tertiary">Your name</label>
        <Input id="v_name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
      </div>
      <div>
        <label htmlFor="v_phone" className="mb-1.5 block type-small text-text-tertiary">Mobile number</label>
        <Input id="v_phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
      </div>
      {/* Hidden from people; bots fill it in */}
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} className="absolute -left-[9999px] size-0 opacity-0" />
      {err && <div className="rounded-control border border-field bg-surface-soft px-3 py-2.5 type-small text-text-primary">{err}</div>}
      <Button type="submit" disabled={busy} className="h-11">{busy ? "Sending..." : "Request a visit"}</Button>
    </form>
  )
}
