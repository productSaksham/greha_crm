"use client"

import { ArrowLeft } from "lucide-react"
import { useStore } from "@/lib/store"
import { matchFor } from "@/lib/matching"
import { reqLines } from "@/lib/lead-view"
import { intentOf } from "@/lib/intents"
import { dateTxt, digits } from "@/lib/format"
import { LinkButton } from "@/components/ui/link-button"
import { PageHeader } from "@/components/common/page-header"
import { DeleteRecord } from "@/components/common/delete-record"
import { Card, KeyValues } from "@/components/common/card"
import { EmptyState } from "@/components/common/empty-state"
import { StatusAndActivity } from "@/components/records/status-activity"
import { DealStages } from "@/components/records/deal-stages"
import { MatchCard, WebsiteEnquiryCard } from "./match-parts"
import { CommissionCard, DocumentsCard } from "./lead-deal-cards"

export function LeadDetail({ id }: { id: string }) {
  const { data } = useStore()
  const cfg = data.cfg
  const L = data.leads.find((l) => l.id === id)
  if (!L) return <EmptyState title="Lead not found" text="It may have been removed."><LinkButton href="/leads" variant="secondary">Back to leads</LinkButton></EmptyState>

  // The property they enquired about on the website comes first
  const first = L.source === "Website" ? L.short[0] : undefined
  const ms = matchFor(data.inv, L).sort((a, b) => Number(b.i.id === first) - Number(a.i.id === first))
  const deal = ["Confirmed", "Registry", "Commission"].includes(L.status)

  return (
    <>
      <LinkButton variant="ghost" className="-ml-2 mb-4" href="/leads"><ArrowLeft /> Property leads</LinkButton>
      <PageHeader title={L.name} sub={`${L.phone} · ${intentOf(L.intent).t} · ${L.cat}${L.added ? " · Added " + dateTxt(L.added) : ""}`}>
        <LinkButton variant="secondary" href={`tel:${digits(L.phone)}`}>Call</LinkButton>
        <DeleteRecord mod="lead" id={L.id} name={L.name} />
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          {L.source === "Website" && <WebsiteEnquiryCard lead={L} />}
          <CommissionCard lead={L} />
          <DocumentsCard kind="lead" rec={L} />
          {deal && <DealStages lead={L} />}
          <Card title="Requirement">
            <KeyValues rows={reqLines(cfg, L)} />
            <div className="mt-4"><LinkButton size="sm" variant="secondary" href={`/leads/${L.id}/edit`}>Edit requirement</LinkButton></div>
          </Card>
          <Card title={"Matching properties" + (ms.length ? ` (${ms.length})` : "")}>
            {ms.length ? (
              <>
                <p className="-mt-2 mb-4 type-small text-text-tertiary">From your available inventory, best match first.</p>
                {ms.map((m) => <MatchCard key={m.i.id} lead={L} m={m} />)}
              </>
            ) : (
              <EmptyState className="py-7" title="No matching properties yet" text="Add a property that fits this requirement and it will show up here.">
                <LinkButton variant="secondary" href="/inventory">Go to inventory</LinkButton>
              </EmptyState>
            )}
          </Card>
        </div>
        <div><StatusAndActivity kind="lead" rec={L} /></div>
      </div>
    </>
  )
}
