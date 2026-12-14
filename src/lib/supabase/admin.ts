import "server-only"
import { createClient } from "@supabase/supabase-js"

// Powerful connection that skips Row Level Security.
// SERVER ONLY: "server-only" makes the build fail if browser code imports this.
// Use it only for owner-checked jobs, such as creating a staff login.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}
