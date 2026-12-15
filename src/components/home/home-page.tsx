"use client"

import { useCallback, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useStore } from "@/lib/store"
import { PageHeader } from "@/components/common/page-header"
import { SearchBox } from "./search-box"
import { MoneyCards } from "./money-cards"
import { QuickActions } from "./quick-actions"

// The first screen after login
export function HomePage() {
  const { role } = useStore()
  const initial = useSearchParams().get("q") ?? ""
  const [typed, setTyped] = useState(initial)

  // Keep the search text in the address so Back brings it back
  const onText = useCallback((t: string) => {
    setTyped(t)
    const u = new URL(window.location.href)
    if (t) u.searchParams.set("q", t); else u.searchParams.delete("q")
    window.history.replaceState(null, "", u.pathname + u.search)
  }, [])

  return (
    <div className="mx-auto flex max-w-[1040px] flex-col gap-6">
      <PageHeader title="Home" />
      <div className="-mt-3"><SearchBox initial={initial} onText={onText} /></div>
      {typed.trim() === "" && role === "owner" && <MoneyCards />}
      <QuickActions />
    </div>
  )
}
