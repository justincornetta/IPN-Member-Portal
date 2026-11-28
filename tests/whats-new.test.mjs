import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildWhatsNew, updatesLine } from "../src/lib/whats-new/digest.ts"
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
  recordings: [],
  conferences: [],
  conferenceRsvpIds: [],
  resources: [],
  requests: [],
  accepted: [],
  newMembers: [],
  newMemberCount: 0,
  portalUpdates: [],
}

const person = (id, first, extra = {}) => ({ id, first_name: first, last_name: "Example", avatar_url: null, school: "Example University", affiliation: null, ...extra })
const section = (digest, key) => digest.sections.find((entry) => entry.key === key)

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
  assert.deepEqual(digest.sections, [])
})

test("Events lists new upcoming events and newly added recordings", () => {
  const digest = buildWhatsNew({
    ...empty,
    events: [
      { id: "e1", slug: "mixer", title: "Mixer", starts_at: days(5), timezone: "America/New_York", location_label: "NYC", thumbnail_url: null, created_at: days(-1) },
      { id: "e2", slug: "lab", title: "Lab", starts_at: days(2), timezone: "America/New_York", location_label: "Online", thumbnail_url: null, created_at: days(-2) },
      { id: "old", slug: "old", title: "Old news", starts_at: days(3), timezone: null, location_label: null, thumbnail_url: null, created_at: days(-30) },
      { id: "past", slug: "past", title: "Already happened", starts_at: days(-1), timezone: null, location_label: null, thumbnail_url: null, created_at: days(-2) },
    ],
    registeredEventIds: ["e2"],
    recordings: [
      { id: "r1", slug: "recording-1", title: "Careers panel", event_type: "Panel", thumbnail_url: null, recording_published_at: days(-3) },
      { id: "r0", slug: "recording-0", title: "Older talk", event_type: "IPN Lab", thumbnail_url: null, recording_published_at: days(-40) },
    ],
  })
  const events = section(digest, "events")
  assert.equal(events.title, "Events")
  assert.equal(events.summary, "2 new events and 1 recording")
  assert.equal(events.count, 3)
  assert.deepEqual(events.items.map((item) => [item.tag, item.title, item.cta.label]), [
    ["New event", "Lab", "See event"],
    ["New event", "Mixer", "RSVP"],
    ["Recording", "Careers panel", "Watch"],
  ])
  assert.equal(events.items[2].cta.href, "/dashboard/events/recording-1")
  assert.equal(events.more.href, "/dashboard/events")
})

test("Conferences covers new conferences plus meetups and discounts added to listed ones", () => {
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
      // Listed later than the one above, but still leads the section.
      conference("fresh", { created_at: days(-1), starts_at: days(90), ends_at: days(91) }),
    ],
    conferenceRsvpIds: ["fresh"],
  })
  const conferences = section(digest, "conferences")
  assert.equal(conferences.summary, "1 new conference, 1 IPN meetup and 1 discount")
  assert.deepEqual(conferences.items.map((item) => [item.tag, item.cta.label, item.cta.href]), [
    ["Conference", "Read more", "/dashboard/conferences/fresh"],
    ["IPN meetup", "RSVP", "/dashboard/conferences/listed#ipn-meetups"],
    ["Discount", "Get discount", "/dashboard/conferences/listed"],
  ])
})

test("Resources puts newsletters first, then blog posts and member discounts", () => {
  const digest = buildWhatsNew({
    ...empty,
    resources: [
      { id: "b1", slug: "mentor", resource_type: "blog_post", title: "Finding a mentor", url: "https://example.org/b", image_url: null, thumbnail_url: null, published_at: days(-1) },
      { id: "d1", slug: "coach", resource_type: "affiliate_benefit", title: "20% off", url: "https://example.org/d", image_url: null, thumbnail_url: null, published_at: days(-3) },
      { id: "n1", slug: "nov", resource_type: "newsletter", title: "November newsletter", url: "https://example.org/nov", image_url: null, thumbnail_url: null, published_at: days(-2) },
      { id: "d2", slug: "books", resource_type: "affiliate_benefit", title: "Book discount", url: "https://example.org/e", image_url: null, thumbnail_url: null, published_at: days(-4) },
      { id: "old", slug: "old", resource_type: "blog_post", title: "Old post", url: "https://example.org/o", image_url: null, thumbnail_url: null, published_at: days(-40) },
    ],
  })
  const resources = section(digest, "resources")
  assert.equal(resources.summary, "1 new newsletter, 1 blog post and 2 member discounts")
  assert.deepEqual(resources.items.map((item) => [item.tag, item.cta.label]), [
    ["Newsletter", "Read"],
    ["Blog post", "Read"],
    ["Member discount", "See discount"],
    ["Member discount", "See discount"],
  ])
  assert.equal(resources.items[0].cta.href, "https://example.org/nov")
  assert.equal(resources.items[1].cta.href, "/dashboard/resources/mentor")
})

