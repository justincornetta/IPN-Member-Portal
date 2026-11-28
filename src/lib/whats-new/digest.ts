/**
 * Builds "What's new since your last visit" for Home. Pure: the page loads
 * the rows, this decides what counts as new, how each kind is summed up in
 * one line, and which action each item gets.
 */

export type WhatsNewKind = "requests" | "events" | "conferences" | "newsletters" | "resources" | "members" | "portal"

export type WhatsNewLink = { label: string; href: string }

export type WhatsNewItem = {
  id: string
  title: string
  meta?: string | null
  image?: string | null
  /** Short label shown before the title, such as "IPN meetup". */
  tag?: string | null
  cta?: WhatsNewLink | null
}

export type WhatsNewGroup = {
  kind: WhatsNewKind
  count: number
  headline: string
  detail: string
  cta?: WhatsNewLink | null
  items: WhatsNewItem[]
  /** Something waiting on the member, shown first and tinted. */
  needsAction?: boolean
  /** Faces for the new members row. */
  faces?: { id: string; name: string; image: string | null }[]
}

export type WhatsNewDigest = {
  since: string
  /** New things, not counting requests that were already waiting. */
  total: number
  groups: WhatsNewGroup[]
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
  requests: { id: string; created_at: string | null; requester: Person }[]
  newMembers: (Person & { created_at: string | null })[]
  newMemberCount: number
  portalUpdates: { id: string; date: string; title: string; summary: string; href?: string; cta?: string }[]
}

/** How many items a group lists when opened; the group link covers the rest. */
export const ITEMS_PER_GROUP = 4

const time = (value: string | null | undefined) => {
  const parsed = value ? Date.parse(value) : NaN
  return Number.isFinite(parsed) ? parsed : NaN
}

