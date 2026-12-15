import test from "node:test"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { generateKeyPairSync, randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import ts from "typescript"
import * as domain from "../src/lib/leadership-workflows/domain.ts"

const nativeRequire = createRequire(import.meta.url)
const compiled = ts.transpileModule(
  readFileSync(new URL("../src/lib/leadership-workflows/integrations.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
).outputText
const mod = { exports: {} }
new Function("require", "module", "exports", compiled)((path) => {
  if (path === "./domain") return domain
  if (path === "./slack-media") return {}
  if (path === "./slack-signature") return {}
  return nativeRequire(path)
}, mod, mod.exports)
const { readCash, deliverJob, staleSlackNotice } = mod.exports

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } })
Object.assign(process.env, {
  WORKFLOW_INTEGRATION_MODE: "live",
  WORKFLOW_GOOGLE_CLIENT_EMAIL: "bot@example.test",
  WORKFLOW_GOOGLE_PRIVATE_KEY: privateKey,
  WORKFLOW_SLACK_BOT_TOKEN: "xoxb-test",
  WORKFLOW_EXPENSE_SLACK_CHANNEL_ID: "CEXPENSE"
})

// The Accounts tab as it stands on Dec 14, 2026, starting at row 5.
const accountsToday = [
  ["Account", "Balance / Amount", "As of", "Status"],
  ["Relay Financial", "$113.50", "Dec 14, 2026", "Recorded checkpoint + later ledger activity"],
  ["Reconsider last statement", "$1,264.97", "Oct 14, 2026", "Statement-confirmed"],
  ["Estimated current holdings (confirmed transactions)", "$661.32", "Dec 1, 2026", "Derived"],
  [],
  ["Current-position summary", "Amount", "Included in forecast start?", "Notes"],
  ["Directly available Relay cash", "$113.50", "Yes", "Checkpoint plus later recorded Relay payments"],
  ["Reconsider-held funds (estimated)", "$661.32", "Yes", "Sponsor-held"]
]
const withoutDatedReconsider = accountsToday.filter((r) => !String(r[0]).startsWith("Estimated current"))

let sheetRows = accountsToday
let sheetsDown = false
const sheetWrites = []
const slackCalls = []
let lookup = { ok: true, user: { id: "U0SARAH" } }
globalThis.fetch = async (url, init = {}) => {
  const u = String(url)
  const json = (value, status = 200) => ({ ok: status < 400, status, json: async () => value })
  if (u.startsWith("https://oauth2.googleapis.com")) return json({ access_token: "t", expires_in: 3600 })
  if (u.startsWith("https://sheets.googleapis.com")) {
    if (sheetsDown) return json({}, 503)
    if (init.method === "POST") { sheetWrites.push(JSON.parse(init.body)); return json({}) }
    return json({ values: decodeURIComponent(u).includes("Accounts!") ? sheetRows : [] })
  }
  const method = u.replace("https://slack.com/api/", "")
  const type = init.headers["Content-Type"]
  slackCalls.push({ method, type, body: String(init.body) })
  if (method === "users.lookupByEmail")
    return json(type.startsWith("application/x-www-form-urlencoded") ? lookup : { ok: false, error: "invalid_arguments" })
  if (method === "conversations.open") return json({ ok: true, channel: { id: "D1" } })
  return json({ ok: true, channel: "C1", ts: "1.1" })
}

const member = { id: "9d31ab85-7d3c-4bcf-8eb1-c7b2d08ab970", name: "Sarah", email: "sarah@example.test", team: "Community" }
const approver = { id: "a8be2531-9c64-4cd6-b1cd-1a12f8465609", name: "IPN Finances (bot)", email: "", team: "Strategy and Operations" }
const day = (d) => new Date(d + "T17:00:00Z")
function personalReimbursed() {
  let r = domain.createRequest({ id: randomUUID(), kind: "expense", title: "Stickers", expense: { purpose: "Events", amountCents: "30.83", itemUrl: "" } }, member, day("2026-11-30"))
  const step = (action, extra, when) => {
    r = domain.applyChange(r, { revision: r.revision, action, ...extra }, approver, approver.id, [approver, member], day(when)).record
  }
  step("approve", {}, "2026-12-01")
  step("purchase", { paymentMethod: "personal", actualAmountCents: "30.83", purchaseDate: "2026-12-02" }, "2026-12-02")
  step("reimburse", { paidDate: "2026-12-14", account: "Relay" }, "2026-12-14")
  return r
}

test("Reconsider balance is found under today's labels and the Slack notice no longer depends on it", async () => {
  const cash = await readCash()
  assert.equal(cash.relayCents, 11350)
  assert.equal(cash.reconsiderCents, 66132)
  assert.match(cash.reconsiderAsOf, /^2026-12-0?1$|^2026-11-30$/)
  // A relabeled row still matches by its start, and an undated summary row alone is not enough.
  sheetRows = [accountsToday[1], ["Reconsider-held funds (estimated)", "$700.00", "Dec 3, 2026"]]
  assert.equal((await readCash()).reconsiderCents, 70000)
  sheetRows = withoutDatedReconsider
  await assert.rejects(readCash(), /balances are unavailable/)
  sheetRows = accountsToday
})

