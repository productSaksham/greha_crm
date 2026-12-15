"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export interface LoginState { error: string }

const hasKeys = () => !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

// Supabase logs in with an email, so a username becomes "username@login.greha.in" behind the scenes.
// Nothing is ever sent to that address. An old login that is a real email still works as typed.
const LOGIN_DOMAIN = "login.greha.in"
const emailFor = (name: string) => (name.includes("@") ? name : `${name.toLowerCase()}@${LOGIN_DOMAIN}`)

// Log in with username and password. There is no sign-up: the owner creates the user in Supabase.
export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const name = String(form.get("username") ?? "").trim()
  const password = String(form.get("password") ?? "")
  if (!name || !password) return { error: "Enter your username and password." }
  const email = emailFor(name)
  if (!hasKeys()) return { error: "Supabase is not connected yet. Add your keys to .env.local first." }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    return { error: error.code === "invalid_credentials" ? "Username or password is not correct." : "Could not log in. Please try again." }
  }
  redirect("/home")
}

export async function logout() {
  if (hasKeys()) {
    const supabase = await createClient()
    await supabase.auth.signOut()
  }
  redirect("/login")
}
