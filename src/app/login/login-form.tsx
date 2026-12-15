"use client"

import { useActionState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { login, type LoginState } from "./actions"

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: "" })
  return (
    <form action={action} className="grid gap-4 rounded-card border border-divider p-6">
      <h1 className="type-section text-text-primary">Log in</h1>
      <div>
        <label htmlFor="username" className="mb-1.5 block type-small text-text-tertiary">Username</label>
        <Input id="username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block type-small text-text-tertiary">Password</label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.error && <div role="alert" className="rounded-control border border-field bg-surface-soft px-3 py-2.5 type-small text-text-primary">{state.error}</div>}
      <Button type="submit" disabled={pending}>{pending ? "Logging in..." : "Log in"}</Button>
    </form>
  )
}
