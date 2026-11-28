import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildWhatsNew, updatesLine } from "../src/lib/whats-new/digest.ts"
import { loadPortalUpdates, memberUpdateFromPullRequest } from "../src/lib/whats-new/member-update-prs.ts"
import { PORTAL_UPDATES } from "../src/lib/whats-new/portal-updates.ts"
import { readWhatsNewVisit, resolveWhatsNewSince, whatsNewVisitValue, WHATS_NEW_FIRST_VISIT_DAYS, WHATS_NEW_MAX_DAYS } from "../src/lib/whats-new/since.ts"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const NOW = "2026-11-28T17:00:00.000Z"
const SINCE = "2026-11-22T17:00:00.000Z"
const days = (n) => new Date(Date.parse(NOW) + n * 86_400_000).toISOString()

const empty = {
  since: SINCE,
  now: NOW,
  events: [],
  recordingCount: 0,
  conferences: [],
  resources: [],
  requests: [],
  acceptedCount: 0,
  newMemberCount: 0,
  portalUpdates: [],
}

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

test("Events counts new upcoming events and newly added recordings", () => {
  const digest = buildWhatsNew({
    ...empty,
    events: [
      { starts_at: days(5), created_at: days(-1) },
      { starts_at: days(2), created_at: days(-2) },
      { starts_at: days(3), created_at: days(-30) },
      { starts_at: days(-1), created_at: days(-2) },
    ],
    recordingCount: 1,
  })
  assert.deepEqual(section(digest, "events"), {
    key: "events",
    title: "Events",
    count: 3,
    summary: "2 new events and 1 recording",
    more: { label: "All events", href: "/dashboard/events" },
  })
  const onlyRecordings = section(buildWhatsNew({ ...empty, recordingCount: 2 }), "events")
  assert.equal(onlyRecordings.summary, "2 new recordings")
  assert.deepEqual(onlyRecordings.more, { label: "All recordings", href: "/dashboard/events?tab=recordings" })
})

test("Conferences counts new conferences plus meetups and discounts added to listed ones", () => {
  const conference = (extra) => ({ ends_at: days(42), created_at: days(-60), meetups: [], discounts: [], ...extra })
  const digest = buildWhatsNew({
    ...empty,
    conferences: [
      conference({
        meetups: [
          { id: "dinner", startsAt: days(40), addedAt: days(-2) },
          { id: "old-booth", startsAt: days(41), addedAt: null },
        ],
        discounts: [{ id: "student", addedAt: days(-3) }],
      }),
      conference({ created_at: days(-1) }),
      conference({ created_at: days(-1), ends_at: days(-5) }),
    ],
  })
  const conferences = section(digest, "conferences")
  assert.equal(conferences.count, 3)
  assert.equal(conferences.summary, "1 new conference, 1 IPN meetup and 1 discount")
  assert.deepEqual(conferences.more, { label: "All conferences", href: "/dashboard/conferences" })
})

test("Resources counts newsletters, blog posts and member discounts", () => {
  const resource = (resource_type, published_at) => ({ resource_type, published_at })
  const digest = buildWhatsNew({
    ...empty,
    resources: [
      resource("blog_post", days(-1)),
      resource("affiliate_benefit", days(-3)),
      resource("newsletter", days(-2)),
      resource("affiliate_benefit", days(-4)),
      resource("blog_post", days(-40)),
    ],
  })
  const resources = section(digest, "resources")
  assert.equal(resources.count, 4)
  assert.equal(resources.summary, "1 new newsletter, 1 blog post and 2 member discounts")
  assert.deepEqual(resources.more, { label: "All resources", href: "/dashboard/resources" })
})

test("Community counts new requests, accepted requests and new members", () => {
  const digest = buildWhatsNew({
    ...empty,
    requests: [{ created_at: days(-1) }, { created_at: days(-20) }],
    acceptedCount: 1,
    newMemberCount: 7,
  })
  const community = section(digest, "community")
  // The request from three weeks ago is not news, but it still points the link at requests.
  assert.equal(community.count, 1 + 1 + 7)
  assert.equal(community.summary, "1 new connection request, 1 request accepted and 7 new members")
  assert.deepEqual(community.more, { label: "Review requests", href: "/dashboard/directory?tab=connections" })
  // Old requests alone are not news; Home's requests banner covers them.
  assert.equal(section(buildWhatsNew({ ...empty, requests: [{ created_at: days(-20) }] }), "community"), undefined)
  assert.deepEqual(section(buildWhatsNew({ ...empty, newMemberCount: 2 }), "community").more, { label: "All members", href: "/dashboard/directory" })
})

