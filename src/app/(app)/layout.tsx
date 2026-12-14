import { Suspense, type ReactNode } from "react"
import { StoreProvider } from "@/lib/store"
import { AppShell } from "@/components/shell/app-shell"
import { loadData, NotLinkedError } from "@/lib/db/load"
import type { AppData } from "@/lib/types"
import { logout } from "@/app/login/actions"
import { Button } from "@/components/ui/button"

// Loads everything from the database, then shows the dashboard
async function Loaded({ children }: { children: ReactNode }) {
  let initial: AppData | null = null
  let problem: unknown = null
  try {
    initial = await loadData()
  } catch (e) {
    problem = e
  }
  if (initial) {
    return (
      <StoreProvider initial={initial}>
        <AppShell>{children}</AppShell>
      </StoreProvider>
    )
  }
  const e = problem
  const linked = !(e instanceof NotLinkedError)
  return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6">
        <h1 className="type-title text-text-primary">{linked ? "Could not load your data" : "Login not linked to the shop yet"}</h1>
        <p className="type-body text-text-secondary">
          {linked
            ? (e instanceof Error ? e.message : "Something went wrong talking to the database.")
            : "You are logged in, but this login is not connected to the Greha shop. Run supabase/link-owner.sql in the Supabase SQL Editor with your login email, then refresh."}
        </p>
        <form action={logout}><Button type="submit" variant="outline">Log out</Button></form>
      </main>
  )
}

// Every dashboard page lives inside this frame
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <Loaded>{children}</Loaded>
    </Suspense>
  )
}
