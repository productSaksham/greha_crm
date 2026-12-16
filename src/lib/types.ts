import type { StatusHue } from "@/lib/status-hues"

export type Module = "inv" | "lead" | "loan"
export type Category = "Residential" | "Commercial"
export type Listing = "Sale" | "Rent"
export type Intent = "Buy" | "Rent in"
export type Role = "owner" | "staff"

export type FieldType =
  | "text" | "longtext" | "number" | "date" | "select" | "chips"
  | "multi" | "yesno" | "phone" | "pin" | "floors"

// A value stored in a custom field
export type Val = string | number | boolean | string[]

export interface Option {
  id: string
  label: string
  short?: string
  for?: Category
  archived?: boolean
  hue?: StatusHue
  lock?: boolean
  closed?: boolean
  custom?: boolean
  kind?: "bed" | "bath"
}

export interface Field {
  id: string
  label: string
  label2?: string // label used for rent
  type: FieldType
  core?: boolean
  lock?: boolean
  req?: boolean
  cat?: Category
  listing?: Listing
  forTypes?: string[]
  notTypes?: string[]
  section?: string
  hint?: string
  opts?: Option[]
  src?: "loc" | "invstatus"
  addOpts?: boolean
  catOpts?: boolean
  table?: boolean
  filter?: boolean
  pub?: boolean
  lockPub?: boolean
  th?: string
  def?: string
  hidden?: boolean
  edit?: boolean
  errName?: string
}

export interface ModuleConfig {
  statuses: Option[]
  fields: Field[]
}

export interface Config {
  loc: Option[]
  inv: ModuleConfig & { spots: Record<Category, Option[]> }
  lead: ModuleConfig
  loan: ModuleConfig
}

export interface FloorLayout { layout: string; baths: number }

export interface LogEntry {
  id: string
  date: string
  // Exact date and time of the change (for the status history)
  at?: string
  type: "remark" | "status"
  from?: string
  to?: string
  remark: string
  amount: number
}
export interface StageFile { name: string; type: "image" | "pdf"; url: string }
export interface Stage {
  id: string
  date: string
  title: string
  desc: string
  files: StageFile[]
}

export interface Inventory {
  id: string
  cat: Category
  listing: Listing
  type: string
  bhk: number | null
  baths: number | null
  floor: number | null
  tf: number | null
  hf?: number | null
  floors?: FloorLayout[] | null
  area: number | null
  areaUnit: string
  furn: string | null
  parking: number | null
  locality: string
  price: number | null
  owner: string
  phone: string
  status: string
  added: string
  // Short random code for the public link. Made by the database, so it is empty until the first save.
  slug?: string
  avail?: string
  availFrom?: string
  photos: Record<string, string>
  extra: string[]
  cover: string
  x: Record<string, Val>
  // Shown on the public website (only the owner can change it)
  showOnWeb?: boolean
  // "Published on website" and "Removed from website" lines
  webLog?: LogEntry[]
}

export interface LeadReq {
  bhks: number[]
  types: string[]
  minArea: number
  areaUnit: string
  bMin: number
  bMax: number
  locs: string[]
  floorPref: string
  parking: boolean
}

// Money and dates of a lead's deal. All typed in by hand.
export interface LeadDeal {
  commissionFrom: "" | "Buyer" | "Seller" | "Both"
  buyer: number | null
  seller: number | null
  value: number | null
  registryDate: string
  received: number | null
  receivedDate: string
  mode: string
}
export const blankDeal = (): LeadDeal => ({ commissionFrom: "", buyer: null, seller: null, value: null, registryDate: "", received: null, receivedDate: "", mode: "" })

export type DocStage = "Confirmed" | "Registry done" | "Disbursed" | "Commission received" | "Added later"
export interface LeadDoc {
  id: string
  title: string
  stage: DocStage
  // Day it was added
  date: string
  name: string
  type: "image" | "pdf"
  size: number
  // A signed link when stored, a data: link while it is new
  url: string
}

// Money on a loan lead
export interface LoanDeal {
  disbursed: number | null
  disbursedDate: string
  commission: number | null
  received: number | null
  receivedDate: string
  mode: string
}
export const blankLoanDeal = (): LoanDeal => ({ disbursed: null, disbursedDate: "", commission: null, received: null, receivedDate: "", mode: "" })

export interface Lead {
  id: string
  name: string
  phone: string
  cat: Category
  intent: Intent
  req: LeadReq
  status: string
  added: string
  follow?: string
  notes: string
  short: string[]
  x: Record<string, Val>
  log: LogEntry[]
  stages: Stage[]
  deal: LeadDeal
  lostReason: string
  lostNote: string
  docs: LeadDoc[]
}

export interface Loan {
  id: string
  name: string
  phone: string
  loanType: string
  amount: number | null
  employment: string
  income: number | null
  pincode: string
  location: string
  status: string
  notes: string
  added: string
  x: Record<string, Val>
  log: LogEntry[]
  stages: Stage[]
  deal: LoanDeal
  docs: LeadDoc[]
}

export interface AppData {
  cfg: Config
  inv: Inventory[]
  leads: Lead[]
  loans: Loan[]
}
