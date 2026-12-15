"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Search, X } from "lucide-react"
import { useStore } from "@/lib/store"
import { search, type Person, type PersonRec } from "@/lib/search"
import { lakhTxt } from "@/lib/format"
import { propName, typeLabel, bhkLabel, money } from "@/lib/inventory"
import { locLabel } from "@/lib/fields"
import { StatusPill } from "@/components/records/status-pill"
import type { Inventory } from "@/lib/types"

const rowCls = "flex w-full items-center gap-3 px-3.5 py-2.5 text-left outline-none hover:bg-surface-soft focus-visible:bg-surface-soft focus-visible:ring-2 focus-visible:ring-brand-coral focus-visible:ring-inset"

// The big search bar. Shows people (one block each) and properties by place or type.
export function SearchBox({ initial, onText }: { initial: string; onText: (t: string) => void }) {
  const { data } = useStore()
  const router = useRouter()
  const [text, setText] = useState(initial)
  const [term, setTerm] = useState(initial)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)

  // Wait a moment after typing; each new key cancels the last wait
  useEffect(() => {
    const t = setTimeout(() => { setTerm(text); onText(text) }, 150)
    return () => clearTimeout(t)
  }, [text, onText])

  const found = useMemo(() => search(data, term), [data, term])
  const showing = term.trim() !== ""
  const none = showing && found.people.length === 0 && found.places.length === 0

  const clear = () => { setText(""); input.current?.focus() }
  const move = (e: React.KeyboardEvent, from: number) => {
    const btns = Array.from(list.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])
    if (e.key === "ArrowDown") { e.preventDefault(); btns[from + 1]?.focus() }
    if (e.key === "ArrowUp") { e.preventDefault(); if (from <= 0) input.current?.focus(); else btns[from - 1]?.focus() }
    if (e.key === "Escape") clear()
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-text-tertiary" aria-hidden />
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") clear()
            if (e.key === "ArrowDown") { e.preventDefault(); list.current?.querySelector("button")?.focus() }
          }}
          aria-label="Search"
          autoComplete="off"
          placeholder="Search a name, phone number, locality or property"
          className="h-[50px] w-full rounded-xl border border-field bg-white pr-11 pl-11 text-[15px] text-text-primary outline-none placeholder:text-text-tertiary focus-visible:border-brand-coral focus-visible:ring-3 focus-visible:ring-ring/30 max-[559px]:placeholder:text-transparent"
        />
        {text === "" && <span className="pointer-events-none absolute top-1/2 left-11 -translate-y-1/2 text-[15px] text-text-tertiary min-[560px]:hidden">Search name, phone or place</span>}
        {text !== "" && (
          <button type="button" onClick={clear} aria-label="Clear search" className="absolute top-1/2 right-3 grid size-8 -translate-y-1/2 place-items-center rounded-full text-text-tertiary hover:bg-surface-soft focus-visible:ring-2 focus-visible:ring-brand-coral">
            <X className="size-4" />
          </button>
        )}
      </div>

      {showing && (
        <div ref={list} className="mt-4 flex flex-col gap-4" onKeyDown={(e) => { const b = Array.from(list.current?.querySelectorAll("button") ?? []); move(e, b.indexOf(document.activeElement as HTMLButtonElement)) }}>
          {none && (
            <div className="rounded-xl border border-divider bg-white px-5 py-10 text-center">
              <p className="type-body font-medium text-text-primary">No matches for “{term.trim()}”</p>
              <p className="mt-1 type-small text-text-tertiary">Try a name, a phone number, a locality or a society.</p>
            </div>
          )}
          {found.people.map((p) => <PersonBlock key={p.key} p={p} go={(href) => router.push(href)} />)}
          {found.places.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-divider bg-white">
              <div className="flex items-baseline gap-2 border-b border-divider px-3.5 py-2.5">
                <span className="type-small font-semibold text-text-primary">Properties</span>
                <span className="type-tiny text-text-tertiary">by place or type</span>
              </div>
              {found.places.map((i) => <PlaceRow key={i.id} i={i} go={(href) => router.push(href)} />)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function PersonBlock({ p, go }: { p: Person; go: (href: string) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border border-divider bg-white">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-divider px-3.5 py-2.5">
        <span className="type-small font-semibold text-text-primary">{p.name}</span>
        <span className="type-tiny text-text-tertiary">{p.phone}</span>
        <span className="ml-auto type-tiny text-text-tertiary">{p.recs.length} {p.recs.length === 1 ? "record" : "records"}</span>
      </div>
      {p.recs.map((r) => <RecRow key={r.kind + r.rec.id} r={r} go={go} />)}
    </div>
  )
}

function RecRow({ r, go }: { r: PersonRec; go: (href: string) => void }) {
  const { data } = useStore()
  const cfg = data.cfg
  let kind = "", desc = "", href = "", pill = null as React.ReactNode
  if (r.kind === "lead") {
    kind = "Property lead"; href = "/leads/" + r.rec.id
    desc = (r.rec.intent === "Rent in" ? "Rent in" : "Buy") + " · " + r.rec.cat
    pill = <StatusPill cfg={cfg} mod="lead" id={r.rec.status} />
  } else if (r.kind === "loan") {
    kind = "Loan lead"; href = "/loans/" + r.rec.id
    desc = [r.rec.loanType, r.rec.amount ? lakhTxt(r.rec.amount) : ""].filter(Boolean).join(" · ")
    pill = <StatusPill cfg={cfg} mod="loan" id={r.rec.status} />
  } else {
    kind = "Owner of"; href = "/inventory/" + r.rec.id
    desc = [propName(cfg, r.rec), locLabel(cfg, r.rec.locality), money(r.rec)].join(" · ")
    pill = <StatusPill cfg={cfg} mod="inv" id={r.rec.status} listing={r.rec.listing} />
  }
  return (
    <button type="button" onClick={() => go(href)} className={rowCls + " border-b border-divider last:border-0"}>
      <span className="w-[104px] shrink-0 type-tiny text-text-tertiary">{kind}</span>
      <span className="min-w-0 flex-1 truncate type-small text-text-primary">{desc}</span>
      {pill}
    </button>
  )
}

function PlaceRow({ i, go }: { i: Inventory; go: (href: string) => void }) {
  const { data } = useStore()
  const cfg = data.cfg
  const title = i.cat === "Residential" ? bhkLabel(cfg, i) + " " + typeLabel(cfg, i) : typeLabel(cfg, i)
  return (
    <button type="button" onClick={() => go("/inventory/" + i.id)} className={rowCls + " border-b border-divider last:border-0"}>
      <span className="w-[104px] shrink-0 type-tiny text-text-tertiary">{i.listing === "Sale" ? "For sale" : "For rent"}</span>
      <span className="min-w-0 flex-1 truncate type-small text-text-primary">{[title, locLabel(cfg, i.locality), money(i)].join(" · ")}</span>
      <StatusPill cfg={cfg} mod="inv" id={i.status} listing={i.listing} />
    </button>
  )
}
