import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { PGlite } from "@electric-sql/pglite"
import { approvedEmailContent, broadcastEmailContent, declinedEmailContent, excerpt } from "../src/lib/bulletin/email-content.ts"
import { bulletinBroadcastEnabled } from "../src/lib/bulletin/config.ts"
import { broadcastTitle, isClosed, normalizeLink, validateBulletinInput, wantsBulletinEmail, whatsappText } from "../src/lib/bulletin/posts.ts"
import { buildWhatsNew } from "../src/lib/whats-new/digest.ts"

const migration = readFileSync(new URL("../supabase/migrations/20261225193000_community_bulletin.sql", import.meta.url), "utf8")
const NOW = new Date("2026-12-25T18:00:00Z")
const input = (over = {}) => ({ kind: "study", title: "Sleep after therapy", body: "A short survey.", linkUrl: "", whoCanJoin: "", timeNeeded: "", ethicsApproval: "IRB 2026-1", closesOn: "", ...over })

test("a study needs an ethics approval number, other kinds do not", () => {
  assert.equal(validateBulletinInput(input({ ethicsApproval: " " }), NOW).errors.ethicsApproval, "Studies need an ethics approval number.")
  assert.ok(validateBulletinInput(input(), NOW).row)
  assert.ok(validateBulletinInput(input({ kind: "research", ethicsApproval: "" }), NOW).row)
})

test("fields that don't belong to the kind are dropped, not stored", () => {
  const { row } = validateBulletinInput(input({ kind: "research", whoCanJoin: "Adults", closesOn: "2020-01-01", linkUrl: "example.org/paper" }), NOW)
  assert.deepEqual([row.who_can_join, row.ethics_approval, row.closes_on, row.link_url], [null, null, null, "https://example.org/paper"])
})

test("only web links are accepted", () => {
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "mailto:a@b.co", "not a link"]) assert.equal(normalizeLink(bad), undefined, bad)
  assert.equal(normalizeLink("  "), null)
})

test("closing dates must be real and not in the past, using New York days", () => {
  assert.ok(validateBulletinInput(input({ closesOn: "2026-12-24" }), NOW).errors.closesOn)
  assert.ok(validateBulletinInput(input({ closesOn: "2027-02-30" }), NOW).errors.closesOn)
  assert.ok(validateBulletinInput(input({ closesOn: "2026-12-25" }), NOW).row)
  // 3 AM UTC on the 26th is still the 25th in New York.
  assert.equal(isClosed({ closes_on: "2026-12-25" }, new Date("2026-12-26T03:00:00Z")), false)
  assert.equal(isClosed({ closes_on: "2026-12-25" }, new Date("2026-12-26T06:00:00Z")), true)
})

test("members get every kind until they choose otherwise", () => {
  assert.equal(wantsBulletinEmail("study", undefined), true)
  assert.equal(wantsBulletinEmail("study", ["research"]), false)
  assert.equal(wantsBulletinEmail("study", []), false)
})

test("emailing every member is off unless switched on", () => {
  assert.equal(bulletinBroadcastEnabled({}), false)
  assert.equal(bulletinBroadcastEnabled({ BULLETIN_BROADCAST_ENABLED: "false" }), false)
  assert.equal(bulletinBroadcastEnabled({ BULLETIN_BROADCAST_ENABLED: "true" }), true)
})

test("emails say who posted, what it is, and carry the reviewer's note", () => {
  const post = { kind: "study", title: "Sleep", body: "word ".repeat(300), ethics_approval: "IRB 1", closes_on: "2027-01-31", status: "published" }
  const email = broadcastEmailContent(post, "Maya Chen", "Jordan", "https://x.test/p")
  assert.equal(email.subject, "Maya Chen is recruiting for a study: Sleep")
  assert.ok(email.body[1].length <= 421)
  assert.deepEqual(email.details.map((d) => d.value), ["IRB 1", "Jan 31, 2027"])
  assert.match(declinedEmailContent({ ...post, status: "declined", review_note: "Add the review board." }, "Maya", "u").body.join(" "), /Add the review board/)
  assert.match(approvedEmailContent(post, "Maya", "u").subject, /is on the IPN bulletin/)
  assert.equal(excerpt("short"), "short")
  assert.equal(broadcastTitle("opportunity", "Mei"), "New opportunity from Mei")
  assert.match(whatsappText({ title: "Sleep" }, "Maya Chen", "https://x.test/p"), /https:\/\/x\.test\/p$/)
})

test("What's new counts bulletin posts", () => {
  const digest = buildWhatsNew({ since: "2026-12-20T00:00:00Z", now: NOW.toISOString(), events: [], recordingCount: 0, conferences: [], resources: [], requests: [], acceptedCount: 0, newMemberCount: 0, portalUpdates: [], bulletinCount: 2 })
  assert.deepEqual([digest.total, digest.sections[0].key, digest.sections[0].summary], [2, "bulletin", "2 new posts from members"])
})

