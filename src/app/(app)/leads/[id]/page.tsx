import { Suspense } from "react"
import { LeadDetail } from "@/components/leads/lead-detail"

// The id is read inside Suspense so the page shell can be reused for every record
async function Record({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <LeadDetail id={id} />
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <Record params={params} />
    </Suspense>
  )
}
