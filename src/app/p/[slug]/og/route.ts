import sharp, { type Sharp } from "sharp"
import { galItems, titleOf } from "@/lib/inventory"
import { locLabel } from "@/lib/fields"
import { loadPublicProperty } from "@/lib/public/property"

// The preview picture WhatsApp shows above the link: the cover photo, 1200x630, a small JPEG
async function jpeg(img: Sharp) {
  for (const q of [80, 70, 60, 50, 40]) {
    const out = await img.clone().jpeg({ quality: q, mozjpeg: true }).toBuffer()
    if (out.length < 300_000 || q === 40) return out
  }
  return img.jpeg().toBuffer()
}

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const p = await loadPublicProperty(slug)
  if (!p) return new Response("Not found", { status: 404 })
  const cover = galItems(p.cfg, p.prop)[0]
  let base: Sharp | null = null
  if (cover) {
    try {
      const res = await fetch(cover.url)
      if (res.ok) base = sharp(Buffer.from(await res.arrayBuffer())).rotate().resize(1200, 630, { fit: "cover" })
    } catch { base = null }
  }
  // No photo: a plain card with the name, so the link still looks tidy
  if (!base) {
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#220135"/><text x="80" y="300" font-family="Arial, sans-serif" font-size="64" font-weight="700" fill="#fff">${esc(titleOf(p.cfg, p.prop))}</text><text x="80" y="380" font-family="Arial, sans-serif" font-size="40" fill="#EB493A">${esc(locLabel(p.cfg, p.prop.locality))}</text></svg>`
    base = sharp(Buffer.from(svg))
  }
  const body = await jpeg(base)
  return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=3600" } })
}
