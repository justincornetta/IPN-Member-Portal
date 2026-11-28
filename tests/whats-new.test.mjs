import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildWhatsNew } from "../src/lib/whats-new/digest.ts"
import { readWhatsNewVisit, resolveWhatsNewSince, whatsNewVisitValue, WHATS_NEW_FIRST_VISIT_DAYS, WHATS_NEW_MAX_DAYS } from "../src/lib/whats-new/since.ts"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const NOW = "2026-11-28T17:00:00.000Z"
const SINCE = "2026-11-22T17:00:00.000Z"
const days = (n) => new Date(Date.parse(NOW) + n * 86_400_000).toISOString()

const empty = {
  since: SINCE,
  now: NOW,
  events: [],
  registeredEventIds: [],
  conferences: [],
  conferenceRsvpIds: [],
  resources: [],
  requests: [],
  newMembers: [],
  newMemberCount: 0,
  portalUpdates: [],
}

const person = (id, first, extra = {}) => ({ id, first_name: first, last_name: "Example", avatar_url: null, school: "Example University", affiliation: null, ...extra })

test("a visit keeps its starting point, and the next visit counts from the last one", () => {
  assert.deepEqual(resolveWhatsNewSince({ visitSince: SINCE, seenAt: days(-1), now: NOW }), { since: SINCE, visitOpen: true })
  assert.deepEqual(resolveWhatsNewSince({ visitSince: null, seenAt: days(-3), now: NOW }), { since: days(-3), visitOpen: false })
})

test("first visits look back two weeks or to joining, and nothing looks back too far", () => {
  assert.equal(resolveWhatsNewSince({ now: NOW, joinedAt: days(-200) }).since, days(-WHATS_NEW_FIRST_VISIT_DAYS))
  assert.equal(resolveWhatsNewSince({ now: NOW, joinedAt: days(-2) }).since, days(-2))
  assert.equal(resolveWhatsNewSince({ now: NOW, seenAt: days(-400) }).since, days(-WHATS_NEW_MAX_DAYS))
  // A tampered or future cookie is ignored.
  assert.deepEqual(resolveWhatsNewSince({ visitSince: days(3), seenAt: days(-1), now: NOW }), { since: days(-1), visitOpen: false })
  assert.equal(resolveWhatsNewSince({ visitSince: "not a date", seenAt: "also not", now: NOW, joinedAt: days(-1) }).since, days(-1))
})

test("a visit belongs to the account that started it", () => {
  const cookie = whatsNewVisitValue("member-a", SINCE)
  assert.equal(readWhatsNewVisit(cookie, "member-a"), SINCE)
  assert.equal(readWhatsNewVisit(cookie, "member-b"), null)
  assert.equal(readWhatsNewVisit(SINCE, "member-a"), null)
  assert.equal(readWhatsNewVisit(undefined, "member-a"), null)
})

test("nothing new means nothing to show", () => {
  const digest = buildWhatsNew(empty)
  assert.equal(digest.total, 0)
  assert.deepEqual(digest.groups, [])
})

test("new upcoming events get an RSVP, and events the member joined get a link to the event", () => {
  const digest = buildWhatsNew({
    ...empty,
    events: [
      { id: "e1", slug: "mixer", title: "Mixer", starts_at: days(5), timezone: "America/New_York", location_label: "NYC", thumbnail_url: null, created_at: days(-1) },
      { id: "e2", slug: "lab", title: "Lab", starts_at: days(2), timezone: "America/New_York", location_label: "Online", thumbnail_url: null, created_at: days(-2) },
      { id: "old", slug: "old", title: "Old news", starts_at: days(3), timezone: null, location_label: null, thumbnail_url: null, created_at: days(-30) },
      { id: "past", slug: "past", title: "Already happened", starts_at: days(-1), timezone: null, location_label: null, thumbnail_url: null, created_at: days(-2) },
    ],
    registeredEventIds: ["e2"],
  })
  const events = digest.groups.find((group) => group.kind === "events")
  assert.equal(events.headline, "2 new events")
  assert.deepEqual(events.items.map((item) => [item.title, item.cta.label]), [["Lab", "See event"], ["Mixer", "RSVP"]])
  assert.equal(events.items[1].cta.href, "/dashboard/events/mixer")
  assert.equal(events.cta.href, "/dashboard/events")
})

