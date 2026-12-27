import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import ts from "typescript"
import * as utils from "../src/lib/admin/content-utils.ts"

function setup(role = "superadmin") {
  const rows = []
  const announcements = []
  let sequence = 0
  const db = {
    from(table) {
      let operation = "select"
      let values
      const filters = []
      let max = Infinity
      const matches = (row) => filters.every(([key, value]) => row[key] === value)
      function execute(single = false) {
        if (table === "profiles") return { data: { role, team: null }, error: null }
        if (table !== "events") return { data: [], error: null }
        let result = rows.filter(matches)
        if (operation === "insert" || operation === "upsert") {
          const existing = rows.find((row) => row.slug === values.slug)
          if (existing && operation === "insert") return { data: null, error: { code: "23505", message: "duplicate" } }
          if (existing) {
            Object.assign(existing, values)
            result = [existing]
          } else {
            if (!values.title || !values.slug || !values.starts_at) return { data: null, error: { message: "not null violation" } }
            const row = { id: `event-${++sequence}`, ...values }
            rows.push(row)
            result = [row]
          }
        } else if (operation === "update") {
          if (values.slug && rows.some((row) => row.slug === values.slug && !result.includes(row))) {
            return { data: null, error: { code: "23505", message: "duplicate" } }
          }
          result.forEach((row) => Object.assign(row, values))
        }
        result = result.slice(0, max).map((row) => ({ ...row }))
        return { data: single ? result[0] ?? null : result, error: null }
      }
      const query = {
        select() { return query },
        eq(key, value) { filters.push([key, value]); return query },
        order() { return query },
        limit(n) { max = n; return query },
        insert(v) { operation = "insert"; values = v; return query },
        update(v) { operation = "update"; values = v; return query },
        upsert(v) { operation = "upsert"; values = v; return query },
        single() { return Promise.resolve(execute(true)) },
        maybeSingle() { return Promise.resolve(execute(true)) },
        then(resolve, reject) { return Promise.resolve(execute()).then(resolve, reject) },
      }
      return query
    },
  }
  const mocks = {
    "next/cache": { revalidatePath() {} },
    "@/lib/supabase/server": { createClient: async () => ({ ...db, auth: { getUser: async () => ({ data: { user: role ? { id: "user" } : null } }) } }) },
    "@/lib/supabase/admin": { createAdminClient: () => db },
    "@/lib/admin/content-utils": utils,
    "@/lib/admin/leadership": { isPortalAdminRole: (r) => r === "admin" || r === "superadmin" },
    "@/lib/member-notifications/email-service": {
      queueNewEventAnnouncement: async (id) => { announcements.push(id); return { queued: 1 } },
    },
  }
  const source = readFileSync(new URL("../src/lib/admin/actions.ts", import.meta.url), "utf8")
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const loaded = { exports: {} }
  new Function("require", "module", "exports", outputText)((name) => mocks[name] ?? {}, loaded, loaded.exports)
  return { actions: loaded.exports, rows, announcements }
}

const minimal = { contentType: "upcoming_event", title: "[TEST] Draft workshop", startsAt: "2030-01-03T18:00" }

test("minimal event draft saves and edits without announcing, then announces once on publish", async () => {
  const { actions, rows, announcements } = setup()
  assert.deepEqual(await actions.saveEventDraft(minimal), { slug: "test-draft-workshop" })
  assert.equal(rows[0].status, "draft")
  assert.equal(rows[0].join_url, null)
  assert.equal(rows[0].thumbnail_url, null)
  const draftId = rows[0].id

  const edited = { ...minimal, draftId, title: "[TEST] Revised workshop", slug: "revised-workshop", summary: "Updated details" }
  assert.equal((await actions.saveEventDraft(edited)).error, undefined)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].status, "draft")
  assert.equal(rows[0].summary, "Updated details")
  assert.deepEqual(announcements, [])

  const results = await Promise.all([actions.publishAdminContent(edited), actions.publishAdminContent(edited)])
  assert.equal(results.filter((r) => !r.error).length, 1)
  assert.equal(rows[0].status, "published")
  assert.deepEqual(announcements, [draftId])

  assert.match((await actions.saveEventDraft(edited)).error, /no longer available/)
  assert.match((await actions.publishAdminContent(edited)).error, /no longer available/)
  assert.equal(rows[0].status, "published")

  const publishedEdit = { ...edited }
  delete publishedEdit.draftId
  assert.equal((await actions.publishAdminContent({ ...publishedEdit, summary: "Live edit" })).error, undefined)
  assert.equal(rows[0].summary, "Live edit")
  assert.deepEqual(announcements, [draftId])
})

