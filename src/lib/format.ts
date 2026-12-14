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
