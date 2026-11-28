/**
 * Builds "What's new since your last sign-in". Pure: the pages load the rows,
 * this decides what counts as new, sorts it into five sections and gives
 * every item one clear action.
 */

export type WhatsNewSectionKey = "events" | "conferences" | "resources" | "community" | "portal"

export type WhatsNewLink = { label: string; href: string }

export type WhatsNewItem = {
  id: string
  title: string
  meta?: string | null
  image?: string | null
  /** Short label above the title, such as "IPN meetup". */
  tag?: string | null
  cta?: WhatsNewLink | null
  /** A member, shown with a round photo. */
  person?: boolean
  /** Waiting on the member, such as a connection request. */
  waiting?: boolean
}

export type WhatsNewSection = {
  key: WhatsNewSectionKey
  title: string
  /** One plain line, such as "3 new events and 1 recording". */
  summary: string
  count: number
  items: WhatsNewItem[]
  /** Where the rest lives. */
  more?: WhatsNewLink | null
}

export type WhatsNewDigest = {
  since: string
  /** Everything new since `since`. */
  total: number
  sections: WhatsNewSection[]
}

type Person = {
  id: string
  first_name: string | null
  last_name: string | null
  avatar_url: string | null
  school?: string | null
  affiliation?: string | null
}

type Meetup = { id: string; title: string; startsAt: string; location?: string | null; addedAt?: string | null }
type Discount = { id: string; label: string; addedAt?: string | null }

export type WhatsNewInput = {
  since: string
  now: string
  events: {
    id: string
    slug: string
    title: string
    starts_at: string
    timezone: string | null
    location_label: string | null
    thumbnail_url: string | null
    created_at: string | null
  }[]
  registeredEventIds: string[]
  recordings: {
    id: string
    slug: string
    title: string
    event_type: string | null
    thumbnail_url: string | null
    recording_published_at: string | null
  }[]
  conferences: {
    id: string
    slug: string
    name: string
    starts_at: string
    ends_at: string
    timezone: string | null
    city: string | null
    state: string | null
    country: string | null
    cover_image_url: string | null
    created_at: string | null
    meetups: Meetup[] | null
    discounts: Discount[] | null
  }[]
  conferenceRsvpIds: string[]
  resources: {
    id: string
    slug: string
    resource_type: string
    title: string
    url: string
    image_url: string | null
    thumbnail_url: string | null
    published_at: string | null
    created_at?: string | null
  }[]
  /** Requests waiting on the member, old and new. */
  requests: { id: string; created_at: string | null; requester: Person }[]
  /** Requests the member sent that were accepted; `accepted_at` is when. */
  accepted: { id: string; accepted_at: string | null; person: Person }[]
  newMembers: (Person & { created_at: string | null })[]
  newMemberCount: number
  portalUpdates: { id: string; date: string; title: string; summary: string; href?: string; cta?: string }[]
}

/** How many items a section lists; its link covers the rest. */
export const ITEMS_PER_SECTION = 5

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

const fullName = (person: Person) => [person.first_name, person.last_name].filter(Boolean).join(" ").trim() || "A member"

const directoryLink = (person: Person) => `/dashboard/directory?q=${encodeURIComponent(fullName(person))}`

function whenLabel(startsAt: string, timezone: string | null) {
  const zone = timezone || "America/New_York"
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: zone,
      timeZoneName: "short",
    }).format(new Date(startsAt))
  } catch {
    return new Date(startsAt).toUTCString()
  }
}

function dayLabel(value: string, timezone: string | null) {
  try {
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: timezone || "America/New_York" }).format(new Date(value))
  } catch {
    return value.slice(0, 10)
  }
}

const place = (row: { city: string | null; state: string | null; country: string | null }) =>
  [row.city, row.country === "United States" ? row.state : row.country].filter(Boolean).join(", ")

