import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"

const migration = (name) =>
  readFileSync(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), "utf8")
const RECONCILE = migration("20261225184422_reconcile_whatsapp_join_tracking")
const ORIGINALS = [
  migration("20260825191317_whatsapp_join_intents"),
  migration("20260825203017_whatsapp_qr_handoffs"),
]

const MEMBER = "00000000-0000-4000-8000-000000000001"
const EVENT = "00000000-0000-4000-8000-0000000000e1"
const HASH = (char) => char.repeat(64)

// The relevant production schema as of Dec 25, 2026, including Supabase's
// default privileges, which hand anon and authenticated access to new objects.
const PRODUCTION = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create table public.events (id uuid primary key);
  create table public.event_registrations (
    event_id uuid not null references public.events(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade
  );
  create table public.member_onboarding_progress (
    user_id uuid primary key references auth.users(id) on delete cascade,
    whatsapp_started_at timestamptz,
    whatsapp_current_step text,
    whatsapp_completed_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create table public.portal_analytics_events (
    event_name text constraint portal_analytics_events_event_name_check check (event_name in (
      'page_view','page_duration','session_summary','curated_click','registration_view',
      'registration_step_view','registration_submit','registration_success','registration_error',
      'sign_in_view','sign_in_submit','sign_in_success','sign_in_error','event_rsvp_created',
      'event_rsvp_cancelled','whatsapp_profile_linked','whatsapp_cta_clicked'))
  );
  insert into public.portal_analytics_events values ('page_view'), ('whatsapp_cta_clicked');
  insert into auth.users values ('${MEMBER}');
  insert into public.events values ('${EVENT}');
`

async function database(t, { originals = false } = {}) {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(PRODUCTION)
  if (originals) for (const sql of ORIGINALS) await db.transaction((tx) => tx.exec(sql))
  await db.transaction((tx) => tx.exec(RECONCILE))
  return db
}

const issue = (db, hash, { kind = "permanent", slug = "general", event = null, expires = "10 minutes" } = {}) =>
  db.query(
    `insert into public.member_whatsapp_handoffs
       (token_hash, user_id, channel_kind, channel_slug, source, surface, event_id, issued_at, expires_at)
     values ($1, $2, $3, $4, 'onboarding', 'desktop_direct', $5, now() - interval '1 hour', now() + $6::interval)`,
    [hash, MEMBER, kind, slug, event, expires],
  )
const consume = async (db, hash, slug = "general") =>
  (await db.query("select * from public.consume_whatsapp_handoff($1, $2)", [hash, slug])).rows
const progress = async (db) =>
  (await db.query("select * from public.member_onboarding_progress where user_id = $1", [MEMBER])).rows[0]
const intents = async (db) =>
  (await db.query("select * from public.member_whatsapp_join_intents")).rows

for (const originals of [false, true]) {
  test(`records a join once and marks onboarding (${originals ? "originals applied" : "production"} schema)`, async (t) => {
    const db = await database(t, { originals })
    await db.exec("set role service_role")
    await issue(db, HASH("a"))
    assert.equal((await consume(db, HASH("a"), "labs")).length, 0)
    assert.equal((await consume(db, HASH("a"))).length, 1)
    assert.equal((await consume(db, HASH("a"))).length, 0)

    const rows = await intents(db)
    assert.equal(rows.length, 1)
    assert.equal(rows[0].user_id, MEMBER)
    assert.equal(rows[0].surface, "desktop_direct")
    assert.ok((await progress(db)).whatsapp_completed_at)

    await issue(db, HASH("b"), { expires: "-1 minute" })
    assert.equal((await consume(db, HASH("b"))).length, 0)
  })
}

test("is safe to run twice and keeps recorded joins", async (t) => {
  const db = await database(t)
  await issue(db, HASH("a"))
  await consume(db, HASH("a"))
  await db.transaction((tx) => tx.exec(RECONCILE))
  assert.equal((await intents(db)).length, 1)
  assert.equal((await db.query("select * from public.portal_analytics_events")).rows.length, 2)
})

test("allows both WhatsApp analytics events and still rejects unknown ones", async (t) => {
  const db = await database(t)
  await db.exec("insert into public.portal_analytics_events values ('whatsapp_join_intent'), ('whatsapp_anonymous_redirect')")
  await assert.rejects(
    db.exec("insert into public.portal_analytics_events values ('unknown')"),
    /event_name_check/,
  )
})

test("keeps an earlier completion time and an already-in answer", async (t) => {
  const db = await database(t)
  await db.query(
    `insert into public.member_onboarding_progress (user_id, whatsapp_current_step, whatsapp_completed_at)
     values ($1, 'self_attested', '2026-12-01T00:00:00Z')`,
    [MEMBER],
  )
  await issue(db, HASH("a"))
  await consume(db, HASH("a"))
  const row = await progress(db)
  assert.equal(row.whatsapp_current_step, "self_attested")
  assert.equal(row.whatsapp_completed_at.toISOString(), "2026-12-01T00:00:00.000Z")
})

test("event chats need a current RSVP", async (t) => {
  const db = await database(t)
  await issue(db, HASH("a"), { kind: "event", slug: "meetup", event: EVENT })
  assert.equal((await consume(db, HASH("a"), "meetup")).length, 0)
  await db.query("insert into public.event_registrations values ($1, $2)", [EVENT, MEMBER])
  assert.equal((await consume(db, HASH("a"), "meetup")).length, 1)
})

test("visitors and signed-in members cannot read, write or consume directly", async (t) => {
  const db = await database(t)
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`)
    await assert.rejects(intents(db), /permission denied for table/)
    await assert.rejects(issue(db, HASH("a")), /permission denied for table/)
    await assert.rejects(consume(db, HASH("a")), /permission denied for function/)
    await db.exec("reset role")
  }
  await db.exec("set role service_role")
  await assert.rejects(db.exec("delete from public.member_whatsapp_join_intents"), /permission denied/)
})

test("a member with recorded joins can still be deleted", async (t) => {
  const db = await database(t)
  await issue(db, HASH("a"))
  await consume(db, HASH("a"))
  await db.query("delete from auth.users where id = $1", [MEMBER])
  assert.equal((await intents(db)).length, 0)
})
