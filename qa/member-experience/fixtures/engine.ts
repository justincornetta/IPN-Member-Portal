/* eslint-disable @typescript-eslint/no-explicit-any -- Disposable in-memory PostgREST stand-in for local QA only. */
// A small, permissive in-memory database that mimics the subset of the
// Supabase query builder the member portal uses. It lives only in the
// disposable `.qa-member-experience` copy and never touches a network.
import { seedDatabase, QA_USERS } from "./seed"

type Row = Record<string, any>
type Tables = Record<string, Row[]>
type QaState = { tables: Tables; files: Map<string, { type: string; body: Uint8Array }>; sequence: number }

const UNIQUE_KEYS: Record<string, string[][]> = {
  profiles: [["id"]],
  event_registrations: [["event_id", "user_id"]],
  conference_rsvps: [["conference_id", "user_id"]],
  conference_meetup_rsvps: [["meetup_id", "user_id"]],
  connections: [["requester_id", "addressee_id"]],
  member_onboarding_progress: [["user_id"]],
  member_contacts: [["user_id"]],
  bulletin_interests: [["post_id", "user_id"]],
  bulletin_reports: [["post_id", "reporter_id"]],
  bulletin_email_preferences: [["user_id"]],
}

const globalState = globalThis as typeof globalThis & { __ipnQaState?: QaState }

export function qaState(): QaState {
  if (!globalState.__ipnQaState) {
    globalState.__ipnQaState = { tables: seedDatabase(), files: new Map(), sequence: 1 }
  }
  return globalState.__ipnQaState
}

export function resetQaState() {
  globalState.__ipnQaState = { tables: seedDatabase(), files: new Map(), sequence: 1 }
}

export function nextId(prefix = "qa") {
  const state = qaState()
  state.sequence += 1
  const n = state.sequence.toString(16).padStart(12, "0")
  return prefix === "uuid" ? `00000000-0000-4000-8000-${n}` : `${prefix}-${n}`
}

function table(name: string) {
  const state = qaState()
  state.tables[name] ??= []
  return state.tables[name]
}

function likeToRegex(pattern: string) {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll("%", ".*").replaceAll("_", ".")
  return new RegExp(`^${escaped}$`, "i")
}

function coerce(value: string): unknown {
  if (value === "null") return null
  if (value === "true") return true
  if (value === "false") return false
  return value
}

function compare(a: unknown, b: unknown) {
  if (a === b) return 0
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b))
}

function evaluate(row: Row, column: string, operator: string, raw: unknown): boolean {
  const value = row[column]
  switch (operator) {
    case "eq": return value === raw || (raw !== null && raw !== undefined && String(value) === String(raw) && typeof value !== "object")
    case "neq": return value !== raw
    case "gt": return value !== null && value !== undefined && compare(value, raw) > 0
    case "gte": return value !== null && value !== undefined && compare(value, raw) >= 0
    case "lt": return value !== null && value !== undefined && compare(value, raw) < 0
    case "lte": return value !== null && value !== undefined && compare(value, raw) <= 0
    case "like":
    case "ilike": return typeof value === "string" && likeToRegex(String(raw)).test(value)
    case "is": return raw === null ? value === null || value === undefined : value === raw
    case "in": return Array.isArray(raw) ? raw.includes(value) : false
    case "cs":
    case "contains": return Array.isArray(value) && Array.isArray(raw) && raw.every(item => value.includes(item))
    case "ov":
    case "overlaps": return Array.isArray(value) && Array.isArray(raw) && raw.some(item => value.includes(item))
    default: return true
  }
}

// Parses PostgREST `or` expressions such as
// "and(requester_id.eq.a,addressee_id.eq.b),starts_at.gte.2026-01-01".
function splitTopLevel(expression: string) {
  const parts: string[] = []
  let depth = 0
  let current = ""
  for (const char of expression) {
    if (char === "(") depth += 1
    if (char === ")") depth -= 1
    if (char === "," && depth === 0) {
      parts.push(current)
      current = ""
    } else current += char
  }
  if (current) parts.push(current)
  return parts
}