function fakeDb(request, email = "sarah@example.test", mapping = {}) {
  return {
    from(table) {
      const q = {
        select() { return q }, eq() { return q },
        async single() {
          if (table === "leadership_requests") return { data: { data: request } }
          if (table === "leadership_workflow_settings") return { data: { slack_user_ids: mapping } }
          return { data: { email } }
        },
        then(resolve) { return Promise.resolve({ data: [{ data: request }] }).then(resolve) }
      }
      return q
    }
  }
}
const job = (r, target, extra = {}) => ({ id: randomUUID(), request_id: r.id, target, event: "reimburse", recipient_id: r.requesterId, payload: r, attempts: 3, created_at: new Date().toISOString(), ...extra })

test("old and replaced Slack notices close instead of posting; current ones and sheet syncs still run", async () => {
  const r = personalReimbursed()
  const older = { ...r, revision: r.revision - 1 }
  const old = new Date(Date.now() - 49 * 3600_000).toISOString()
  assert.equal(staleSlackNotice(job(r, "slack_expense", { payload: older }), r), "Replaced by a newer update")
  assert.equal(staleSlackNotice(job(r, "slack_dm", { created_at: old }), r), "Older than 48 hours")
  assert.equal(staleSlackNotice(job(r, "slack_expense"), r), "")
  assert.equal(staleSlackNotice(job(r, "sheets", { payload: older, created_at: old }), r), "")
  assert.equal(staleSlackNotice(job(r, "slack_media", { created_at: old }), { ...r, kind: "media" }), "")
  slackCalls.length = 0
  assert.deepEqual(await deliverJob(fakeDb(r), job(r, "slack_expense", { payload: older })), { skipped: "Replaced by a newer update" })
  assert.deepEqual(await deliverJob(fakeDb(r), job(r, "slack_dm", { created_at: old })), { skipped: "Older than 48 hours" })
  assert.equal(slackCalls.length, 0)
  const writes = sheetWrites.length
  await deliverJob(fakeDb(r), job(r, "sheets", { payload: older, created_at: old }))
  assert.equal(sheetWrites.length, writes + 1)
})

test("the expense notice posts without balances when the tracker is down, and a settled one never reads it", async () => {
  const pending = domain.createRequest({ id: randomUUID(), kind: "expense", title: "Banner", expense: { purpose: "Tabling", amountCents: "87.35", itemUrl: "" } }, member, new Date())
  slackCalls.length = 0
  sheetsDown = true
  const result = await deliverJob(fakeDb(pending), job(pending, "slack_expense", { event: "submitted", payload: pending }))
  assert.equal(result.ts, "1.1")
  assert.match(slackCalls.at(-1).body, /Cash projection unavailable right now/)
  assert.match(slackCalls.at(-1).body, /ipn_expense_approve/)
  const settled = personalReimbursed()
  const before = slackCalls.length
  await deliverJob(fakeDb(settled), job(settled, "slack_expense"))
  assert.equal(slackCalls.length, before + 1)
  assert.doesNotMatch(slackCalls.at(-1).body, /Cash projection/)
  sheetsDown = false
})

test("a requester not in the portal's mapping is found by email; one not in Slack is skipped, not retried", async () => {
  const r = personalReimbursed()
  slackCalls.length = 0
  const sent = await deliverJob(fakeDb(r), job(r, "slack_dm"))
  assert.equal(sent.ts, "1.1")
  const [find, open, post] = slackCalls
  assert.equal(find.method, "users.lookupByEmail")
  assert.equal(find.type, "application/x-www-form-urlencoded")
  assert.equal(find.body, "email=sarah%40example.test")
  assert.match(open.body, /U0SARAH/)
  assert.match(post.body, /now \*Reimbursed\*/)
  // A mapped recipient skips the lookup.
  slackCalls.length = 0
  await deliverJob(fakeDb(r, "x@example.test", { [r.requesterId]: "UMAPPED" }), job(r, "slack_dm"))
  assert.deepEqual(slackCalls.map((c) => c.method), ["conversations.open", "chat.postMessage"])
  lookup = { ok: false, error: "users_not_found" }
  assert.deepEqual(await deliverJob(fakeDb(r), job(r, "slack_dm")), { skipped: "Recipient is not in the Slack workspace" })
  assert.deepEqual(await deliverJob(fakeDb(r, ""), job(r, "slack_dm")), { skipped: "Recipient has no email to find in Slack" })
  lookup = { ok: false, error: "ratelimited" }
  await assert.rejects(deliverJob(fakeDb(r), job(r, "slack_dm")), /ratelimited/)
  lookup = { ok: true, user: { id: "U0SARAH" } }
})
