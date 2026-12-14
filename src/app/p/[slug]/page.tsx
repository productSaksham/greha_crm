import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Bath, BedDouble, Car, Check, Layers, Maximize, Sofa } from "lucide-react"
import { areaTxt, bhkLabel, floorTxt, galItems, money, parkTxt, titleOf, typeLabel } from "@/lib/inventory"
import { buildSections, titleLine, type Tile } from "@/lib/inventory-view"
import { locLabel } from "@/lib/fields"
import { areaUnitText, has } from "@/lib/format"
import { SITE, loadPublicProperty, type PublicProperty } from "@/lib/public/property"
import { DataTile, GlanceTile, TileGrid } from "@/components/common/data-tile"
import { StatusPill } from "@/components/records/status-pill"
import { PublicCover, PublicGallery } from "@/components/public/public-photos"
import { VisitForm } from "@/components/public/visit-form"

// The page a shared WhatsApp link opens. No login. It never shows the owner's name or phone.

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const p = await loadPublicProperty(slug)
  if (!p) return { title: "Property not found | Greha", robots: { index: false } }
  const { cfg, prop: i } = p
  const title = `${titleOf(cfg, i)} for ${i.listing === "Sale" ? "sale" : "rent"}, ${locLabel(cfg, i.locality)}`
  const description = [money(i), areaTxt(i), floorTxt(i)].filter(Boolean).join(" · ")
  const url = `${SITE}/p/${slug}`
  const image = `${SITE}/p/${slug}/og`
  return {
    metadataBase: new URL(SITE),
    title: `${title} | Greha`,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: "Greha", images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  }
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="pb-7"><h2 className="mb-3.5 text-[17px] font-semibold tracking-tight text-text-primary">{title}</h2>{children}</section>
}
const Tiles = ({ tiles }: { tiles: Tile[] }) => tiles.length ? <TileGrid>{tiles.map((t) => <DataTile key={t.id} label={t.label}>{t.value}</DataTile>)}</TileGrid> : null