function orPredicate(expression: string): (row: Row) => boolean {
  const parts = splitTopLevel(expression)
  const predicates = parts.map((part) => {
    const trimmed = part.trim()
    const group = trimmed.match(/^(and|or)\((.*)\)$/)
    if (group) {
      const inner = splitTopLevel(group[2]).map(item => orPredicate(item))
      return group[1] === "and"
        ? (row: Row) => inner.every(predicate => predicate(row))
        : (row: Row) => inner.some(predicate => predicate(row))
    }
    const [column, operator, ...rest] = trimmed.split(".")
    const value = rest.join(".")
    if (operator === "not") {
      const [innerOperator, ...innerRest] = rest
      return (row: Row) => !evaluate(row, column, innerOperator, coerce(innerRest.join(".")))
    }
    return (row: Row) => evaluate(row, column, operator, operator === "in" ? value.replace(/[()]/g, "").split(",") : coerce(value))
  })
  return (row: Row) => predicates.some(predicate => predicate(row))
}

// Foreign keys the member pages embed, e.g. `requester:profiles!connections_requester_id_fkey(...)`.
const FOREIGN_KEYS: Record<string, { column: string; table: string; target: string }> = {
  connections_requester_id_fkey: { column: "requester_id", table: "profiles", target: "id" },
  connections_addressee_id_fkey: { column: "addressee_id", table: "profiles", target: "id" },
}

function project(row: Row, fields: string): Row {
  const trimmed = fields.replace(/\s+/g, " ").trim()
  if (!trimmed || trimmed === "*") return { ...row }
  const output: Row = {}
  for (const field of splitTopLevel(trimmed)) {
    const name = field.trim()
    if (!name) continue
    const embed = name.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\((.*)\)$/)
    if (embed) {
      const [, alias, tableName, foreignKey, inner] = embed
      const relation = foreignKey ? FOREIGN_KEYS[foreignKey] : undefined
      if (relation) {
        const target = table(relation.table).find(candidate => candidate[relation.target] === row[relation.column])
        output[alias ?? tableName] = target ? project(target, inner) : null
      }
      continue
    }
    if (name === "*") Object.assign(output, row)
    else if (name.includes(":") && !name.includes("(")) {
      const [alias, source] = name.split(":")
      output[alias.trim()] = row[source.trim()] ?? null
    } else if (!name.includes("(")) output[name] = row[name] ?? null
  }
  return output
}

function uniqueViolation(tableName: string, candidate: Row, rows: Row[], ignore?: Row) {
  for (const key of UNIQUE_KEYS[tableName] ?? []) {
    if (key.some(column => candidate[column] === undefined)) continue
    const existing = rows.find(row => row !== ignore && key.every(column => row[column] === candidate[column]))
    if (existing) return { existing, key }
  }
  return null
}

function withDefaults(tableName: string, row: Row): Row {
  const now = new Date().toISOString()
  const base: Row = { created_at: now, updated_at: now }
  if (!("id" in row) && !["member_onboarding_progress", "member_contacts"].includes(tableName)) base.id = nextId("uuid")
  if (tableName === "conference_rsvps" || tableName === "conference_meetup_rsvps") base.is_visible = true
  if (tableName === "connections") base.status = "pending"
  if (tableName === "bulletin_posts") Object.assign(base, { status: "pending", review_note: null, published_at: null, broadcast_at: null })
  if (tableName === "bulletin_reports") base.resolved_at = null
  if (tableName === "member_notification_deliveries") base.attempt_count = 0
  return { ...base, ...row }
}

function afterWrite(tableName: string) {
  const tables = qaState().tables
  if (tableName === "event_registrations") {
    for (const event of tables.events ?? []) {
      const own = (tables.event_registrations ?? []).filter(row => row.event_id === event.id).length
      event.registration_count = (event.base_registration_count ?? 0) + own
    }
  }
  if (tableName === "conference_rsvps") {
    for (const conference of tables.conferences ?? []) {
      conference.rsvp_count = (tables.conference_rsvps ?? []).filter(row => row.conference_id === conference.id).length
    }
  }
}

