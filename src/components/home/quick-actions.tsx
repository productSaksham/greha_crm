import Link from "next/link"
import { Building2, CreditCard, Plus, Users } from "lucide-react"

// Three big buttons that open the existing add forms. "from=home" makes Cancel come back to Home.
const ACTIONS = [
  { href: "/inventory/new?from=home", label: "Add property", icon: Building2 },
  { href: "/leads/new?from=home", label: "Add property lead", icon: Users },
  { href: "/loans/new?from=home", label: "Add loan lead", icon: CreditCard },
]

export function QuickActions() {
  return (
    <section aria-label="Quick actions">
      <h2 className="mb-3 type-section text-text-primary">Quick actions</h2>
      <div className="grid grid-cols-3 gap-3">
        {ACTIONS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-start gap-2 rounded-xl border border-divider bg-white px-3 py-3 outline-none hover:bg-surface-soft focus-visible:border-brand-coral focus-visible:ring-3 focus-visible:ring-ring/30 min-[560px]:flex-row min-[560px]:items-center min-[560px]:gap-3 min-[560px]:px-3.5"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-soft text-brand-purple"><Icon className="size-[18px]" /></span>
            <span className="min-w-0 flex-1 text-[13px] font-medium text-text-primary min-[560px]:text-sm">{label}</span>
            <Plus className="hidden size-4 text-text-tertiary min-[560px]:block" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  )
}
