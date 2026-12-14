import { redirect } from "next/navigation"

// The dashboard starts at Inventory
export default function Home() {
  redirect("/inventory")
}
