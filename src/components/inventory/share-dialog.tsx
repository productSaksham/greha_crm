"use client"

import { useState } from "react"
import { toast } from "sonner"
import { useStore } from "@/lib/store"
import { galItems, propName, typeLabel } from "@/lib/inventory"
import { buildShareLines, buildShareText, shareLink, whatsAppHref } from "@/lib/share"
import { Button } from "@/components/ui/button"
import { Modal } from "@/components/common/modal"

// Turns the cover photo into a file of the wanted type, about 1200px wide
async function photoFile(url: string, type: "image/jpeg" | "image/png"): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(await (await fetch(url)).blob())
    const sc = Math.min(1, 1200 / bmp.width)
    const c = document.createElement("canvas")
    c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc)
    const g = c.getContext("2d")
    if (!g) return null
    if (type === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height) }
    g.drawImage(bmp, 0, 0, c.width, c.height)
    return await new Promise((res) => c.toBlob(res, type, 0.85))
  } catch { return null }
}

// Prepares both photo files once per photo, while the window is open
const cache = new Map<string, Promise<{ jpeg: Blob | null; png: Blob | null }>>()
function usePrepared(url?: string) {
  if (!url) return null
  if (!cache.has(url)) cache.set(url, (async () => ({ jpeg: await photoFile(url, "image/jpeg"), png: await photoFile(url, "image/png") }))())
  return cache.get(url) ?? null
}

// Only phones and tablets use the share sheet. A Mac also offers one, but it has no WhatsApp in it.
const isTouchDevice = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches

const isMac = () => typeof navigator !== "undefined" && /Mac/i.test(navigator.platform)

// "Share on WhatsApp": shows the message as it will look, then opens WhatsApp
export function ShareDialog({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const { data } = useStore()
  const i = data.inv.find((x) => x.id === id)
  return (
    <Modal open={open && !!i} onClose={onClose} title="Share on WhatsApp" sub={i ? `${propName(data.cfg, i)} · ${typeLabel(data.cfg, i)}` : ""}>
      {i && <ShareBody id={id} onClose={onClose} />}
    </Modal>
  )
}

function ShareBody({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useStore()
  const cfg = data.cfg
  const i = data.inv.find((x) => x.id === id)!
  const cover = galItems(cfg, i)[0]
  const coverUrl = cover?.url
  const text = buildShareText(cfg, i)
  const link = shareLink(i)
  const [busy, setBusy] = useState(false)
  // The photo is prepared while the window is open, so the button reacts at once
  const prep = usePrepared(coverUrl)

  const openChat = () => window.open(whatsAppHref(text), "_blank", "noopener,noreferrer")

  const send = async () => {
    setBusy(true)
    try {
      // No photo: just open WhatsApp with the text
      if (!coverUrl) { openChat(); onClose(); return }
      const { jpeg, png } = (await prep) ?? { jpeg: null, png: null }
      // Phone or tablet: the share sheet sends photo and text together
      if (jpeg) {
        const file = new File([jpeg], "property.jpg", { type: "image/jpeg" })
        if (isTouchDevice() && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], text }); onClose() }
          catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) toast.error("Could not open the share sheet.") }
          return
        }
      }
      // Computer, with a link in the message: WhatsApp shows the photo from the link by itself
      if (link) { openChat(); onClose(); return }
      // Computer, link not ready yet: copy the photo first (this tab must still be in front), then open WhatsApp
      let copied = false
      try {
        if (png && typeof ClipboardItem !== "undefined") { await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]); copied = true }
      } catch { copied = false }
      openChat()
      if (copied) toast.success(`Photo copied. In the chat, press ${isMac() ? "Cmd" : "Ctrl"}+V to attach it.`)
      else toast.error("Could not copy the photo. Save it from the property page and attach it.")
      onClose()
    } finally { setBusy(false) }
  }

  return (
    <>
      <div className="rounded-card bg-surface-soft p-4">
        <div className="max-w-[300px] rounded-[4px_14px_14px_14px] bg-white p-2.5 shadow-sm">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover.url} alt="Cover photo" className="mb-2 aspect-[3/2] w-full rounded-[10px] bg-surface-soft object-cover" />
          )}
          <div className="grid gap-0.5 px-1 pb-1 text-[13.5px] leading-snug text-text-secondary">
            {buildShareLines(cfg, i).map((l) => <div key={l}>{l}</div>)}
            {link && (
              <>
                <div className="mt-2">Photos and full details:</div>
                <div className="break-all text-link">{link}</div>
              </>
            )}
          </div>
        </div>
      </div>
      <p className="type-tiny text-text-tertiary">
        On a phone, the photo is sent together with this message. On a computer, WhatsApp shows the photo above the link by itself, so there is nothing to attach.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={send} disabled={busy}>Open WhatsApp</Button>
      </div>
    </>
  )
}