test("conference news covers new conferences plus meetups and discounts added to listed ones", () => {
  const conference = (id, extra) => ({
    id, slug: id, name: id.toUpperCase(), starts_at: days(40), ends_at: days(42), timezone: "America/New_York",
    city: "Boston", state: "Massachusetts", country: "United States", cover_image_url: null, created_at: days(-60),
    meetups: [], discounts: [], ...extra,
  })
  const digest = buildWhatsNew({
    ...empty,
    conferences: [
      conference("listed", {
        meetups: [
          { id: "dinner", title: "Members dinner", startsAt: days(40), addedAt: days(-2) },
          { id: "old-booth", title: "Booth", startsAt: days(41), addedAt: null },
        ],
        discounts: [{ id: "student", label: "40% off", addedAt: days(-3) }],
      }),
      // Listed later than the one above, but still leads the group.
      conference("fresh", { created_at: days(-1), starts_at: days(90), ends_at: days(91) }),
    ],
    conferenceRsvpIds: ["fresh"],
  })
  const group = digest.groups.find((entry) => entry.kind === "conferences")
  assert.equal(group.headline, "1 new conference, 1 IPN meetup and 1 discount")
  assert.equal(group.detail, "FRESH and LISTED")
  assert.deepEqual(group.items.map((item) => [item.tag, item.cta.label, item.cta.href]), [
    ["Conference", "Read more", "/dashboard/conferences/fresh"],
    ["IPN meetup", "RSVP to meetup", "/dashboard/conferences/listed#ipn-meetups"],
    ["Discount", "Get the discount", "/dashboard/conferences/listed"],
  ])
})

test("newsletters, resources, members and portal updates read as one plain line each", () => {
  const digest = buildWhatsNew({
    ...empty,
    resources: [
      { id: "n1", slug: "nov", resource_type: "newsletter", title: "November newsletter", url: "https://example.org/nov", image_url: null, thumbnail_url: null, published_at: days(-2) },
      { id: "b1", slug: "mentor", resource_type: "blog_post", title: "Finding a mentor", url: "https://example.org/b", image_url: null, thumbnail_url: null, published_at: days(-1) },
      { id: "d1", slug: "coach", resource_type: "affiliate_benefit", title: "20% off", url: "https://example.org/d", image_url: null, thumbnail_url: null, published_at: days(-3) },
      { id: "d2", slug: "books", resource_type: "affiliate_benefit", title: "Book discount", url: "https://example.org/e", image_url: null, thumbnail_url: null, published_at: days(-4) },
      { id: "old", slug: "old", resource_type: "blog_post", title: "Old post", url: "https://example.org/o", image_url: null, thumbnail_url: null, published_at: days(-40) },
    ],
    newMembers: [person("m1", "Ava", { created_at: days(-1) }), person("m2", "Noor", { created_at: days(-2) })],
    newMemberCount: 7,
    portalUpdates: [
      { id: "u1", date: "2026-11-25", title: "Calendar reminders", summary: "Reminders now arrive a day before.", href: "/dashboard/events" },
      { id: "u0", date: "2026-10-01", title: "Older change", summary: "Already seen." },
    ],
  })
  const byKind = Object.fromEntries(digest.groups.map((group) => [group.kind, group]))
  assert.equal(byKind.newsletters.headline, "New newsletter")
  assert.deepEqual(byKind.newsletters.cta, { label: "Read more", href: "https://example.org/nov" })
  assert.equal(byKind.resources.headline, "1 new blog post and 2 member discounts")
  assert.deepEqual(byKind.resources.items.map((item) => item.cta.label), ["Read more", "See discount", "See discount"])
  assert.equal(byKind.members.headline, "7 new members joined")
  assert.equal(byKind.members.detail, "Ava, Noor and 5 more")
  assert.equal(byKind.members.cta.label, "Connect with new members")
  assert.equal(byKind.members.items[0].cta.href, "/dashboard/directory?q=Ava%20Example")
  assert.equal(byKind.portal.headline, "Portal update: Calendar reminders")
  assert.equal(byKind.portal.count, 1)
  assert.equal(digest.total, 1 + 3 + 7 + 1)
})

test("connection requests come first, ask for action and do not count as news", () => {
  const digest = buildWhatsNew({
    ...empty,
    requests: [{ id: "r1", created_at: days(-20), requester: person("p1", "Sam") }],
    newMembers: [person("m1", "Ava", { created_at: days(-1) })],
    newMemberCount: 1,
  })
  assert.deepEqual(digest.groups.map((group) => group.kind), ["requests", "members"])
  assert.equal(digest.groups[0].needsAction, true)
  assert.equal(digest.groups[0].headline, "1 member wants to connect with you.")
  assert.equal(digest.groups[0].cta.href, "/dashboard/directory?tab=connections")
  assert.equal(digest.total, 1)
})

test("Home shows the digest, and every action in it opens a new tab", () => {
  const page = read("src/app/dashboard/page.tsx")
  const component = read("src/app/dashboard/WhatsNew.tsx")
  assert.match(page, /<WhatsNew digest=\{whatsNew\} visitOpen=\{whatsNewVisitOpen\} \/>/)
  assert.match(component, /target="_blank"/)
  assert.match(component, /rel="noopener noreferrer"/)
  assert.match(component, /\(opens in a new tab\)/)
  assert.match(component, /aria-expanded=\{open\}/)
  assert.match(component, /Mark all as seen/)
})

test("conference saves remember when each meetup and discount first appeared", () => {
  const actions = read("src/lib/admin/conference-actions.ts")
  assert.match(actions, /addedAt: meetup\.id && existingMeetupAdded\.has\(meetup\.id\)/)
  assert.match(actions, /addedAt: discount\.id && existingDiscountAdded\.has\(discount\.id\)/)
})
