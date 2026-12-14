import { NextResponse, type NextRequest } from "next/server"
import { updateSession } from "@/lib/supabase/proxy"

// Next.js 16 calls this file "proxy" (it used to be "middleware").
// Every page except /login needs a logged-in person.
export async function proxy(request: NextRequest) {
  // Shared property pages (/p/...) are public: no login, so WhatsApp and visitors can open them
  if (request.nextUrl.pathname.startsWith("/p/")) return NextResponse.next()
  const result = await updateSession(request)
  // Supabase keys not filled in yet: login is switched off so you cannot lock yourself out.
  if (!("response" in result)) return result

  const { response, user } = result
  const onLogin = request.nextUrl.pathname === "/login"
  if (user && !onLogin) return response
  if (!user && onLogin) return response

  const url = request.nextUrl.clone()
  url.pathname = user ? "/inventory" : "/login"
  const redirect = NextResponse.redirect(url)
  // keep the refreshed session cookies on the redirect
  response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
  return redirect
}

export const config = {
  matcher: [
    // Skip static files and images
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