test("draft and publish actions reject missing required data and unauthorized users", async () => {
  const { actions, rows, announcements } = setup()
  for (const action of [actions.saveEventDraft, actions.publishAdminContent]) {
    assert.match((await action({ ...minimal, title: " " })).error, /Title is required/)
    assert.match((await action({ ...minimal, startsAt: "" })).error, /Start date is required/)
    assert.match((await action({ ...minimal, timezone: "Invalid/Zone" })).error, /Timezone is invalid/)
  }
  await actions.saveEventDraft(minimal)
  const draftId = rows[0].id
  assert.match((await actions.publishAdminContent({ ...minimal, draftId, title: "" })).error, /Title is required/)
  assert.match((await actions.publishAdminContent({ ...minimal, draftId, endsAt: "2030-01-03T17:00" })).error, /End date/)
  assert.equal(rows[0].status, "draft")
  assert.deepEqual(announcements, [])

  for (const role of ["member", null]) {
    const other = setup(role)
    assert.ok((await other.actions.saveEventDraft(minimal)).error)
    assert.ok((await other.actions.publishAdminContent(minimal)).error)
    assert.equal(other.rows.length, 0)
    assert.deepEqual(await other.actions.listAdminEvents(), [])
  }
})

test("new drafts never overwrite existing events, and direct publishing cannot publish a draft by slug", async () => {
  const { actions, rows, announcements } = setup()
  await actions.saveEventDraft(minimal)
  assert.match((await actions.saveEventDraft(minimal)).error, /already exists/)
  assert.match((await actions.publishAdminContent(minimal)).error, /draft event already uses/i)
  assert.equal(rows[0].status, "draft")
  assert.deepEqual(announcements, [])

  const direct = { ...minimal, title: "Direct event" }
  assert.equal((await actions.publishAdminContent(direct)).error, undefined)
  assert.equal(announcements.length, 1)
  assert.match((await actions.saveEventDraft(direct)).error, /already exists/)
  assert.equal(rows[1].status, "published")

  const unicode = await actions.saveEventDraft({ ...minimal, title: "ワークショップ" })
  assert.equal(unicode.error, undefined)
  assert.match(unicode.slug, /^event-/)
})

test("admin list includes drafts even when older events fill the general list", async () => {
  const { actions, rows } = setup()
  for (let i = 0; i < 200; i++) rows.push({ id: `old-${i}`, slug: `old-${i}`, status: "published", is_recording: true })
  await actions.saveEventDraft(minimal)
  const list = await actions.listAdminEvents()
  assert.equal(list.filter((row) => row.status === "draft").length, 1)
})

test("member event hub excludes draft events", async () => {
  const loaded = { exports: await import("../src/lib/events/load-hub.ts") }
  const events = [
    { id: "draft", title: "Hidden draft", status: "draft", is_recording: false, starts_at: "2030-01-03T18:00:00Z" },
    { id: "live", title: "Visible event", status: "published", is_recording: false, starts_at: "2030-01-03T18:00:00Z" },
  ]
  const db = {
    from(table) {
      let data = table === "events" ? [...events] : []
      const q = {
        select() { return q },
        eq(k, v) { data = data.filter((r) => r[k] === v); return q },
        or() { return q },
        gte() { return q },
        order() { return q },
        in() { return q },
        then(resolve, reject) { return Promise.resolve({ data, error: null }).then(resolve, reject) },
      }
      return q
    },
  }
  const result = await loaded.exports.loadEventsHub(db, { id: "member" }, false, "2030-01-01T00:00:00Z")
  assert.deepEqual(result.upcomingEvents.map((e) => e.id), ["live"])
})
