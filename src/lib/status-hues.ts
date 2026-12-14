// The 9 colours a status can have. Colours live in globals.css.
export const STATUS_HUES = [
  "grey",
  "blue",
  "green",
  "amber",
  "orange",
  "red",
  "violet",
  "teal",
  "pink",
] as const

export type StatusHue = (typeof STATUS_HUES)[number]
