"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export interface LoginState { error: string }

const hasKeys = () => !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

// Log in with email and password. There is no sign-up: the owner creates the user in Supabase.
export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim()
  const password = String(form.get("password") ?? "")
  if (!email || !password) return { error: "Enter your email and password." }
  if (!hasKeys()) return { error: "Supabase is not connected yet. Add your keys to .env.local first." }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    return { error: error.code === "invalid_credentials" ? "Email or password is not correct." : "Could not log in. Please try again." }
  }
  redirect("/inventory")
}

export async function logout() {
  if (hasKeys()) {
    const supabase = await createClient()
    await supabase.auth.signOut()
  }
  redirect("/login")
}
