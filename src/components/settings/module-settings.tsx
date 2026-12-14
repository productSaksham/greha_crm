"use client"

import { useState } from "react"
import { ArrowLeft } from "lucide-react"
import type { Module } from "@/lib/types"
import { useStore } from "@/lib/store"
import { LinkButton } from "@/components/ui/link-button"
import { PageHeader } from "@/components/common/page-header"
import { TabBar } from "@/components/common/tab-bar"
import { EmptyState } from "@/components/common/empty-state"
import { FieldsTab } from "./fields-tab"
import { ListEditor } from "./list-editor"

const INFO: Record<Module, { name: string; back: string; tabs: string[]; noun: string }> = {
  inv: { name: "Inventory", back: "/inventory", tabs: ["fields", "spots", "statuses", "loc"], noun: "property" },
  lead: { name: "Property leads", back: "/leads", tabs: ["fields", "statuses", "loc"], noun: "lead" },
  loan: { name: "Loan leads", back: "/loans", tabs: ["fields", "statuses"], noun: "loan lead" },
}
const TAB_NAMES: Record<string, string> = { fields: "Fields", spots: "Photo spots", statuses: "Statuses", loc: "Localities" }

export const STATUS_HELP = (noun: string) =>
  `Statuses show on every ${noun}. The locked ones are used by matching and the summary counts, so you can rename and recolour them but not remove them.`
export const LOC_HELP = "This list is shared by Inventory and Property leads. Deactivate a locality to hide it from new forms. Properties and leads that already use it keep showing it."

// Per-module settings (opened with the gear button on each list)
export function ModuleSettings({ mod }: { mod: Module }) {
  const { role } = useStore()
  const info = INFO[mod]
  const [tab, setTab] = useState("fields")

  if (role !== "owner") {
    return <EmptyState title="Settings are for the owner" text="Ask the owner to change fields, statuses or localities."><LinkButton variant="secondary" href={info.back}>Back</LinkButton></EmptyState>
  }
  return (
    <>
      <LinkButton variant="ghost" className="-ml-2 mb-4" href={info.back}><ArrowLeft /> {info.name}</LinkButton>
      <PageHeader title={`${info.name} settings`} sub="Rename inputs, edit dropdown options and add your own fields. Changes apply to the forms straight away." />
      <TabBar value={tab} onChange={setTab} tabs={info.tabs.map((t) => ({ id: t, label: TAB_NAMES[t] }))} />
      {tab === "fields" && <FieldsTab mod={mod} />}
      {tab === "spots" && (
        <>
          <p className="mb-3.5 max-w-[70ch] text-small text-text-tertiary">These are the labelled boxes on the Photos step. Hide a spot you never use, rename one, or add your own. Photos you already added stay with the property.</p>
          <h3 className="mb-2 text-small font-semibold text-text-secondary">Residential</h3>
          <ListEditor listKey="spot:Residential" noun="Photo spot" help="" />
          <h3 className="mt-6 mb-2 text-small font-semibold text-text-secondary">Commercial</h3>
          <ListEditor listKey="spot:Commercial" noun="Photo spot" help="" />
        </>
      )}
      {tab === "statuses" && <ListEditor listKey={`status:${mod}`} noun="Status" help={STATUS_HELP(info.noun)} />}
      {tab === "loc" && <ListEditor listKey="loc" noun="Locality" help={LOC_HELP} />}
    </>
  )
}