const [ANA, BEN, BANNED] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`)

async function database() {
  const db = new PGlite()
  // The parts of production the migration builds on, including its older email constraints.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated, anon, service_role; grant execute on function auth.uid() to authenticated, anon;
    create table profiles (id uuid primary key, is_banned boolean); grant select on profiles to authenticated;
    create table events (id uuid primary key); create table conferences (id uuid primary key); create table connections (id uuid primary key);
    create table member_notification_deliveries (
      id uuid primary key default gen_random_uuid(), kind text not null, recipient_user_id uuid references auth.users, actor_user_id uuid references auth.users,
      event_id uuid references events, connection_id uuid references connections, dedupe_key text unique, to_email text, conference_id uuid references conferences, source_key text,
      constraint member_notification_deliveries_kind_check check (kind in ('new_event','event_registration_reminder','connection_request_received','connection_request_accepted')),
      constraint member_notification_source_check check (true));
    insert into auth.users values ('${ANA}'), ('${BEN}'), ('${BANNED}');
    insert into profiles values ('${ANA}', false), ('${BEN}', null), ('${BANNED}', true);
  `)
  await db.exec(migration)
  await db.exec(migration) // safe to run twice
  const as = async (uid, sql, params = []) => {
    await db.exec(`set role authenticated; select set_config('test.uid', '${uid}', false)`)
    try { return await db.query(sql, params) } finally { await db.exec("reset role") }
  }
  return { db, as }
}

const INSERT = "insert into bulletin_posts (author_id, kind, title, body, ethics_approval) values ($1, 'study', 'Sleep', 'Survey', 'IRB 1') returning id"

test("database rules: posts wait for review and only the server can publish", async () => {
  const { db, as } = await database()
  const { rows: [{ id }] } = await as(ANA, INSERT, [ANA])
  assert.equal((await db.query("select status from bulletin_posts")).rows[0].status, "pending")

  assert.equal((await as(ANA, "select id from bulletin_posts")).rows.length, 1)
  assert.equal((await as(BEN, "select id from bulletin_posts")).rows.length, 0, "others can't see a waiting post")
  await assert.rejects(as(ANA, "update bulletin_posts set status = 'published'"), /row-level security/)
  await assert.rejects(as(ANA, "update bulletin_posts set published_at = now()"), /permission denied/)
  await assert.rejects(as(ANA, "update bulletin_posts set broadcast_at = null"), /permission denied/)
  await assert.rejects(as(BEN, INSERT, [ANA]), /row-level security/, "no posting as someone else")
  await assert.rejects(as(BANNED, INSERT, [BANNED]), /row-level security/, "banned members can't post")
  await assert.rejects(as(BEN, "insert into bulletin_interests values ($1, $2)", [id, BEN]), /row-level security/, "no interest before publishing")

  await db.exec("update bulletin_posts set status = 'published', published_at = now(), broadcast_at = now()")
  assert.equal((await as(BEN, "select id from bulletin_posts")).rows.length, 1)
  assert.equal((await as(BEN, "update bulletin_posts set title = 'x' returning id")).rows.length, 0, "others can't edit")
  assert.equal((await as(BEN, "delete from bulletin_posts returning id")).rows.length, 0, "others can't delete")

  await as(BEN, "insert into bulletin_interests values ($1, $2)", [id, BEN])
  assert.equal((await as(ANA, "select user_id from bulletin_interests")).rows.length, 1, "author sees who is interested")
  assert.equal((await as(BANNED, "select user_id from bulletin_interests")).rows.length, 0, "nobody else does")
  await as(BEN, "insert into bulletin_reports (post_id, reporter_id, reason) values ($1, $2, 'spam')", [id, BEN])
  assert.equal((await as(ANA, "select id from bulletin_reports")).rows.length, 0, "author can't see reports")

  await assert.rejects(as(ANA, "update bulletin_posts set title = 'Quiet edit'"), /row-level security/, "a live post can't change without review")
  await as(ANA, "update bulletin_posts set title = 'New title', status = 'pending'")
  assert.equal((await as(BEN, "select id from bulletin_posts")).rows.length, 0, "an edited post waits again")
  assert.ok((await db.query("select broadcast_at from bulletin_posts")).rows[0].broadcast_at, "and still counts as emailed")

  await db.exec("update bulletin_posts set status = 'removed'")
  assert.equal((await as(ANA, "update bulletin_posts set status = 'pending' returning id")).rows.length, 0, "removed posts can't be sent again")
  await db.close()
})

test("database rules: the email ledger accepts bulletin and conference emails, each with its own source", async () => {
  const { db } = await database()
  const { rows: [{ id }] } = await db.query(INSERT, [ANA])
  const conference = BEN
  await db.query("insert into conferences values ($1)", [conference])
  await db.query("insert into member_notification_deliveries (kind, recipient_user_id, bulletin_post_id) values ('bulletin_post', $1, $2)", [BEN, id])
  await db.query("insert into member_notification_deliveries (kind, recipient_user_id, actor_user_id, bulletin_post_id) values ('bulletin_interest', $1, $2, $3)", [ANA, BEN, id])
  await db.query("insert into member_notification_deliveries (kind, recipient_user_id, conference_id) values ('new_conference', $1, $2)", [BEN, conference])
  await assert.rejects(db.query("insert into member_notification_deliveries (kind, recipient_user_id) values ('bulletin_post', $1)", [BEN]), /source_check/)
  await assert.rejects(db.query("insert into bulletin_posts (author_id, kind, title, body) values ($1, 'study', 't', 'b')", [ANA]), /ethics/)
  await db.close()
})
