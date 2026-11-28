export function formatConferenceDateRange(startsAt: string, endsAt: string, timezone: string) {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  // Compare calendar days in the conference's own time zone, not UTC, so a
  // late-evening end time never shifts the month or day.
  const parts = (value: Date) => {
    const formatted = new Intl.DateTimeFormat("en", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: timezone }).formatToParts(value)
    const part = (type: Intl.DateTimeFormatPartTypes) => formatted.find((item) => item.type === type)?.value ?? ""
    return { year: part("year"), month: part("month"), day: part("day") }
  }
  const startParts = parts(start)
  const endParts = parts(end)
  const sameYear = startParts.year === endParts.year
  const sameMonth = sameYear && startParts.month === endParts.month
  const sameDay = sameMonth && startParts.day === endParts.day

  const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: timezone })
  const dayOnly = new Intl.DateTimeFormat("en", { day: "numeric", timeZone: timezone })
  const year = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: timezone })

  if (sameDay) {
    return `${monthDay.format(start)}, ${year.format(start)}`
  }

  if (sameMonth) {
    return `${monthDay.format(start)}–${dayOnly.format(end)}, ${year.format(end)}`
  }

  if (!sameYear) {
    return `${monthDay.format(start)}, ${year.format(start)} – ${monthDay.format(end)}, ${year.format(end)}`
  }

  return `${monthDay.format(start)} – ${monthDay.format(end)}, ${year.format(end)}`
}

function meetupDateKey(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: timezone,
  }).formatToParts(value)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ""
  return `${part("year")}-${part("month")}-${part("day")}`
}

export function formatMeetupDateTime(startsAt: string, timezone: string, endsAt?: string | null) {
  const start = new Date(startsAt)
  const startFormatter = new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  })
  const formattedStart = startFormatter.format(start)
  if (!endsAt) return formattedStart

  const end = new Date(endsAt)
  if (Number.isNaN(end.getTime())) return formattedStart
  const sameDay = meetupDateKey(start, timezone) === meetupDateKey(end, timezone)
  const endFormatter = new Intl.DateTimeFormat("en", sameDay
    ? { hour: "numeric", minute: "2-digit", timeZone: timezone }
    : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: timezone })

  return `${formattedStart}–${endFormatter.format(end)}`
}
