import type { Config, Option, Field } from "./types"

const O = (a: string[]): Option[] => a.map((x) => ({ id: x, label: x }))
const bhkOpts = (): Option[] => [
  { id: "1", label: "1 BHK" }, { id: "2", label: "2 BHK" },
  { id: "3", label: "3 BHK" }, { id: "4", label: "4+ BHK" },
]
const typeOpts = (): Option[] => [
  { id: "Flat", label: "Flat / Apartment", short: "Flat", for: "Residential" },
  { id: "Builder floor", label: "Builder floor", for: "Residential" },
  { id: "House", label: "Independent house", short: "House", for: "Residential" },
  { id: "Shop", label: "Shop", for: "Commercial" },
]
const num = (s: string): Option[] => s.split(",").map((x) => ({ id: x, label: x }))

// Starting settings. The settings screens edit a copy of this.
export function defaultConfig(): Config {
  const inv: Field[] = [
    { id: "type", label: "Type", type: "chips", core: true, lock: true, req: true, section: "Property", opts: typeOpts(), addOpts: true, catOpts: true, filter: true, pub: true },
    { id: "bhk", label: "BHK", type: "chips", core: true, lock: true, req: true, cat: "Residential", notTypes: ["House"], section: "Property", opts: bhkOpts(), filter: true, pub: true },
    { id: "baths", label: "Bathrooms", type: "chips", core: true, lock: true, req: true, cat: "Residential", notTypes: ["House"], section: "Property", opts: [...num("1,2,3"), { id: "4", label: "4+" }], pub: true },
    { id: "locality", label: "Locality", type: "select", core: true, lock: true, req: true, section: "Location", src: "loc", table: true, filter: true, pub: true, th: "Locality" },
    { id: "society", label: "Society, building or street", type: "text", section: "Location", pub: true },
    { id: "landmark", label: "Landmark", type: "text", section: "Location", pub: true },
    { id: "area", label: "Area", type: "number", core: true, lock: true, req: true, section: "Size and floor", hint: "Carpet area for flats and shops, plot area for builder floors and houses.", table: true, pub: true, th: "Area" },
    { id: "areaUnit", label: "Area unit", type: "chips", core: true, lock: true, req: true, section: "Size and floor", def: "sqft", opts: [{ id: "sqft", label: "Sq ft" }, { id: "gaj", label: "Gaj" }], pub: true },
    { id: "floor", label: "Floor number (0 for ground)", type: "number", core: true, lock: true, req: true, forTypes: ["Flat", "Builder floor", "Shop"], section: "Size and floor", table: true, pub: true, th: "Floor" },
    { id: "tf", label: "Total floors in the building", type: "number", core: true, lock: true, req: true, forTypes: ["Flat", "Builder floor", "Shop"], section: "Size and floor", pub: true, th: "Total floors" },
    { id: "hf", label: "Number of floors in the house", type: "number", core: true, lock: true, req: true, forTypes: ["House"], hint: "Count the ground floor too. For example, ground plus two floors is 3.", section: "Property", pub: true, th: "Floors" },
    { id: "sameLayout", label: "Same layout on every floor?", type: "yesno", core: true, lock: true, req: true, forTypes: ["House"], section: "Property", def: "yes", pub: true },
    { id: "floorsLayout", label: "Layout of each floor", type: "floors", core: true, lock: true, req: true, forTypes: ["House"], section: "Property", opts: [{ id: "hall", label: "Hall / open space" }, ...bhkOpts()], pub: true },
    { id: "price", label: "Asking price (₹ lakh)", label2: "Monthly rent (₹ per month)", type: "number", core: true, lock: true, req: true, section: "Pricing", table: true, pub: true, th: "Price" },
    { id: "priceNeg", label: "Price negotiable", type: "yesno", section: "Pricing", pub: true },
    { id: "deposit", label: "Security deposit (₹)", type: "number", listing: "Rent", section: "Pricing", pub: true },
    { id: "maint", label: "Maintenance (₹ per month)", type: "number", listing: "Rent", section: "Pricing", pub: true },
    { id: "utilExcl", label: "Electricity and water charges excluded", type: "yesno", listing: "Rent", section: "Pricing", pub: true },
    { id: "avail", label: "Availability", type: "chips", core: true, lock: true, req: true, listing: "Sale", section: "Availability", opts: O(["Ready to move", "Under construction"]), pub: true },
    { id: "availFrom", label: "Available from", type: "date", core: true, lock: true, req: true, listing: "Rent", section: "Availability", pub: true },
    { id: "owner", label: "Owner name", type: "text", core: true, lock: true, req: true, section: "Owner", table: true, lockPub: true, th: "Owner" },
    { id: "phone", label: "Owner phone", type: "phone", core: true, lock: true, req: true, section: "Owner", lockPub: true, th: "Owner phone" },
    { id: "status", label: "Status", type: "chips", core: true, lock: true, edit: true, section: "Status", def: "Available", src: "invstatus", table: true, filter: true, lockPub: true, th: "Status" },
    { id: "furn", label: "Furnishing", type: "chips", core: true, cat: "Residential", section: "Rooms and layout", def: "Semi-furnished", opts: O(["Unfurnished", "Semi-furnished", "Fully furnished"]), addOpts: true, pub: true },
    { id: "balcony", label: "Balconies", type: "chips", cat: "Residential", section: "Rooms and layout", opts: [...num("0,1,2,3"), { id: "4", label: "More than 3" }], addOpts: true, pub: true },
    { id: "otherRooms", label: "Other rooms", type: "multi", cat: "Residential", section: "Rooms and layout", opts: O(["Pooja room", "Study room", "Servant room", "Store room"]), addOpts: true, pub: true },
    { id: "parking", label: "Parking", type: "chips", core: true, section: "Parking", def: "0", opts: [{ id: "0", label: "None" }, { id: "1", label: "1 car" }, { id: "2", label: "2+ cars" }], pub: true, th: "Parking" },
    { id: "facing", label: "Facing", type: "select", section: "Property details", opts: O(["East", "West", "North", "South"]), addOpts: true, pub: true },
    { id: "age", label: "Age of property", type: "chips", cat: "Residential", section: "Property details", opts: [{ id: "0-1", label: "0 to 1 years" }, { id: "1-3", label: "1 to 3 years" }, { id: "3-5", label: "3 to 5 years" }, { id: "5-10", label: "5 to 10 years" }, { id: "10+", label: "10+ years" }], addOpts: true, pub: true },
    { id: "ownership", label: "Ownership", type: "chips", listing: "Sale", section: "Property details", opts: O(["Freehold", "Leasehold", "Co-operative society", "Power of attorney"]), addOpts: true, pub: true },
    { id: "openSides", label: "Open sides", type: "chips", section: "Property details", opts: [...num("1,2,3"), { id: "4", label: "3+" }], addOpts: true, pub: true },
    { id: "powerBackup", label: "Power backup", type: "chips", section: "Property details", opts: O(["None", "Partial", "Full"]), addOpts: true, pub: true },
    { id: "features", label: "Property features", type: "multi", section: "Property details", opts: O(["Recently renovated", "Vaastu compliant", "High ceiling height", "False ceiling lighting"]), addOpts: true, pub: true },
    { id: "amenities", label: "Amenities", type: "multi", section: "Amenities", opts: O(["Lift(s)", "Security guard", "CCTV surveillance", "Club house", "Gated society"]), addOpts: true, pub: true },
    { id: "overlooking", label: "Overlooking", type: "multi", section: "Amenities", opts: O(["Pool", "Park", "Club", "Main road", "Others"]), addOpts: true, pub: true },
    { id: "tenants", label: "Preferred tenants", type: "multi", listing: "Rent", section: "Rent preferences", opts: O(["Family", "Single men", "Single women", "Company leasing", "Anyone"]), addOpts: true, pub: true },
    { id: "locatedIn", label: "Shop located in", type: "select", cat: "Commercial", section: "Shop details", opts: O(["Main market", "Main road", "Mall", "Residential colony"]), addOpts: true, pub: true },
    { id: "frontage", label: "Frontage width (ft)", type: "number", cat: "Commercial", section: "Shop details", pub: true },
    { id: "washroom", label: "Washroom", type: "yesno", cat: "Commercial", section: "Shop details", pub: true },
    { id: "about", label: "What makes it unique", type: "longtext", section: "About this property", hint: "For example, spacious rooms, well maintained, close to the market.", pub: true },
  ]
  return {
    loc: O(["Kanhaiya Nagar", "Tri Nagar", "Keshav Puram", "Shalimar Bagh", "Pitampura"]),
    inv: {
      statuses: [
        { id: "Available", label: "Available", lock: true, hue: "green" },
        { id: "Sold / Rented", label: "Sold / Rented", lock: true, hue: "red" },
      ],
      spots: {
        Residential: [
          { id: "r_front", label: "Building front or entrance" }, { id: "r_living", label: "Living room or hall" },
          { id: "r_kitchen", label: "Kitchen" }, { id: "bed", label: "Bedrooms", kind: "bed" },
          { id: "bath", label: "Bathrooms", kind: "bath" }, { id: "r_balcony", label: "Balcony" },
          { id: "r_parking", label: "Parking or outside area" },
        ],
        Commercial: [
          { id: "c_front", label: "Front or street view" }, { id: "c_entrance", label: "Entrance" },
          { id: "c_in1", label: "Inside, main area" }, { id: "c_in2", label: "Inside, second view" },
          { id: "c_wash", label: "Washroom" }, { id: "c_parking", label: "Parking or loading area" },
        ],
      },
      fields: inv,
    },
    loan: {
      statuses: [
        { id: "New", label: "New lead", lock: true, hue: "violet" },
        { id: "Contacted", label: "Contacted", hue: "blue" },
        { id: "Docs", label: "Documents collected", hue: "teal" },
        { id: "Login", label: "Logged in", hue: "amber" },
        { id: "Sanction", label: "Sanctioned", hue: "orange" },
        { id: "Disbursed", label: "Disbursed", hue: "green" },
        { id: "Commission", label: "Commission received", hue: "pink" },
        { id: "Lost", label: "Lost", lock: true, hue: "grey" },
      ],
      fields: [
        { id: "name", label: "Customer name", type: "text", core: true, lock: true, req: true, section: "Customer" },
        { id: "phone", label: "Mobile number", type: "phone", core: true, lock: true, req: true, section: "Customer" },
        { id: "loanType", label: "Loan type", type: "chips", core: true, lock: true, req: true, section: "Loan", opts: O(["Home loan", "Balance transfer", "Loan against property"]) },
        { id: "amount", label: "Loan amount (₹ lakh)", type: "number", core: true, lock: true, req: true, section: "Loan", table: true, th: "Loan amount" },
        { id: "employment", label: "Employment type", type: "chips", core: true, req: true, section: "Income", opts: O(["Salaried", "Self-employed"]), addOpts: true, table: true, filter: true, th: "Employment" },
        { id: "income", label: "Monthly income (₹)", type: "number", core: true, req: true, section: "Income", table: true, th: "Monthly income" },
        { id: "pincode", label: "Pincode", type: "pin", core: true, req: true, section: "Location", table: true, th: "Pincode" },
        { id: "location", label: "Location", type: "text", core: true, req: true, section: "Location", table: true, th: "Location" },
      ],
    },
    lead: {
      statuses: [
        { id: "New", label: "New", lock: true, hue: "violet" },
        { id: "Visited", label: "Property visited", hue: "teal" },
        { id: "Confirmed", label: "Confirmed", lock: true, hue: "green" },
        { id: "Registry", label: "Registry done", lock: true, hue: "pink" },
        { id: "Commission", label: "Commission received", lock: true, closed: true, hue: "blue" },
        { id: "Lost", label: "Lost", lock: true, closed: true, hue: "grey" },
      ],
      fields: [
        { id: "name", label: "Name", type: "text", core: true, lock: true, req: true, section: "Customer" },
        { id: "phone", label: "Phone", type: "phone", core: true, lock: true, req: true, section: "Customer" },
        { id: "bhks", label: "BHK", type: "multi", core: true, req: true, cat: "Residential", section: "Requirement", hint: "Pick one or more.", opts: bhkOpts() },
        { id: "types", label: "Type", type: "multi", core: true, req: true, section: "Requirement", hint: "Pick one or more.", opts: typeOpts(), addOpts: true, catOpts: true },
        { id: "minArea", label: "Minimum area", type: "number", core: true, req: true, section: "Requirement", hint: "The smallest area they will consider." },
        { id: "areaUnit", label: "Area unit", type: "chips", core: true, req: true, section: "Requirement", def: "sqft", opts: [{ id: "sqft", label: "Sq ft" }, { id: "gaj", label: "Gaj" }] },
        { id: "bMin", label: "From (₹ lakh)", label2: "From (₹ per month)", type: "number", core: true, req: true, errName: "minimum budget", section: "Budget" },
        { id: "bMax", label: "Up to (₹ lakh)", label2: "Up to (₹ per month)", type: "number", core: true, lock: true, req: true, section: "Budget", errName: "budget" },
        { id: "locs", label: "Localities", type: "multi", core: true, req: true, section: "Preferences", src: "loc", hint: "Pick one or more." },
        { id: "floorPref", label: "Floor", type: "chips", core: true, req: true, section: "Preferences", def: "Any", opts: [{ id: "Any", label: "Any" }, { id: "Ground", label: "Ground" }, { id: "1-3", label: "1st to 3rd" }, { id: "4+", label: "4th and above" }] },
        { id: "parking", label: "Parking", type: "chips", core: true, req: true, section: "Preferences", def: "no", opts: [{ id: "no", label: "Not needed" }, { id: "yes", label: "Needed" }] },
      ],
    },
  }
}
