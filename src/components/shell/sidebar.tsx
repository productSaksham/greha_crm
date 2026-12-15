"use client"

import { Fragment } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Building2, Users, Banknote, House, LogOut } from "lucide-react"
import { cn } from "cn"
import { logout } from "@/app/login/actions"

const SECTIONS = [
  { label: "Properties", items: [{ href: "/inventory", label: "Inventory", icon: Building2 }] },
  { label: "Leads", items: [{ href: "/leads", label: "Property", icon: Users }, { href: "/loans", label: "Loan", icon: Banknote }] },
]

// The left menu. Also used inside the phone menu.
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname()

  const link = (href: string, label: string, Icon: typeof Building2) => {
    const on = path === href || path.startsWith(href + "/")
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-2.5 rounded-control border px-[9px] py-[7px] text-[13.5px] leading-[1.55] whitespace-nowrap",
          on
            ? "border-divider bg-white font-semibold text-brand-purple shadow-chip"
            : "border-transparent font-medium text-text-tertiary hover:bg-surface-soft hover:text-text-primary"
        )}
      >
        <Icon className="size-4" />
        {label}
      </Link>
    )
  }

  return (
    <div className="flex h-full flex-col gap-[22px] bg-surface-sidebar px-3.5 pt-[22px] pb-[18px]">
      <Link href="/home" onClick={onNavigate} className="px-2 py-0.5" aria-label="Greha home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/greha-logo.svg" alt="Greha" className="h-[30px] w-auto" />
      </Link>
      <nav className="flex flex-col gap-0.5">
        {link("/home", "Home", House)}
        {SECTIONS.map((s) => (
          <Fragment key={s.label}>
            <div className="-mx-3.5 mt-3 border-t border-divider px-6 pt-3.5 pb-1 text-[11.5px] leading-[1.55] font-medium tracking-[0.01em] text-text-tertiary">{s.label}</div>
            {s.items.map((i) => link(i.href, i.label, i.icon))}
          </Fragment>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-3">
        <form action={logout}>
          <button
            type="submit"
            className="flex w-full items-center gap-2.5 rounded-control border border-transparent px-[9px] py-[7px] text-[13.5px] leading-[1.55] font-medium whitespace-nowrap text-text-tertiary hover:bg-surface-soft hover:text-text-primary"
          >
            <LogOut className="size-4" />
            Log out
          </button>
        </form>
      </div>
    </div>
  )
}
