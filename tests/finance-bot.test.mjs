import test from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"
import { applyChange, createRequest } from "../src/lib/leadership-workflows/domain.ts"
import {
  FINANCE_BOT_NAME,
  financeBotKeyMatches,
  financeBotStep,
  isFinanceBotAction,
  nextSettleStep
} from "../src/lib/leadership-workflows/finance-bot.ts"

const approverId = "a8be2531-9c64-4cd6-b1cd-1a12f8465609"
const bot = { id: approverId, name: FINANCE_BOT_NAME, email: "", team: "Strategy and Operations" }
const member = { id: "11111111-1111-4111-8111-111111111111", name: "Leader", email: "l@example.test", team: "Community" }
const people = [bot, member]
const submitted = new Date("2026-11-30T18:00:00Z")
const now = new Date("2026-12-15T02:00:00Z") // 9 PM ET on Dec 14
const secret = "k".repeat(48)

function expense(amount = "87.35") {
  return createRequest(
    { id: randomUUID(), kind: "expense", title: "IPN Banner", expense: { purpose: "Tabling", amountCents: amount, itemUrl: "" } },
    member,
    submitted
  )
}
// What the route does: run one step through the admin page's applyChange.
function run(r, step) {
  return applyChange(r, { ...step.input, revision: r.revision }, bot, approverId, people, step.now ?? now)
}
function settle(r, body) {
  const steps = []
  for (let step = nextSettleStep(r, body, now); step; step = nextSettleStep(r, body, now)) {
    const result = run(r, step)
    r = result.record
    steps.push(result.event)
  }
  return { r, steps }
}
const personal = { approvedDate: "2026-12-01", purchaseDate: "2026-12-02", actualAmount: "87.35", paymentAccount: "Personal", paidDate: "2026-12-14", reimbursementAccount: "Relay" }

test("finance bot key is required, exact and bearer-formatted", () => {
  assert.equal(financeBotKeyMatches("Bearer " + secret, secret), true)
  assert.equal(financeBotKeyMatches("Bearer " + secret + "x", secret), false)
  assert.equal(financeBotKeyMatches(secret, secret), false)
  assert.equal(financeBotKeyMatches(null, secret), false)
  assert.equal(financeBotKeyMatches("Bearer ", ""), false)
  assert.equal(financeBotKeyMatches("Bearer short", "short"), false)
  assert.equal(financeBotKeyMatches("Bearer " + secret, undefined), false)
})

test("only approve, purchase, reimburse, cancel and settle are exposed", () => {
  for (const a of ["approve", "purchase", "reimburse", "cancel", "settle"]) assert.equal(isFinanceBotAction(a), true)
  for (const a of ["reject", "edit", "match", "schedule", "delete", "receipt"]) assert.equal(isFinanceBotAction(a), false)
})

test("settle walks a pending personal purchase to reimbursed and is safe to repeat", () => {
  const { r, steps } = settle(expense(), personal)
  assert.deepEqual(steps, ["approve", "purchase", "reimburse"])
  assert.equal(r.status, "reimbursed")
  assert.equal(r.revision, 4)
  assert.equal(r.expense.approvedAt.slice(0, 10), "2026-12-01")
  assert.equal(r.expense.approvedBy, approverId)
  assert.equal(r.expense.purchaseDate, "2026-12-02")
  assert.equal(r.expense.paymentMethod, "personal")
  assert.equal(r.expense.paidDate, "2026-12-14")
  assert.equal(r.expense.account, "Relay")
  assert.equal(r.expense.actualAmountCents, 8735)
  assert.equal(nextSettleStep(r, personal, now), null)
  // An already approved request skips approval.
  const approved = run(expense(), financeBotStep(expense(), "approve", { expectedMonth: "2026-12" }, now)).record
  assert.deepEqual(settle(approved, { ...personal, approvedDate: undefined, purchaseDate: "2026-12-15", paidDate: "2026-12-15" }).steps, ["purchase", "reimburse"])
})

test("settle with an IPN account ends at purchased with no reimbursement", () => {
  const { r, steps } = settle(expense(), { approvedDate: "2026-12-14", purchaseDate: "2026-12-14", actualAmount: "80.00", paymentAccount: "Relay" })
  assert.deepEqual(steps, ["approve", "purchase"])
  assert.equal(r.status, "purchased")
  assert.equal(r.expense.paidDate, "2026-12-14")
})

