"use client"

import { ArrowLeft } from "lucide-react"
import { useStore } from "@/lib/store"
import { fieldOf, optLabel } from "@/lib/fields"
import { loanText } from "@/lib/loan-view"
import { dateTxt, digits } from "@/lib/format"
import { LinkButton } from "@/components/ui/link-button"
import { PageHeader } from "@/components/common/page-header"
import { DeleteRecord } from "@/components/common/delete-record"
import { Card } from "@/components/common/card"
import { EmptyState } from "@/components/common/empty-state"
import { StatusAndActivity } from "@/components/records/status-activity"
import { DocumentsCard, LoanCommissionCard } from "@/components/leads/lead-deal-cards"

export function LoanDetail({ id }: { id: string }) {
  const { data } = useStore()
  const cfg = data.cfg
  const R = data.loans.find((r) => r.id === id)
  if (!R) return <EmptyState title="Loan lead not found" text="It may have been removed."><LinkButton href="/loans" variant="secondary">Back to loan leads</LinkButton></EmptyState>

  const rows = cfg.loan.fields.filter((f) => !f.hidden && f.id !== "name" && f.id !== "phone")
  return (
    <>
      <LinkButton variant="ghost" className="-ml-2 mb-4" href="/loans"><ArrowLeft /> Loan leads</LinkButton>
      <PageHeader title={R.name} sub={`${R.phone} · ${optLabel(cfg, fieldOf(cfg, "loan", "loanType"), R.loanType)}${R.added ? " · Added " + dateTxt(R.added) : ""}`}>
        <LinkButton variant="secondary" href={`tel:${digits(R.phone)}`}>Call</LinkButton>
        <DeleteRecord mod="loan" id={R.id} name={R.name} />
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
        <Card title="Loan details">
          <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-x-3.5 gap-y-2 type-small">
            {rows.map((f) => {
              const t = loanText(cfg, f, R)
              return (
                <div key={f.id} className="contents">
                  <dt className="text-text-tertiary">{f.label.replace(/\s*\(.*\)\s*$/, "")}</dt>
                  <dd className="m-0 text-text-secondary">{t || <span className="type-tiny text-text-tertiary">Not added</span>}</dd>
                </div>
              )
            })}
          </dl>
          <div className="mt-4"><LinkButton size="sm" variant="secondary" href={`/loans/${R.id}/edit`}>Edit details</LinkButton></div>
        </Card>
        <LoanCommissionCard loan={R} />
        <DocumentsCard kind="loan" rec={R} />
        </div>
        <div><StatusAndActivity kind="loan" rec={R} /></div>
      </div>
    </>
  )
}
