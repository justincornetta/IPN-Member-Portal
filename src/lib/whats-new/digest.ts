/**
 * Builds "What's new since your last sign-in". Pure: the loader fetches the
 * rows, this decides what counts as new and sums it up per category, with
 * one link to where each category lives.
 */

export type WhatsNewSectionKey = "events" | "conferences" | "resources" | "bulletin" | "community" | "portal"

export type WhatsNewLink = { label: string; href: string }

export type WhatsNewSection = {
  key: WhatsNewSectionKey
  title: string
  count: number
  /** One plain line, such as "3 new events and 1 recording". */
  summary: string
  /** Where this category lives, such as "All events". */
  more: WhatsNewLink | null
}

export type WhatsNewDigest = {
  since: string
  /** Everything new since `since`. */
  total: number
  sections: WhatsNewSection[]
}

type Meetup = { id: string; startsAt: string; addedAt?: string | null }
type Discount = { id: string; addedAt?: string | null }

export type WhatsNewInput = {
  since: string
  now: string
  events: { starts_at: string; created_at: string | null }[]
  /** Recordings published since `since`. */
  recordingCount: number
  conferences: {
    ends_at: string
    created_at: string | null
    meetups: Meetup[] | null
    discounts: Discount[] | null
  }[]
  resources: { resource_type: string; published_at: string | null; created_at?: string | null }[]
  /** Bulletin posts by other members, approved since `since`. */
  bulletinCount?: number
  /** Requests waiting on the member, old and new. */
  requests: { created_at: string | null }[]
  /** Requests the member sent that were accepted since `since`. */
  acceptedCount: number
  newMemberCount: number
  portalUpdates: { id: string; date: string; title: string; summary: string }[]
}

const time = (value: string | null | undefined) => {
  const parsed = value ? Date.parse(value) : NaN
  return Number.isFinite(parsed) ? parsed : NaN
}

