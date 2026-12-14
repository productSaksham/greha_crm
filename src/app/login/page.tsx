import { LoginForm } from "./login-form"

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-white px-4">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/greha-logo.svg" alt="Greha" className="mx-auto mb-8 h-9 w-auto" />
        <LoginForm />
      </div>
    </main>
  )
}