function eventsSection(input: WhatsNewInput, since: number, now: number): WhatsNewSection | null {
  const registered = new Set(input.registeredEventIds)
  const events = input.events
    .filter((event) => isAfter(event.created_at, since) && time(event.starts_at) > now)
    .sort((a, b) => time(a.starts_at) - time(b.starts_at))
  const recordings = input.recordings
    .filter((recording) => isAfter(recording.recording_published_at, since))
    .sort((a, b) => time(b.recording_published_at) - time(a.recording_published_at))
  const count = events.length + recordings.length
  if (!count) return null
  return {
    key: "events",
    title: "Events",
    summary: summarize([
      [events.length, "event", "events"],
      [recordings.length, "recording", "recordings"],
    ]),
    count,
    more: { label: "All events", href: "/dashboard/events" },
    items: [
      ...events.map((event): WhatsNewItem => ({
        id: event.id,
        title: event.title,
        tag: "New event",
        meta: [whenLabel(event.starts_at, event.timezone), event.location_label].filter(Boolean).join(" · "),
        image: event.thumbnail_url,
        cta: registered.has(event.id)
          ? { label: "See event", href: `/dashboard/events/${event.slug}` }
          : { label: "RSVP", href: `/dashboard/events/${event.slug}` },
      })),
      ...recordings.map((recording): WhatsNewItem => ({
        id: recording.id,
        title: recording.title,
        tag: "Recording",
        meta: [recording.event_type, recording.recording_published_at ? `Added ${dayLabel(recording.recording_published_at, null)}` : null]
          .filter(Boolean)
          .join(" · "),
        image: recording.thumbnail_url,
        cta: { label: "Watch", href: `/dashboard/events/${recording.slug}` },
      })),
    ].slice(0, ITEMS_PER_SECTION),
  }
}

function conferencesSection(input: WhatsNewInput, since: number, now: number): WhatsNewSection | null {
  const going = new Set(input.conferenceRsvpIds)
  const items: WhatsNewItem[] = []
  let conferences = 0
  let meetups = 0
  let discounts = 0
  for (const conference of input.conferences) {
    if (time(conference.ends_at) < now) continue
    const href = `/dashboard/conferences/${conference.slug}`
    if (isAfter(conference.created_at, since)) {
      conferences++
      items.push({
        id: conference.id,
        title: conference.name,
        meta: [dayLabel(conference.starts_at, conference.timezone), place(conference)].filter(Boolean).join(" · "),
        image: conference.cover_image_url,
        tag: "Conference",
        cta: going.has(conference.id) ? { label: "Read more", href } : { label: "RSVP", href },
      })
      continue
    }
    for (const meetup of conference.meetups ?? []) {
      if (!isAfter(meetup.addedAt, since) || time(meetup.startsAt) < now) continue
      meetups++
      items.push({
        id: `${conference.id}:${meetup.id}`,
        title: meetup.title,
        meta: [conference.name, whenLabel(meetup.startsAt, conference.timezone)].join(" · "),
        image: conference.cover_image_url,
        tag: "IPN meetup",
        cta: { label: "RSVP", href: `${href}#ipn-meetups` },
      })
    }
    for (const discount of conference.discounts ?? []) {
      if (!isAfter(discount.addedAt, since)) continue
      discounts++
      items.push({
        id: `${conference.id}:${discount.id}`,
        title: discount.label,
        meta: conference.name,
        image: conference.cover_image_url,
        tag: "Discount",
        cta: { label: "Get discount", href },
      })
    }
  }
  if (!items.length) return null
  // Same order as the summary: new conferences, then meetups, then discounts.
  const rank: Record<string, number> = { Conference: 0, "IPN meetup": 1, Discount: 2 }
  items.sort((a, b) => rank[a.tag ?? ""] - rank[b.tag ?? ""])
  return {
    key: "conferences",
    title: "Conferences",
    summary: summarize([
      [conferences, "conference", "conferences"],
      [meetups, "IPN meetup", "IPN meetups"],
      [discounts, "discount", "discounts"],
    ]),
    count: items.length,
    more: { label: "All conferences", href: "/dashboard/conferences" },
    items: items.slice(0, ITEMS_PER_SECTION),
  }
}

const RESOURCE_KINDS: Record<string, { one: string; many: string; tag: string; cta: string; order: number }> = {
  newsletter: { one: "newsletter", many: "newsletters", tag: "Newsletter", cta: "Read", order: 0 },
  blog_post: { one: "blog post", many: "blog posts", tag: "Blog post", cta: "Read", order: 1 },
  affiliate_benefit: { one: "member discount", many: "member discounts", tag: "Member discount", cta: "See discount", order: 2 },
  partner: { one: "partner", many: "partners", tag: "Partner", cta: "See more", order: 3 },
}

