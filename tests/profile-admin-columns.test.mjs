import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { PGlite } from "@electric-sql/pglite"

const MIGRATION = readFileSync(
  new URL("../supabase/migrations/20261225184257_protect_profile_admin_columns.sql", import.meta.url),
  "utf8",
)
const MEMBER = "00000000-0000-0000-0000-000000000001"
const OTHER = "00000000-0000-0000-0000-000000000002"
const NEW_USER = "00000000-0000-0000-0000-000000000003"

// Same columns, policies, grants and signup trigger as production on Dec 25, 2026.
async function productionLikeDatabase() {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    grant usage on schema auth to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table public.profiles (
      id uuid primary key references auth.users(id) on delete cascade,
      first_name text, last_name text, country text, state text, city text, persona text,
      field text, psychedelic_field_status text, psychedelic_field_barriers text[],
      role_and_goals text, inspiration text, referral_source text,
      created_at timestamptz default now(), updated_at timestamptz default now(),
      school text, city_lat float8, city_lng float8, bio text, area_of_interest text,
      linkedin_url text, is_discoverable boolean not null default true, avatar_url text,
      affiliation text, share_location boolean not null default true,
      interest_tags text[] default '{}', email text, role text,
      discord_user_id text, discord_username text, discord_global_name text,
      discord_avatar_url text, discord_connected_at timestamptz, discord_server_status text,
      discord_server_joined_at timestamptz, discord_handle text,
      admin_role text, team text, mailchimp_status text not null default 'unknown',
      mailchimp_synced_at timestamptz, mailchimp_last_error_raw jsonb,
      mailchimp_last_error_description text, whatsapp_url text,
      is_banned boolean not null default false, referral_source_other text,
      exclude_from_analytics boolean not null default false
    );
    grant all on public.profiles to anon, authenticated, service_role;
    alter table public.profiles enable row level security;
    create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
    create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
    create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);
    create function public.handle_new_user() returns trigger language plpgsql
      security definer set search_path to 'public' as $$
      begin
        insert into public.profiles (id, first_name) values (new.id, new.raw_user_meta_data->>'first_name');
        return new;
      end $$;
    create trigger on_auth_user_created after insert on auth.users
      for each row execute function public.handle_new_user();
    insert into auth.users values ('${MEMBER}', '{"first_name":"Member"}'), ('${OTHER}', '{"first_name":"Other"}');
  `)
  return db
}

function as(db, role, uid, sql) {
  return db.transaction(async (tx) => {
    await tx.exec(`select set_config('request.uid', '${uid ?? ""}', true); set local role ${role};`)
    return tx.query(sql)
  })
}

const ATTACKS = [
  ["role", "'superadmin'"],
  ["admin_role", "'Director'"],
  ["team", "'Media'"],
  ["is_banned", "false"],
  ["exclude_from_analytics", "true"],
  ["created_at", "now()"],
  ["id", `'${NEW_USER}'`],
]

test("without the migration a member can promote themselves", async () => {
  const db = await productionLikeDatabase()
  await as(db, "authenticated", MEMBER, `update profiles set role = 'superadmin' where id = '${MEMBER}'`)
  const { rows } = await db.query(`select role from profiles where id = '${MEMBER}'`)
  assert.equal(rows[0].role, "superadmin")
  await db.close()
})

test("the migration blocks access changes and keeps every legitimate write", async (t) => {
  const db = await productionLikeDatabase()
  await db.exec(MIGRATION)
  await db.exec(MIGRATION) // safe to run twice

  for (const [column, value] of ATTACKS) {
    await t.test(`member cannot change ${column}`, async () => {
      await assert.rejects(
        as(db, "authenticated", MEMBER, `update profiles set ${column} = ${value} where id = '${MEMBER}'`),
        /permission denied/,
      )
    })
  }

  await t.test("a protected column hidden in a normal profile save is refused", async () => {
    await assert.rejects(
      as(db, "authenticated", MEMBER, `update profiles set bio = 'x', role = 'admin' where id = '${MEMBER}'`),
      /permission denied/,
    )
  })

  await t.test("members and visitors cannot insert profiles, and visitors cannot update", async () => {
    await assert.rejects(
      as(db, "authenticated", NEW_USER, `insert into profiles (id, role) values ('${NEW_USER}', 'superadmin')`),
      /permission denied/,
    )
    await assert.rejects(as(db, "anon", null, "update profiles set bio = 'x'"), /permission denied/)
  })

  await t.test("members can still save every other column, on their own row only", async () => {
    const { rows: columns } = await db.query(`
      select column_name as name from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles'`)
    const editable = columns.map((c) => c.name).filter((name) => !ATTACKS.some(([column]) => column === name))
    assert.equal(editable.length, 39)
    const assignments = editable.map((name) => `${name} = ${name}`).join(", ")
    const saved = await as(db, "authenticated", MEMBER,
      `update profiles set ${assignments}, bio = 'Hello' where id = '${MEMBER}' returning bio`.replace("bio = bio, ", ""))
    assert.equal(saved.rows[0].bio, "Hello")
    const foreign = await as(db, "authenticated", MEMBER, `update profiles set bio = 'x' where id = '${OTHER}'`)
    assert.equal(foreign.affectedRows, 0)
  })

  await t.test("admin actions still assign roles, ban and exclude", async () => {
    const { rows } = await as(db, "service_role", null, `
      update profiles set role = 'admin', admin_role = 'Coordinator', team = 'Media',
        is_banned = true, exclude_from_analytics = true
      where id = '${OTHER}' returning role, is_banned`)
    assert.deepEqual(rows[0], { role: "admin", is_banned: true })
  })

  await t.test("signup still creates a profile", async () => {
    await db.exec(`insert into auth.users values ('${NEW_USER}', '{"first_name":"New"}')`)
    const { rows } = await db.query(`select first_name, role from profiles where id = '${NEW_USER}'`)
    assert.deepEqual(rows[0], { first_name: "New", role: null })
  })

  await db.close()
})