function SimilarCard({ p, slug, cfg }: { p: PublicProperty["similar"][number]; slug: string; cfg: PublicProperty["cfg"] }) {
  const cover = galItems(cfg, p)[0]
  return (
    <Link href={`/p/${slug}`} className="block overflow-hidden rounded-card border border-divider bg-white">
      <div className="aspect-[4/3] bg-surface-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && <img src={cover.url} alt={cover.label} loading="lazy" className="size-full object-cover" />}
      </div>
      <div className="p-3.5">
        <div className="type-body font-semibold text-text-primary">{titleOf(cfg, p)}</div>
        <div className="type-small text-text-tertiary">{locLabel(cfg, p.locality)} · {areaTxt(p)}</div>
        <div className="mt-1 type-body font-semibold text-text-primary">{money(p)}</div>
      </div>
    </Link>
  )
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await loadPublicProperty(slug)
  if (!p) notFound()
  const { cfg, prop: i, similar } = p
  const D = buildSections(cfg, i, true)
  const items = galItems(cfg, i)
  const shop = i.cat === "Commercial"
  const baths = i.baths ?? 0
  const available = i.status === "Available"
  const perUnit = i.listing === "Sale" && has(i.area) && (i.area ?? 0) > 0 ? Math.round(((i.price ?? 0) * 100000) / (i.area ?? 1)) : 0
  const negotiable = String(i.x.priceNeg ?? "").toLowerCase() === "yes"
  const facts: [React.ReactNode, string][] = []
  if (!shop && has(i.bhk)) facts.push([<BedDouble key="b" />, bhkLabel(cfg, i)])
  if (!shop && baths > 0) facts.push([<Bath key="t" />, baths + (baths > 1 ? " bathrooms" : " bathroom")])
  if (areaTxt(i)) facts.push([<Maximize key="a" />, areaTxt(i)])
  if (floorTxt(i)) facts.push([<Layers key="f" />, floorTxt(i)])
  if (i.furn) facts.push([<Sofa key="s" />, i.furn])
  if (has(i.parking) && parkTxt(cfg, i.parking)) facts.push([<Car key="c" />, parkTxt(cfg, i.parking)])
  const soc = String(i.x.society ?? "")
  const name = titleLine(cfg, i)
  const type = typeLabel(cfg, i)

  return (
    <>
      <header className="flex items-center border-b border-divider px-4 py-3 md:px-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/greha-logo.svg" alt="Greha" className="h-6 w-auto" />
      </header>
      {!available && (
        <div role="status" className="bg-status-red-bg px-4 py-3 text-center type-small font-medium text-status-red-text">
          This property has been {i.listing === "Sale" ? "sold" : "rented"}. Here are some similar ones below.
        </div>
      )}
      <main className="mx-auto w-full max-w-[1100px] pb-16 md:px-8 md:pt-8">
        <div className="grid items-start gap-0 md:grid-cols-[minmax(0,1fr)_380px] md:gap-9">
          <div className="min-w-0 md:order-1">
            <div className="md:hidden"><PublicCover items={items} rounded={false} pillClass="bottom-9" /></div>
            <div className="relative -mt-[22px] rounded-t-[22px] bg-white px-4 pt-5 md:mt-0 md:rounded-none md:px-0 md:pt-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="type-title text-text-primary">{name}</h1>
                <StatusPill cfg={cfg} mod="inv" id={i.status} listing={i.listing} />
              </div>
              <p className="mt-1 text-[13.5px] text-text-tertiary">{[type, locLabel(cfg, i.locality), soc].filter(Boolean).join(" · ")}</p>
              <div className="mt-3.5 mb-6 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <b className="text-2xl font-semibold tracking-tight text-text-primary">{money(i)}</b>
                <span className="type-small text-text-tertiary">{i.listing === "Sale" ? "For sale" : "For rent"}</span>
                {perUnit > 0 && <span className="type-small text-text-tertiary">· ₹{perUnit.toLocaleString("en-IN")} per {areaUnitText(i.areaUnit)}</span>}
                {negotiable && <span className="rounded-full bg-surface-soft px-2.5 py-0.5 type-tiny font-medium text-text-secondary">Negotiable</span>}
              </div>

              {D.about && <Section title="About this property"><p className="max-w-[62ch] text-sm leading-relaxed text-text-secondary">{D.about}</p></Section>}
              {facts.length > 0 && <Section title="At a glance"><TileGrid>{facts.map(([ic, t]) => <GlanceTile key={t} icon={ic}>{t}</GlanceTile>)}</TileGrid></Section>}
              {D.G.loc.length > 0 && <Section title="Location"><Tiles tiles={D.G.loc} /></Section>}
              {D.G.price.length > 0 && <Section title={i.listing === "Sale" ? "Price and availability" : "Rent and availability"}><Tiles tiles={D.G.price} /></Section>}
              {D.G.prop.length > 0 && <Section title="Property details"><Tiles tiles={D.G.prop} /></Section>}
              {D.G.size.length > 0 && <Section title="Size and floor"><Tiles tiles={D.G.size} /></Section>}
              {D.chips.length > 0 && (
                <Section title="Features and amenities">
                  {D.chips.map((c) => (
                    <div key={c.label} className="mt-4 first:mt-0">
                      <div className="mb-2 type-small font-semibold text-text-secondary">{c.label}</div>
                      <div className="flex flex-wrap gap-2">
                        {c.items.map((x) => <span key={x} className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-3 py-1.5 type-small text-text-secondary"><Check className="size-3.5 text-brand-purple" />{x}</span>)}
                      </div>
                    </div>
                  ))}
                </Section>
              )}
            </div>
          </div>
          <aside className="px-4 md:order-2 md:sticky md:top-5 md:px-0">
            <div className="hidden md:block"><PublicCover items={items} /></div>
            {available && (
              <div className="mt-2 rounded-card border border-divider bg-white p-5 md:mt-5">
                <h2 className="mb-1 type-section text-text-primary">Request a visit</h2>
                <p className="mb-4 type-small text-text-tertiary">Leave your name and mobile number and we will call you to arrange a visit.</p>
                <VisitForm slug={i.slug ?? ""} />
              </div>
            )}
          </aside>
        </div>

        <PublicGallery items={items} name={name} type={type} />

        {similar.length > 0 && (
          <section className="mt-10 px-4 md:px-0">
            <h2 className="mb-3.5 text-[17px] font-semibold tracking-tight text-text-primary">{available ? "Similar properties" : "Available now"}</h2>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {similar.map((s) => <SimilarCard key={s.id} p={s} slug={s.slug ?? ""} cfg={cfg} />)}
            </div>
          </section>
        )}
      </main>
    </>
  )
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense>
      <Content params={params} />
    </Suspense>
  )
}
