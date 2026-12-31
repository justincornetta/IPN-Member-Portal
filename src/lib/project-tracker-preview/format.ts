const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/* Calendar dates are parsed by hand so a time zone can never shift the day. */
export function formatDate(date: string | null, withYear = true) {
  if (!date) return ""
  const [year, month, day] = date.split("-").map(Number)
  return `${MONTHS[month - 1]} ${day}${withYear ? `, ${year}` : ""}`
}

const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000)

export function daysBetween(from: string, to: string) {
  return dayNumber(to) - dayNumber(from)
}

/** Days the current target has moved past the original. 0 when on plan. */
export function slipDays(record: { originalTargetDate: string | null; targetDate: string | null }) {
  if (!record.originalTargetDate || !record.targetDate) return 0
  return Math.max(0, daysBetween(record.originalTargetDate, record.targetDate))
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
}

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export const oneLine = (text: string) => text.replace(/\s+/g, " ").trim()

export const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`

/** "Katarzyna (Kat) Hernas" becomes "Kat H." so owner cells stay on one line. */
export function shortName(name: string) {
  const nickname = name.match(/\(([^)]+)\)/)?.[1]
  const words = name.replace(/\([^)]*\)/g, "").split(/\s+/).filter(Boolean)
  return words.length > 1 ? `${nickname ?? words[0]} ${words[words.length - 1][0]}.` : name
}

export function initials(name: string) {
  const words = name.replace(/\([^)]*\)/g, "").split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase()
}