const isAfter = (value: string | null | undefined, since: number) => {
  const at = time(value)
  return Number.isFinite(at) && at > since
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/** "A, B and C". */
export function joinParts(parts: string[]) {
  if (parts.length <= 1) return parts.join("")
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
}

/** Counts per kind, in order, with "new" on the first: "3 new events and 1 recording". */
function summarize(counts: [number, string, string][]) {
  return joinParts(
    counts
      .filter(([count]) => count > 0)
      .map(([count, one, many], index) => plural(count, `${index ? "" : "new "}${one}`, `${index ? "" : "new "}${many}`)),
  )
}

function eventsSection(input: WhatsNewInput, since: number, now: number): WhatsNewSection | null {
  const events = input.events.filter((event) => isAfter(event.created_at, since) && time(event.starts_at) > now).length
  const recordings = input.recordingCount
  if (!events && !recordings) return null
  return {
    key: "events",
    title: "Events",
    count: events + recordings,
    summary: summarize([
      [events, "event", "events"],
      [recordings, "recording", "recordings"],
    ]),
    more: events
      ? { label: "All events", href: "/dashboard/events" }
      : { label: "All recordings", href: "/dashboard/events?tab=recordings" },
  }
}

function conferencesSection(input: WhatsNewInput, since: number, now: number): WhatsNewSection | null {
  let conferences = 0
  let meetups = 0
  let discounts = 0
  for (const conference of input.conferences) {
    if (time(conference.ends_at) < now) continue
    if (isAfter(conference.created_at, since)) {
      conferences++
      continue
    }
    meetups += (conference.meetups ?? []).filter((meetup) => isAfter(meetup.addedAt, since) && time(meetup.startsAt) >= now).length
    discounts += (conference.discounts ?? []).filter((discount) => isAfter(discount.addedAt, since)).length
  }
  const count = conferences + meetups + discounts
  if (!count) return null
  return {
    key: "conferences",
    title: "Conferences",
    count,
    summary: summarize([
      [conferences, "conference", "conferences"],
      [meetups, "IPN meetup", "IPN meetups"],
      [discounts, "discount", "discounts"],
    ]),
    more: { label: "All conferences", href: "/dashboard/conferences" },
  }
}

const RESOURCE_KINDS: [type: string, one: string, many: string][] = [
  ["newsletter", "newsletter", "newsletters"],
  ["blog_post", "blog post", "blog posts"],
  ["affiliate_benefit", "member discount", "member discounts"],
  ["partner", "partner", "partners"],
]

function resourcesSection(input: WhatsNewInput, since: number): WhatsNewSection | null {
  const fresh = input.resources.filter((resource) => isAfter(resource.published_at ?? resource.created_at, since))
  const counts = RESOURCE_KINDS.map(([type, one, many]): [number, string, string] => [
    fresh.filter((resource) => resource.resource_type === type).length,
    one,
    many,
  ])
  const count = counts.reduce((sum, [n]) => sum + n, 0)
  if (!count) return null
  return {
    key: "resources",
    title: "Resources",
    count,
    summary: summarize(counts),
    more: { label: "All resources", href: "/dashboard/resources" },
  }
}

function bulletinSection(input: WhatsNewInput): WhatsNewSection | null {
  const count = input.bulletinCount ?? 0
  if (!count) return null
  return {
    key: "bulletin",
    title: "Bulletin",
    count,
    summary: plural(count, "new post from members", "new posts from members"),
    more: { label: "All posts", href: "/dashboard/bulletin" },
  }
}

function communitySection(input: WhatsNewInput, since: number): WhatsNewSection | null {
  const newRequests = input.requests.filter((request) => isAfter(request.created_at, since)).length
  const count = newRequests + input.acceptedCount + input.newMemberCount
  if (!count) return null
  return {
    key: "community",
    title: "Community",
    count,
    summary: joinParts(
      [
        newRequests ? plural(newRequests, "new connection request") : "",
        input.acceptedCount ? `${plural(input.acceptedCount, "request")} accepted` : "",
        input.newMemberCount ? plural(input.newMemberCount, "new member") : "",
      ].filter(Boolean),
    ),
    // Anything still waiting on the member comes first.
    more: input.requests.length
      ? { label: "Review requests", href: "/dashboard/directory?tab=connections" }
      : { label: "All members", href: "/dashboard/directory" },
  }
}

/** A bare day counts from midday UTC, so it reads as "that day" everywhere. */
const shippedAt = (date: string) => time(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00Z` : date)

function portalSection(input: WhatsNewInput, since: number, now: number): WhatsNewSection | null {
  const seen = new Set<string>()
  const updates = input.portalUpdates
    .filter((update) => shippedAt(update.date) > since && time(update.date.length === 10 ? `${update.date}T00:00:00Z` : update.date) <= now)
    .sort((a, b) => shippedAt(b.date) - shippedAt(a.date))
    .filter((update) => {
      const key = update.title.trim().toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  if (!updates.length) return null
  return {
    key: "portal",
    title: "New portal features",
    count: updates.length,
    summary: joinParts(updates.map((update) => update.title)),
    // The features live across the portal, so there is no single page to link.
    more: null,
  }
}

export function buildWhatsNew(input: WhatsNewInput): WhatsNewDigest {
  const since = time(input.since)
  const now = time(input.now)
  const sections = [
    eventsSection(input, since, now),
    conferencesSection(input, since, now),
    resourcesSection(input, since),
    bulletinSection(input),
    communitySection(input, since),
    portalSection(input, since, now),
  ].filter((section): section is WhatsNewSection => section !== null)
  return { since: input.since, total: sections.reduce((sum, section) => sum + section.count, 0), sections }
}

/** The line in Home's greeting: "15 new updates from IPN since your last sign-in". */
export const updatesLine = (total: number) =>
  `${total === 1 ? "1 new update" : `${total} new updates`} from IPN since your last sign-in`
