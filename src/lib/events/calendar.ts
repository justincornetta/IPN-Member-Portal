import type { EventRecord } from "./types"

export type CalendarEvent = Pick<
  EventRecord,
  | "id"
  | "title"
  | "starts_at"
  | "ends_at"
  | "summary"
  | "description"
  | "join_url"
  | "location_label"
  | "location_details"
> & {
  /** The member portal page for this event, where the join button lives. */
  url?: string | null
}

function toUtcCalendarStamp(value: string): string {
  return new Date(value)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")
}

// RFC 5545: content lines longer than 75 octets continue on a line that
// starts with a space. Apple and Outlook reject some unfolded long lines.
function foldIcsLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ""
  for (const character of line) {
    const limit = parts.length ? 74 : 75
    if (encoder.encode(current + character).length > limit) {
      parts.push(current)
      current = character
    } else {
      current += character
    }
  }
  parts.push(current)
  return parts.join("\r\n ")
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
}

export function formatEventDateTime(
  startsAt: string,
  endsAt: string | null,
  timezone: string,
): string {
  const start = new Date(startsAt)
  const end = endsAt ? new Date(endsAt) : null

  const date = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: timezone,
  }).format(start)

  const startTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: end ? undefined : "short",
    timeZone: timezone,
  }).format(start)

  if (!end) return `${date} at ${startTime}`

  const endDate = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: timezone,
  }).format(end)

  const endTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: timezone,
  }).format(end)

  if (date !== endDate) return `${date}, ${startTime} - ${endDate}, ${endTime}`

  return `${date}, ${startTime} - ${endTime}`
}

export function registrationBand(count: number): string | null {
  if (count < 10) return null
  return `${Math.floor(count / 10) * 10}+ going`
}

export function canJoinEvent(startsAt: string, _timezone: string, now = new Date()): boolean {
  const startsAtMs = new Date(startsAt).getTime()
  if (Number.isNaN(startsAtMs)) return false
  return now.getTime() >= startsAtMs - 24 * 60 * 60 * 1000
}

export function buildCalendarDescription(event: CalendarEvent): string {
  const parts = [
    event.summary,
    event.description && event.description !== event.summary ? event.description : null,
    event.url
      ? `Join from the IPN member portal: ${event.url}`
      : "You can join from the link in your email or through the IPN member portal.",
  ]

  if (event.join_url) parts.push(`Join link: ${event.join_url}`)

  return parts.filter(Boolean).join("\n\n")
}

export function buildGoogleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${toUtcCalendarStamp(event.starts_at)}/${toUtcCalendarStamp(
      event.ends_at ?? event.starts_at,
    )}`,
    details: buildCalendarDescription(event),
    location: event.location_label ?? event.location_details ?? "Online",
  })

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function buildOutlookCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.title,
    startdt: new Date(event.starts_at).toISOString(),
    enddt: new Date(event.ends_at ?? event.starts_at).toISOString(),
    body: buildCalendarDescription(event),
    location: event.location_label ?? event.location_details ?? "Online",
  })

  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`
}

export function buildIcsContent(event: CalendarEvent): string {
  const description = buildCalendarDescription(event)
  const location = event.location_label ?? event.location_details ?? "Online"

  // Calendar apps show their own alerts 1 day and 1 hour before, matching the
  // portal's reminder emails, so members are reminded even if email is missed.
  const alarm = (trigger: string, text: string) => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(text)}`,
    `TRIGGER:${trigger}`,
    "END:VALARM",
  ]

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IPN//Member Portal//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@members.intercollegiatepsychedelics.net`,
    `DTSTAMP:${toUtcCalendarStamp(new Date().toISOString())}`,
    `DTSTART:${toUtcCalendarStamp(event.starts_at)}`,
    `DTEND:${toUtcCalendarStamp(event.ends_at ?? event.starts_at)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    ...(event.url ? [`URL:${event.url}`] : []),
    ...alarm("-P1D", `Tomorrow: ${event.title}`),
    ...alarm("-PT1H", `Starting in 1 hour: ${event.title}`),
    "END:VEVENT",
    "END:VCALENDAR",
  ].map(foldIcsLine).join("\r\n")
}