const isAfter = (value: string | null | undefined, since: number) => {
  const at = time(value)
  return Number.isFinite(at) && at > since
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/** "A, B and C" or "A, B and 3 more". */
export function listTitles(titles: string[], max = 2) {
  if (titles.length <= max + 1) {
    if (titles.length <= 1) return titles.join("")
    return `${titles.slice(0, -1).join(", ")} and ${titles.at(-1)}`
  }
  return `${titles.slice(0, max).join(", ")} and ${titles.length - max} more`
}

function joinParts(parts: string[]) {
  if (parts.length <= 1) return parts.join("")
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
}

const fullName = (person: Person) => [person.first_name, person.last_name].filter(Boolean).join(" ").trim() || "A member"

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

export function buildWhatsNew(input: WhatsNewInput): WhatsNewDigest {
  const since = time(input.since)
  const now = time(input.now)
  const groups: WhatsNewGroup[] = []

  // Requests waiting on the member, old or new: the one row that asks for action.
  if (input.requests.length) {
    const count = input.requests.length
    groups.push({
      kind: "requests",
      count,
      needsAction: true,
      headline: `${count === 1 ? "1 member wants" : `${count} members want`} to connect with you.`,
      detail: "Accept to share contact details.",
      cta: { label: "Review requests", href: "/dashboard/directory?tab=connections" },
      items: input.requests.slice(0, ITEMS_PER_GROUP).map(({ id, requester }) => ({
        id,
        title: fullName(requester),
        meta: requester.school || requester.affiliation || null,
        image: requester.avatar_url,
        cta: { label: "Review", href: "/dashboard/directory?tab=connections" },
      })),
    })
  }

  const registered = new Set(input.registeredEventIds)
  const events = input.events
    .filter((event) => isAfter(event.created_at, since) && time(event.starts_at) > now)
    .sort((a, b) => time(a.starts_at) - time(b.starts_at))
  if (events.length) {
    groups.push({
      kind: "events",
      count: events.length,
      headline: plural(events.length, "new event"),
      detail: listTitles(events.map((event) => event.title)),
      cta: { label: "See all events", href: "/dashboard/events" },
      items: events.slice(0, ITEMS_PER_GROUP).map((event) => ({
        id: event.id,
        title: event.title,
        meta: [whenLabel(event.starts_at, event.timezone), event.location_label].filter(Boolean).join(" · "),
        image: event.thumbnail_url,
        cta: registered.has(event.id)
          ? { label: "See event", href: `/dashboard/events/${event.slug}` }
          : { label: "RSVP", href: `/dashboard/events/${event.slug}` },
      })),
    })
  }

  // New conferences, plus IPN meetups and discounts added to ones already listed.
  const going = new Set(input.conferenceRsvpIds)
  const conferenceItems: WhatsNewItem[] = []
  let newConferences = 0
  let newMeetups = 0
  let newDiscounts = 0
  for (const conference of input.conferences) {
    if (time(conference.ends_at) < now) continue
    const href = `/dashboard/conferences/${conference.slug}`
    if (isAfter(conference.created_at, since)) {
      newConferences++
      conferenceItems.push({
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
      newMeetups++
      conferenceItems.push({
        id: `${conference.id}:${meetup.id}`,
        title: meetup.title,
        meta: [conference.name, whenLabel(meetup.startsAt, conference.timezone)].join(" · "),
        image: conference.cover_image_url,
        tag: "IPN meetup",
        cta: { label: "RSVP to meetup", href: `${href}#ipn-meetups` },
      })
    }
    for (const discount of conference.discounts ?? []) {
      if (!isAfter(discount.addedAt, since)) continue
      newDiscounts++
      conferenceItems.push({
        id: `${conference.id}:${discount.id}`,
        title: discount.label,
        meta: conference.name,
        image: conference.cover_image_url,
        tag: "Discount",
        cta: { label: "Get the discount", href },
      })
    }
  }
  if (conferenceItems.length) {
    // Same order as the headline: new conferences, then meetups, then discounts.
    const rank: Record<string, number> = { Conference: 0, "IPN meetup": 1, Discount: 2 }
    conferenceItems.sort((a, b) => rank[a.tag ?? ""] - rank[b.tag ?? ""])
    const parts = [
      newConferences ? plural(newConferences, "new conference") : "",
      newMeetups ? plural(newMeetups, newConferences ? "IPN meetup" : "new IPN meetup") : "",
      newDiscounts ? plural(newDiscounts, newConferences || newMeetups ? "discount" : "new conference discount") : "",
    ].filter(Boolean)
    groups.push({
      kind: "conferences",
      count: conferenceItems.length,
      headline: joinParts(parts),
      detail: listTitles([...new Set(conferenceItems.map((item) => (item.tag === "Conference" ? item.title : item.meta?.split(" · ")[0] ?? item.title)))]),
      cta: { label: "See conferences", href: "/dashboard/conferences" },
      items: conferenceItems.slice(0, ITEMS_PER_GROUP),
    })
  }

  const fresh = (resource: WhatsNewInput["resources"][number]) => isAfter(resource.published_at ?? resource.created_at, since)
  const newsletters = input.resources
    .filter((resource) => resource.resource_type === "newsletter" && fresh(resource))
    .sort((a, b) => time(b.published_at) - time(a.published_at))
  if (newsletters.length) {
    groups.push({
      kind: "newsletters",
      count: newsletters.length,
      headline: newsletters.length === 1 ? "New newsletter" : plural(newsletters.length, "new newsletter"),
      detail: listTitles(newsletters.map((resource) => resource.title), 1),
      cta: newsletters.length === 1
        ? { label: "Read more", href: newsletters[0].url }
        : { label: "See newsletters", href: "/dashboard/resources?tab=newsletters" },
      items: newsletters.slice(0, ITEMS_PER_GROUP).map((resource) => ({
        id: resource.id,
        title: resource.title,
        meta: resource.published_at ? dayLabel(resource.published_at, null) : null,
        image: resource.thumbnail_url || resource.image_url,
        cta: { label: "Read more", href: resource.url },
      })),
    })
  }

  const RESOURCE_KINDS: Record<string, { one: string; many: string; tag: string; cta: string; tab: string }> = {
    blog_post: { one: "blog post", many: "blog posts", tag: "Blog post", cta: "Read more", tab: "blog" },
    affiliate_benefit: { one: "member discount", many: "member discounts", tag: "Member discount", cta: "See discount", tab: "benefits" },
    partner: { one: "partner", many: "partners", tag: "Partner", cta: "See more", tab: "partners" },
  }
  const resources = input.resources
    .filter((resource) => RESOURCE_KINDS[resource.resource_type] && fresh(resource))
    .sort((a, b) => time(b.published_at ?? b.created_at) - time(a.published_at ?? a.created_at))
  if (resources.length) {
    const counts = new Map<string, number>()
    for (const resource of resources) counts.set(resource.resource_type, (counts.get(resource.resource_type) ?? 0) + 1)
    // "1 new blog post and 2 member discounts"
    const parts = [...counts].map(([type, count], index) =>
      plural(count, `${index ? "" : "new "}${RESOURCE_KINDS[type].one}`, `${index ? "" : "new "}${RESOURCE_KINDS[type].many}`),
    )
    const topType = [...counts].sort((a, b) => b[1] - a[1])[0][0]
    groups.push({
      kind: "resources",
      count: resources.length,
      headline: joinParts(parts),
      detail: listTitles(resources.map((resource) => resource.title)),
      cta: { label: "See resources", href: `/dashboard/resources?tab=${RESOURCE_KINDS[topType].tab}` },
      items: resources.slice(0, ITEMS_PER_GROUP).map((resource) => ({
        id: resource.id,
        title: resource.title,
        tag: RESOURCE_KINDS[resource.resource_type].tag,
        image: resource.thumbnail_url || resource.image_url,
        cta: { label: RESOURCE_KINDS[resource.resource_type].cta, href: `/dashboard/resources/${resource.slug}` },
      })),
    })
  }

  const members = input.newMembers.filter((member) => isAfter(member.created_at, since))
  const memberCount = Math.max(members.length, input.newMemberCount)
  if (memberCount) {
    const firstNames = members.map((member) => member.first_name || "A member")
    groups.push({
      kind: "members",
      count: memberCount,
      headline: `${plural(memberCount, "new member")} joined`,
      detail: memberCount > firstNames.length
        ? `${firstNames.slice(0, 2).join(", ")} and ${memberCount - Math.min(2, firstNames.length)} more`
        : listTitles(firstNames),
      cta: { label: "Connect with new members", href: "/dashboard/directory" },
      faces: members.slice(0, 5).map((member) => ({ id: member.id, name: fullName(member), image: member.avatar_url })),
      items: members.slice(0, ITEMS_PER_GROUP).map((member) => ({
        id: member.id,
        title: fullName(member),
        meta: member.school || member.affiliation || null,
        image: member.avatar_url,
        cta: { label: "Connect", href: `/dashboard/directory?q=${encodeURIComponent(fullName(member))}` },
      })),
    })
  }

  const updates = input.portalUpdates
    .filter((update) => time(`${update.date}T12:00:00Z`) > since && time(`${update.date}T00:00:00Z`) <= now)
    .sort((a, b) => b.date.localeCompare(a.date))
  if (updates.length) {
    const only = updates.length === 1 ? updates[0] : null
    groups.push({
      kind: "portal",
      count: updates.length,
      headline: only ? `Portal update: ${only.title}` : plural(updates.length, "portal update"),
      detail: only ? only.summary : listTitles(updates.map((update) => update.title)),
      cta: only?.href ? { label: only.cta ?? "Take a look", href: only.href } : null,
      items: updates.slice(0, ITEMS_PER_GROUP).map((update) => ({
        id: update.id,
        title: update.title,
        meta: update.summary,
        cta: update.href ? { label: update.cta ?? "Take a look", href: update.href } : null,
      })),
    })
  }

  return {
    since: input.since,
    total: groups.filter((group) => group.kind !== "requests").reduce((sum, group) => sum + group.count, 0),
    groups,
  }
}