function resourcesSection(input: WhatsNewInput, since: number): WhatsNewSection | null {
  const resources = input.resources
    .filter((resource) => RESOURCE_KINDS[resource.resource_type] && isAfter(resource.published_at ?? resource.created_at, since))
    .sort(
      (a, b) =>
        RESOURCE_KINDS[a.resource_type].order - RESOURCE_KINDS[b.resource_type].order ||
        time(b.published_at ?? b.created_at) - time(a.published_at ?? a.created_at),
    )
  if (!resources.length) return null
  const counts = Object.entries(RESOURCE_KINDS)
    .sort((a, b) => a[1].order - b[1].order)
    .map(([type, kind]): [number, string, string] => [
      resources.filter((resource) => resource.resource_type === type).length,
      kind.one,
      kind.many,
    ])
  return {
    key: "resources",
    title: "Resources",
    summary: summarize(counts),
    count: resources.length,
    more: { label: "All resources", href: "/dashboard/resources" },
    items: resources.slice(0, ITEMS_PER_SECTION).map((resource) => {
      const kind = RESOURCE_KINDS[resource.resource_type]
      return {
        id: resource.id,
        title: resource.title,
        tag: kind.tag,
        meta: resource.published_at ? dayLabel(resource.published_at, null) : null,
        image: resource.thumbnail_url || resource.image_url,
        // Newsletters live in Mailchimp; everything else has a page in the portal.
        cta: { label: kind.cta, href: resource.resource_type === "newsletter" ? resource.url : `/dashboard/resources/${resource.slug}` },
      }
    }),
  }
}

function communitySection(input: WhatsNewInput, since: number): WhatsNewSection | null {
  const newRequests = input.requests.filter((request) => isAfter(request.created_at, since)).length
  const accepted = input.accepted.filter((entry) => isAfter(entry.accepted_at, since))
  const members = input.newMembers.filter((member) => isAfter(member.created_at, since))
  const memberCount = Math.max(members.length, input.newMemberCount)
  const count = newRequests + accepted.length + memberCount
  // Requests already waiting still lead the section, but only new ones count as news.
  if (!count && !input.requests.length) return null

  const requestItems = input.requests.map(({ id, requester }): WhatsNewItem => ({
    id,
    title: fullName(requester),
    tag: "Wants to connect",
    meta: requester.school || requester.affiliation || null,
    image: requester.avatar_url,
    person: true,
    waiting: true,
    cta: { label: "Review", href: "/dashboard/directory?tab=connections" },
  }))
  const acceptedItems = accepted.map(({ id, person }): WhatsNewItem => ({
    id,
    title: fullName(person),
    tag: "Accepted your request",
    meta: person.school || person.affiliation || null,
    image: person.avatar_url,
    person: true,
    cta: { label: "See contact", href: "/dashboard/directory?tab=connections" },
  }))
  const memberItems = members.map((member): WhatsNewItem => ({
    id: member.id,
    title: fullName(member),
    tag: "New member",
    meta: member.school || member.affiliation || null,
    image: member.avatar_url,
    person: true,
    cta: { label: "Connect", href: directoryLink(member) },
  }))
  // Requests always show; the rest share the remaining room.
  const room = Math.max(ITEMS_PER_SECTION - requestItems.length, 3)
  return {
    key: "community",
    title: "Community",
    summary:
      joinParts([
        input.requests.length ? plural(input.requests.length, "connection request") : "",
        accepted.length ? `${plural(accepted.length, "request")} accepted` : "",
        memberCount ? `${plural(memberCount, "new member")} joined` : "",
      ].filter(Boolean)),
    count,
    more: { label: "All members", href: "/dashboard/directory" },
    items: [...requestItems, ...[...acceptedItems, ...memberItems].slice(0, room)],
  }
}

function portalSection(input: WhatsNewInput, since: number, now: number): WhatsNewSection | null {
  const updates = input.portalUpdates
    .filter((update) => time(`${update.date}T12:00:00Z`) > since && time(`${update.date}T00:00:00Z`) <= now)
    .sort((a, b) => b.date.localeCompare(a.date))
  if (!updates.length) return null
  return {
    key: "portal",
    title: "New portal features",
    summary: `${plural(updates.length, "change")} since you last signed in`,
    count: updates.length,
    items: updates.slice(0, ITEMS_PER_SECTION).map((update) => ({
      id: update.id,
      title: update.title,
      tag: dayLabel(`${update.date}T12:00:00Z`, "UTC"),
      meta: update.summary,
      cta: update.href ? { label: update.cta ?? "Take a look", href: update.href } : null,
    })),
  }
}

export function buildWhatsNew(input: WhatsNewInput): WhatsNewDigest {
  const since = time(input.since)
  const now = time(input.now)
  const sections = [
    eventsSection(input, since, now),
    conferencesSection(input, since, now),
    resourcesSection(input, since),
    communitySection(input, since),
    portalSection(input, since, now),
  ].filter((section): section is WhatsNewSection => section !== null)
  return { since: input.since, total: sections.reduce((sum, section) => sum + section.count, 0), sections }
}

/** The line in Home's greeting: "15 new updates from IPN since your last sign-in". */
export const updatesLine = (total: number) =>
  `${total === 1 ? "1 new update" : `${total} new updates`} from IPN since your last sign-in`