test("settle rejects out-of-order dates before changing anything", () => {
  const r = expense()
  assert.throws(() => nextSettleStep(r, { ...personal, approvedDate: undefined, purchaseDate: "2026-12-02" }, now), /before the approval date/)
  assert.throws(() => nextSettleStep(r, { ...personal, paidDate: "2026-12-01" }, now), /before the purchase/)
  assert.throws(() => nextSettleStep(r, { ...personal, approvedDate: "2026-11-29" }, now), /between submission and today/)
  assert.throws(() => nextSettleStep(r, { ...personal, approvedDate: "2026-12-16" }, now), /between submission and today/)
  // Existing rules still apply: no overspend, no future purchase dates.
  const approved = run(r, financeBotStep(r, "approve", {}, now)).record
  assert.throws(() => run(approved, financeBotStep(approved, "purchase", { ...personal, actualAmount: "90.00", purchaseDate: "2026-12-15" }, now)), /exceeds approval/)
  assert.throws(() => run(approved, financeBotStep(approved, "purchase", { ...personal, purchaseDate: "2026-12-16" }, now)), /no later than today/)
  assert.throws(() => run(approved, financeBotStep(approved, "purchase", { ...personal, paymentAccount: "Venmo" }, now)), /Personal, Relay or Reconsider/)
})

test("cancel needs a note, keeps paid records and ignores media requests", () => {
  const r = expense("30.83")
  assert.throws(() => financeBotStep(r, "cancel", {}, now), /Note is required/)
  const result = run(r, financeBotStep(r, "cancel", { note: "Duplicate of cd90609d" }, now))
  assert.equal(result.record.status, "cancelled")
  assert.equal(result.note, "Duplicate of cd90609d")
  const paid = settle(expense(), personal).r
  assert.throws(() => run(paid, financeBotStep(paid, "cancel", { note: "x" }, now)), /cannot be cancelled/)
  assert.throws(() => nextSettleStep(result.record, personal, now), /Only pending or approved/)
  const media = { ...r, kind: "media" }
  assert.throws(() => financeBotStep(media, "approve", {}, now), /only changes expense/)
})

test("bot steps save through leadership_save_request under the bot's name", async () => {
  const db = new PGlite()
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;create table public.profiles(id uuid primary key,role text,team text,is_banned boolean default false);insert into profiles(id,role,team) values('" + approverId + "','superadmin','Strategy and Operations'),('" + member.id + "','admin','Community');"
    )
    await db.exec(await readFile(new URL("../supabase/migrations/20261005221104_leadership_requests.sql", import.meta.url), "utf8"))
    let r = expense()
    await db.query("insert into leadership_requests(id,kind,requester_id,revision,data) values($1,'expense',$2,1,$3)", [r.id, member.id, JSON.stringify(r)])
    const jobs = () => JSON.stringify([{ target: "sheets" }, { target: "slack_expense" }, { target: "slack_dm", recipientId: member.id }])
    for (let step = nextSettleStep(r, personal, now); step; step = nextSettleStep(r, personal, now)) {
      const result = run(r, step)
      await db.query("select leadership_save_request($1,$2,$3,$4,$5,$6,$7::jsonb)", [JSON.stringify(result.record), r.revision, bot.id, bot.name, result.event, result.note, jobs()])
      r = result.record
    }
    const activity = (await db.query("select actor_name,event from leadership_request_activity order by created_at, event")).rows
    assert.deepEqual(activity.map((a) => a.actor_name), [FINANCE_BOT_NAME, FINANCE_BOT_NAME, FINANCE_BOT_NAME])
    assert.deepEqual(activity.map((a) => a.event).sort(), ["approve", "purchase", "reimburse"])
    assert.equal((await db.query("select count(*)::int n from leadership_integration_jobs")).rows[0].n, 9)
    assert.equal((await db.query("select data->>'status' s from leadership_requests")).rows[0].s, "reimbursed")
    // The database still refuses approval from anyone but the designated approver.
    const other = expense()
    await db.query("insert into leadership_requests(id,kind,requester_id,revision,data) values($1,'expense',$2,1,$3)", [other.id, member.id, JSON.stringify(other)])
    const approved = run(other, financeBotStep(other, "approve", {}, now)).record
    await assert.rejects(
      db.query("select leadership_save_request($1,1,$2,$3,'approve','','[]'::jsonb)", [JSON.stringify(approved), member.id, FINANCE_BOT_NAME]),
      /designated expense approver/
    )
  } finally {
    await db.close()
  }
})