test("New portal features show what shipped since the last sign-in, and the total adds every category", () => {
  const digest = buildWhatsNew({
    ...empty,
    resources: [{ resource_type: "newsletter", published_at: days(-2) }],
    newMemberCount: 1,
    portalUpdates: [
      { id: "u1", date: "2026-11-25", title: "Calendar reminders", summary: "Reminders now arrive a day before." },
      { id: "u0", date: "2026-10-01", title: "Older change", summary: "Already seen." },
    ],
  })
  assert.deepEqual(section(digest, "portal"), {
    key: "portal",
    title: "New portal features",
    count: 1,
    summary: "Calendar reminders",
    more: null,
  })
  assert.deepEqual(digest.sections.map((entry) => entry.key), ["resources", "community", "portal"])
  assert.equal(digest.total, 3)
  assert.equal(updatesLine(digest.total), "3 new updates from IPN since your last sign-in")
  assert.equal(updatesLine(1), "1 new update from IPN since your last sign-in")
})

test("See updates opens a modal on Home, and each category link opens a new tab", () => {
  const home = read("src/app/dashboard/page.tsx")
  const button = read("src/app/dashboard/WhatsNewButton.tsx")
  assert.match(home, /updatesLine\(whatsNew\.total\)/)
  assert.match(home, /<WhatsNewButton digest=\{whatsNew\} \/>/)
  assert.match(home, /<WhatsNewVisit since=\{whatsNew\.since\} visitOpen=\{whatsNewVisitOpen\} \/>/)
  assert.match(button, /<Dialog open=\{open\}/)
  assert.match(button, /aria-haspopup="dialog"/)
  assert.match(button, /target="_blank"/)
  assert.match(button, /rel="noopener noreferrer"/)
  assert.match(button, /\(opens in a new tab\)/)
})

test("conference saves remember when each meetup and discount first appeared", () => {
  const actions = read("src/lib/admin/conference-actions.ts")
  assert.match(actions, /addedAt: meetup\.id && existingMeetupAdded\.has\(meetup\.id\)/)
  assert.match(actions, /addedAt: discount\.id && existingDiscountAdded\.has\(discount\.id\)/)
})

test("New portal features come from member-update PRs, using the member-facing line and never the raw title", () => {
  const pr = (number, body, merged_at = days(-1)) => ({ number, title: "Media requests: TBD dates", body, pull_request: { merged_at } })
  assert.deepEqual(
    memberUpdateFromPullRequest(pr(12, "<!-- note -->\nWhy: internal\n\nMember update: Add events to your calendar in one tap\nMember summary: Confirmations lead with calendar buttons.")),
    { id: "pr-12", date: days(-1), title: "Add events to your calendar in one tap", summary: "Confirmations lead with calendar buttons." },
  )
  assert.equal(memberUpdateFromPullRequest(pr(13, "No member line here")), null)
  assert.equal(memberUpdateFromPullRequest(pr(14, "Member update: Not merged", null)), null)

  // A merged PR counts from its merge time; the hand-kept list still counts by day.
  const digest = buildWhatsNew({
    ...empty,
    portalUpdates: [
      { id: "pr-12", date: days(-1), title: "Calendar in one tap", summary: "" },
      { id: "pr-9", date: days(-7), title: "Before the last visit", summary: "" },
      { id: "hand", date: "2026-11-27", title: "Calendar in one tap", summary: "" },
    ],
  })
  assert.deepEqual(section(digest, "portal"), { key: "portal", title: "New portal features", count: 1, summary: "Calendar in one tap", more: null })
})

test("Portal updates fall back to the hand-kept list without a token or when GitHub fails", async () => {
  const saved = { token: process.env.GITHUB_MEMBER_UPDATES_TOKEN, fetch: globalThis.fetch }
  try {
    delete process.env.GITHUB_MEMBER_UPDATES_TOKEN
    assert.deepEqual(await loadPortalUpdates(), PORTAL_UPDATES)

    process.env.GITHUB_MEMBER_UPDATES_TOKEN = "test-token"
    let url = ""
    globalThis.fetch = async (input) => {
      url = String(input)
      return new Response(JSON.stringify({ items: [{ number: 7, body: "Member update: Faster RSVPs", pull_request: { merged_at: days(-1) } }] }))
    }
    const updates = await loadPortalUpdates()
    assert.match(decodeURIComponent(url), /is:merged label:member-update/)
    assert.deepEqual(updates[0], { id: "pr-7", date: days(-1), title: "Faster RSVPs", summary: "" })
    assert.equal(updates.length, PORTAL_UPDATES.length + 1)

    globalThis.fetch = async () => new Response("nope", { status: 500 })
    assert.deepEqual(await loadPortalUpdates(), PORTAL_UPDATES)
  } finally {
    if (saved.token === undefined) delete process.env.GITHUB_MEMBER_UPDATES_TOKEN
    else process.env.GITHUB_MEMBER_UPDATES_TOKEN = saved.token
    globalThis.fetch = saved.fetch
  }
})
