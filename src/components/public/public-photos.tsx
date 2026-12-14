"use client"

import { PhotoCover } from "@/components/inventory/photo-cover"
import { PhotoGalleryPage, usePhotosUrl, type GalleryItem } from "@/components/inventory/photo-gallery"

// The cover photo of the public page. The page has one on phones and one on computers.
export function PublicCover({ items, rounded = true, pillClass }: { items: GalleryItem[]; rounded?: boolean; pillClass?: string }) {
  const photos = usePhotosUrl()
  return <PhotoCover items={items} onOpen={() => photos.open("1", 0)} rounded={rounded} pillClass={pillClass} empty="block" />
}

// The full-screen photos page. Only ONE of these is on the page.
export function PublicGallery({ items, name, type }: { items: GalleryItem[]; name: string; type: string }) {
  const photos = usePhotosUrl()
  if (photos.key !== "1" || !items.length) return null
  return <PhotoGalleryPage items={items} index={photos.index} name={name} type={type} onIndex={(n) => photos.setIndex("1", n)} onClose={photos.close} />
}
