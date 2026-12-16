"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { useStore } from "@/lib/store"
import { resyncWebsitePhotos } from "@/lib/db/actions"

// Quietly makes sure every property's website photos exist. Runs once when the owner opens the
// dashboard (it skips photos already copied). New and edited properties are copied when saved.
export function AutoWebsiteSync() {
  const { role } = useStore()
  useEffect(() => {
    if (role !== "owner" || sessionStorage.getItem("greha-web-sync")) return
    sessionStorage.setItem("greha-web-sync", "1")
    resyncWebsitePhotos().then((r) => {
      if (!r.ok) { sessionStorage.removeItem("greha-web-sync"); toast.error("Website photos: " + r.error) }
    })
  }, [role])
  return null
}
