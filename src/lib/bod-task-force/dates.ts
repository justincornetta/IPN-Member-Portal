import type { Project } from "./types"

/** Fixed demo "today" so server and client render the same date math. */
export const DEMO_TODAY = "2026-12-02"

/** Launch strip and milestone window (days after DEMO_TODAY). */
export const LAUNCH_WINDOW_DAYS = 60

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return { y, m, d }
}

function toUtc(iso: string) {
  const { y, m, d } = parts(iso)
  return Date.UTC(y, m - 1, d)
}

export function isIsoDate(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function formatDate(iso: string | null | undefined) {
  if (!isIsoDate(iso)) return "TBD"
  const { y, m, d } = parts(iso)
  return `${MONTHS[m - 1]} ${d}, ${y}`
}

export function formatShortDate(iso: string | null | undefined) {
  if (!isIsoDate(iso)) return "TBD"
  const { m, d } = parts(iso)
  return `${MONTHS[m - 1]} ${d}`
}

export function formatMonthYear(iso: string) {
  const { y, m } = parts(iso)
  return `${MONTHS[m - 1]} ${y}`
}

export function daysFromToday(iso: string) {
  return Math.round((toUtc(iso) - toUtc(DEMO_TODAY)) / 86_400_000)
}

export function inLaunchWindow(iso: string) {
  const days = daysFromToday(iso)
  return days >= 0 && days <= LAUNCH_WINDOW_DAYS
}

export function isSlipped(project: Project) {
  const original = project.originalTarget.date
  const current = project.currentTarget.date
  return isIsoDate(original) && isIsoDate(current) && current > original
}

function pad(n: number) {
  return String(n).padStart(2, "0")
}

function lastDayOfMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export function monthIndex(name: string) {
  return MONTHS.findIndex((m) => name.toLowerCase().startsWith(m.toLowerCase()))
}

/** "Jan 2027" -> { label: "Jan 2027", date: "2027-01-31" } */
export function monthYearToTarget(month: string, year: number) {
  const m = monthIndex(month)
  if (m < 0) return null
  return {
    label: `${MONTHS[m]} ${year}`,
    date: `${year}-${pad(m + 1)}-${pad(lastDayOfMonth(year, m + 1))}`,
  }
}

/**
 * "Dec 15" -> 2026-12-15. Months earlier than the demo month roll into the
 * next year so "Jan 9" means Jan 9, 2027.
 */
export function monthDayToIso(month: string, day: number) {
  const m = monthIndex(month)
  if (m < 0 || day < 1 || day > 31) return null
  const today = parts(DEMO_TODAY)
  const year = m + 1 < today.m ? today.y + 1 : today.y
  const safeDay = Math.min(day, lastDayOfMonth(year, m + 1))
  return `${year}-${pad(m + 1)}-${pad(safeDay)}`
}
