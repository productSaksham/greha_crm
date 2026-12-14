// Small formatting helpers shared by every screen

export const ord = (n: number) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
export const has = (v: unknown): boolean => v !== null && v !== undefined && v !== ""
export const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "")

export const iso = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
export const todayDate = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
export const todayIso = () => iso(todayDate())
export const plusDays = (n: number) => { const d = todayDate(); d.setDate(d.getDate() + n); return iso(d) }
export const dateTxt = (d: string) =>
  new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })

export const rupees = (n: number) => "₹" + Number(n).toLocaleString("en-IN")
export const lakhTxt = (v: number) =>
  v >= 100 ? "₹" + (v / 100).toFixed(2).replace(/\.?0+$/, "") + " Cr" : "₹" + v + " L"

// Area units. 1 gaj is 9 sq ft.
const SQFT_PER_GAJ = 9
export const areaUnitText = (u?: string) => (u === "gaj" ? "gaj" : "sq ft")
export const areaInSqft = (n: number, u?: string) => (u === "gaj" ? n * SQFT_PER_GAJ : n)
const trim = (n: number) => String(Math.round(n * 10) / 10)

// Shows an area in both units, whichever one was typed: "900 sq ft · 100 gaj"
export function areaBoth(n: number, u?: string) {
  const sqft = areaInSqft(n, u)
  return `${trim(sqft)} sq ft · ${trim(sqft / SQFT_PER_GAJ)} gaj`
}