export type QueryPayload = {
  table: string
  action: "select" | "insert" | "update" | "upsert" | "delete"
  fields: string
  returning: boolean
  head: boolean
  count: boolean
  filters: Array<[string, string, unknown]>
  ors: string[]
  orders: Array<{ column: string; ascending: boolean; nullsFirst?: boolean }>
  range: [number, number] | null
  single: "single" | "maybe" | null
  values: Row | Row[] | null
  onConflict?: string
  ignoreDuplicates?: boolean
}

export function executeQuery(payload: QueryPayload) {
  const rows = table(payload.table)
  const matches = (row: Row) =>
    payload.filters.every(([column, operator, value]) =>
      operator.startsWith("not.") ? !evaluate(row, column, operator.slice(4), value) : evaluate(row, column, operator, value),
    ) && payload.ors.every(expression => orPredicate(expression)(row))

  let result: Row[] = []
  if (payload.action === "select") {
    result = rows.filter(matches)
  } else if (payload.action === "insert" || payload.action === "upsert") {
    const values = Array.isArray(payload.values) ? payload.values : [payload.values ?? {}]
    const conflictColumns = payload.onConflict?.split(",").map(column => column.trim())
    for (const value of values) {
      const candidate = withDefaults(payload.table, value)
      const existing = conflictColumns
        ? rows.find(row => conflictColumns.every(column => row[column] === candidate[column]))
        : uniqueViolation(payload.table, candidate, rows)?.existing
      if (existing) {
        if (payload.action === "insert") {
          return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" }, count: null }
        }
        if (!payload.ignoreDuplicates) Object.assign(existing, value, { updated_at: new Date().toISOString() })
        result.push(existing)
      } else {
        rows.push(candidate)
        result.push(candidate)
      }
    }
    afterWrite(payload.table)
  } else if (payload.action === "update") {
    result = rows.filter(matches)
    for (const row of result) Object.assign(row, payload.values, { updated_at: new Date().toISOString() })
    afterWrite(payload.table)
  } else if (payload.action === "delete") {
    result = rows.filter(matches)
    qaState().tables[payload.table] = rows.filter(row => !result.includes(row))
    afterWrite(payload.table)
  }

  if (payload.action === "select") {
    result = [...result].sort((a, b) => {
      for (const order of payload.orders) {
        const left = a[order.column]
        const right = b[order.column]
        const leftNull = left === null || left === undefined
        const rightNull = right === null || right === undefined
        if (leftNull !== rightNull) return (leftNull ? 1 : -1) * (order.nullsFirst ? -1 : 1)
        const difference = compare(left, right)
        if (difference) return order.ascending ? difference : -difference
      }
      return 0
    })
  }
  const total = result.length
  if (payload.range) result = result.slice(payload.range[0], payload.range[1] + 1)
  const shaped = structuredClone(result.map(row => project(row, payload.fields || "*")))

  if (payload.action !== "select" && !payload.returning) return { data: null, error: null, count: total }
  if (payload.head) return { data: null, error: null, count: total }
  if (payload.single) {
    if (!shaped.length) {
      return payload.single === "maybe"
        ? { data: null, error: null, count: total }
        : { data: null, error: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" }, count: total }
    }
    return { data: shaped[0], error: null, count: total }
  }
  return { data: shaped, error: null, count: payload.count ? total : null }
}

export class QueryBuilder implements PromiseLike<any> {
  payload: QueryPayload
  runner: (payload: QueryPayload) => Promise<any>
  constructor(tableName: string, runner: (payload: QueryPayload) => Promise<any>) {
    this.runner = runner
    this.payload = {
      table: tableName, action: "select", fields: "*", returning: false, head: false, count: false,
      filters: [], ors: [], orders: [], range: null, single: null, values: null,
    }
  }
  select(fields = "*", options?: { count?: string; head?: boolean }) {
    this.payload.fields = fields
    if (this.payload.action !== "select") this.payload.returning = true
    if (options?.head) this.payload.head = true
    if (options?.count) this.payload.count = true
    return this
  }
  insert(values: Row | Row[]) { this.payload.action = "insert"; this.payload.values = values; return this }
  upsert(values: Row | Row[], options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.payload.action = "upsert"; this.payload.values = values
    this.payload.onConflict = options?.onConflict; this.payload.ignoreDuplicates = options?.ignoreDuplicates
    return this
  }
  update(values: Row) { this.payload.action = "update"; this.payload.values = values; return this }
  delete() { this.payload.action = "delete"; return this }
  eq(column: string, value: unknown) { this.payload.filters.push([column, "eq", value]); return this }
  neq(column: string, value: unknown) { this.payload.filters.push([column, "neq", value]); return this }
  gt(column: string, value: unknown) { this.payload.filters.push([column, "gt", value]); return this }
  gte(column: string, value: unknown) { this.payload.filters.push([column, "gte", value]); return this }
  lt(column: string, value: unknown) { this.payload.filters.push([column, "lt", value]); return this }
  lte(column: string, value: unknown) { this.payload.filters.push([column, "lte", value]); return this }
  like(column: string, value: string) { this.payload.filters.push([column, "like", value]); return this }
  ilike(column: string, value: string) { this.payload.filters.push([column, "ilike", value]); return this }
  is(column: string, value: unknown) { this.payload.filters.push([column, "is", value]); return this }
  in(column: string, values: unknown[]) { this.payload.filters.push([column, "in", values]); return this }
  contains(column: string, values: unknown[]) { this.payload.filters.push([column, "contains", values]); return this }
  overlaps(column: string, values: unknown[]) { this.payload.filters.push([column, "overlaps", values]); return this }
  match(values: Row) { for (const [key, value] of Object.entries(values)) this.eq(key, value); return this }
  filter(column: string, operator: string, value: unknown) { this.payload.filters.push([column, operator, value]); return this }
  not(column: string, operator: string, value: unknown) {
    const parsed = typeof value === "string" && operator === "in" ? value.replace(/[()]/g, "").split(",") : value
    this.payload.filters.push([column, `not.${operator}`, parsed]); return this
  }
  or(expression: string) { this.payload.ors.push(expression); return this }
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.payload.orders.push({ column, ascending: options?.ascending !== false, nullsFirst: options?.nullsFirst }); return this
  }
  range(from: number, to: number) { this.payload.range = [from, to]; return this }
  limit(count: number) { this.payload.range = [this.payload.range?.[0] ?? 0, (this.payload.range?.[0] ?? 0) + count - 1]; return this }
  single() { this.payload.single = "single"; return this }
  maybeSingle() { this.payload.single = "maybe"; return this }
  abortSignal() { return this }
  returns() { return this }
  throwOnError() { return this }
  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ) {
    return this.runner(this.payload).then(onfulfilled, onrejected)
  }
}

