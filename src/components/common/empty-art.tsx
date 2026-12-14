// Light grey line illustrations for empty screens. Colours come from the design tokens.
const LINE = "fill-none stroke-field stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round]"
const SOFT = "fill-surface-soft stroke-field stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round]"
const DOT = "fill-field"

export type Art = "property" | "lead" | "loan"

function Property() {
  return (
    <>
      <ellipse cx="80" cy="112" rx="56" ry="6" className={DOT} opacity=".5" />
      <rect x="30" y="38" width="46" height="72" rx="4" className={SOFT} />
      <path d="M42 54h8M56 54h8M42 70h8M56 70h8M42 86h8M56 86h8" className={LINE} />
      <path d="M76 110V72l22-18 22 18v38" className={SOFT} />
      <path d="M92 110V92h12v18" className={LINE} />
      <path d="M20 110h120" className={LINE} />
    </>
  )
}

function Lead() {
  return (
    <>
      <ellipse cx="80" cy="112" rx="56" ry="6" className={DOT} opacity=".5" />
      <circle cx="58" cy="52" r="14" className={SOFT} />
      <path d="M32 106c0-16 11-26 26-26s26 10 26 26" className={SOFT} />
      <rect x="92" y="28" width="46" height="32" rx="8" className={SOFT} />
      <path d="M106 60v10l10-10" className={SOFT} />
      <path d="M102 40h26M102 49h16" className={LINE} />
    </>
  )
}

function Loan() {
  return (
    <>
      <ellipse cx="80" cy="112" rx="56" ry="6" className={DOT} opacity=".5" />
      <rect x="40" y="20" width="62" height="86" rx="6" className={SOFT} />
      <path d="M52 40h38M52 54h38M52 68h24" className={LINE} />
      <circle cx="108" cy="84" r="20" className={SOFT} />
      <path d="M100 76h16M100 83h16M104 76c8 0 8 12 0 12l10 10" className={LINE} />
    </>
  )
}

export function EmptyArt({ art }: { art: Art }) {
  return (
    <svg viewBox="0 0 160 120" className="mx-auto mb-4 h-[104px] w-[140px]" aria-hidden="true">
      {art === "property" ? <Property /> : art === "lead" ? <Lead /> : <Loan />}
    </svg>
  )
}