test("Community leads with requests waiting on the member, then acceptances and new members", () => {
  const digest = buildWhatsNew({
    ...empty,
    requests: [
      { id: "q1", created_at: days(-1), requester: person("p1", "Sam") },
      { id: "q0", created_at: days(-20), requester: person("p0", "Lee") },
    ],
    accepted: [{ id: "a1", accepted_at: days(-2), person: person("p2", "Rio") }],
    newMembers: [person("m1", "Ava", { created_at: days(-1) }), person("m2", "Noor", { created_at: days(-2) })],
    newMemberCount: 7,
  })
  const community = section(digest, "community")
  assert.equal(community.summary, "2 connection requests, 1 request accepted and 7 new members joined")
  // The request from three weeks ago still shows, but only new things count.
  assert.equal(community.count, 1 + 1 + 7)
  assert.deepEqual(community.items.map((item) => [item.tag, item.title, item.cta.label]), [
    ["Wants to connect", "Sam Example", "Review"],
    ["Wants to connect", "Lee Example", "Review"],
    ["Accepted your request", "Rio Example", "See contact"],
    ["New member", "Ava Example", "Connect"],
    ["New member", "Noor Example", "Connect"],
  ])
  assert.ok(community.items[0].waiting && community.items[0].person)
  assert.equal(community.items[3].cta.href, "/dashboard/directory?q=Ava%20Example")
})

test("New portal features list what shipped since the last sign-in, and the total adds every section", () => {
  const digest = buildWhatsNew({
    ...empty,
    resources: [
      { id: "n1", slug: "nov", resource_type: "newsletter", title: "November newsletter", url: "https://example.org/nov", image_url: null, thumbnail_url: null, published_at: days(-2) },
    ],
    newMembers: [person("m1", "Ava", { created_at: days(-1) })],
    newMemberCount: 1,
    portalUpdates: [
      { id: "u1", date: "2026-11-25", title: "Calendar reminders", summary: "Reminders now arrive a day before.", href: "/dashboard/events" },
      { id: "u0", date: "2026-10-01", title: "Older change", summary: "Already seen." },
    ],
  })
  const portal = section(digest, "portal")
  assert.equal(portal.title, "New portal features")
  assert.deepEqual(portal.items.map((item) => item.title), ["Calendar reminders"])
  assert.deepEqual(digest.sections.map((entry) => entry.key), ["resources", "community", "portal"])
  assert.equal(digest.total, 3)
  assert.equal(updatesLine(digest.total), "3 new updates from IPN since your last sign-in")
  assert.equal(updatesLine(1), "1 new update from IPN since your last sign-in")
})

test("Home shows the update count with a link that opens What's new in a new tab", () => {
  const home = read("src/app/dashboard/page.tsx")
  const page = read("src/app/dashboard/whats-new/page.tsx")
  assert.match(home, /updatesLine\(whatsNew\.total\)/)
  assert.match(home, /href: "\/dashboard\/whats-new", label: "See updates", newTab: true/)
  assert.match(home, /<WhatsNewVisit since=\{whatsNew\.since\} visitOpen=\{whatsNewVisitOpen\} \/>/)
  for (const source of [home, page]) {
    assert.match(source, /target="_blank"/)
    assert.match(source, /rel="noopener noreferrer"/)
    assert.match(source, /\(opens in a new tab\)/)
  }
  assert.match(page, /<WhatsNewVisit since=\{digest\.since\} visitOpen=\{visitOpen\} \/>/)
})

test("conference saves remember when each meetup and discount first appeared", () => {
  const actions = read("src/lib/admin/conference-actions.ts")
  assert.match(actions, /addedAt: meetup\.id && existingMeetupAdded\.has\(meetup\.id\)/)
  assert.match(actions, /addedAt: discount\.id && existingDiscountAdded\.has\(discount\.id\)/)
})