export function runRpc(name: string, args: Row) {
  const tables = qaState().tables
  if (name === "get_conference_meetup_attendance_counts") {
    const counts = new Map<string, number>()
    for (const row of tables.conference_meetup_rsvps ?? []) {
      if (row.conference_id !== args.target_conference_id) continue
      counts.set(row.meetup_id, (counts.get(row.meetup_id) ?? 0) + 1)
    }
    return { data: [...counts].map(([meetup_id, total_count]) => ({ meetup_id, total_count })), error: null }
  }
  if (name === "consume_whatsapp_handoff") {
    const handoff = (tables.member_whatsapp_handoffs ?? []).find(row =>
      row.token_hash === args.p_token_hash && row.channel_slug === args.p_channel_slug && !row.consumed_at)
    if (!handoff) return { data: [], error: null }
    const intentId = nextId("uuid")
    const consumedAt = new Date().toISOString()
    tables.member_whatsapp_join_intents ??= []
    tables.member_whatsapp_join_intents.push({
      id: intentId, user_id: handoff.user_id, channel_kind: handoff.channel_kind, channel_slug: handoff.channel_slug,
      source: handoff.source, surface: handoff.surface, event_id: handoff.event_id, created_at: consumedAt,
    })
    Object.assign(handoff, { consumed_at: consumedAt, consumed_intent_id: intentId })
    return {
      data: [{
        handoff_id: handoff.id, intent_id: intentId, member_user_id: handoff.user_id,
        handoff_channel_kind: handoff.channel_kind, handoff_channel_slug: handoff.channel_slug,
        handoff_source: handoff.source, handoff_surface: handoff.surface, handoff_event_id: handoff.event_id,
        handoff_consumed_at: consumedAt,
      }],
      error: null,
    }
  }
  return { data: [], error: null }
}

export { QA_USERS }
