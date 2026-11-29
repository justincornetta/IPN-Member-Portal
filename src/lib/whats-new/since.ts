/**
 * Decides where "What's new" starts counting from.
 *
 * The member's last visit is kept as `whats_new_seen_at` in their account
 * metadata. When Home opens a new visit it remembers that starting point in a
 * short-lived cookie, so refreshing during the same visit keeps the same list,
 * and stamps the account with the current time for next time.
 */

export const WHATS_NEW_COOKIE = "ipn-whats-new-since"
export const WHATS_NEW_SEEN_KEY = "whats_new_seen_at"
/** A visit lasts this long; the next one counts from when it started. */
export const WHATS_NEW_VISIT_HOURS = 8
/** Never look back further than this, however long someone has been away. */
export const WHATS_NEW_MAX_DAYS = 45
/** Before we have a last visit on record, count from this far back (or from joining). */
export const WHATS_NEW_FIRST_VISIT_DAYS = 14

const DAY = 86_400_000

/**
 * The visit cookie holds whose visit it is as well as when it began, so a
 * different account signing in on the same browser starts its own visit.
 */
export const whatsNewVisitValue = (userId: string, since: string) => `${userId}|${since}`

export function readWhatsNewVisit(value: string | null | undefined, userId: string) {
  if (!value) return null
  const split = value.lastIndexOf("|")
  if (split < 0 || value.slice(0, split) !== userId) return null
  return value.slice(split + 1)
}

const parse = (value: unknown) => {
  if (typeof value !== "string" || !value) return NaN
  const at = Date.parse(value)
  return Number.isFinite(at) ? at : NaN
}

export function resolveWhatsNewSince({
  visitSince,
  seenAt,
  joinedAt,
  now,
}: {
  /** The cookie set when this visit began. */
  visitSince?: string | null
  /** The account's last recorded visit. */
  seenAt?: unknown
  joinedAt?: string | null
  now: Date | string
}) {
  const current = typeof now === "string" ? Date.parse(now) : now.getTime()
  const floor = current - WHATS_NEW_MAX_DAYS * DAY
  const visit = parse(visitSince)
  const seen = parse(seenAt)
  const joined = parse(joinedAt)

  let since: number
  let visitOpen = false
  if (Number.isFinite(visit) && visit <= current) {
    since = visit
    visitOpen = true
  } else if (Number.isFinite(seen)) {
    since = seen
  } else {
    since = Math.max(current - WHATS_NEW_FIRST_VISIT_DAYS * DAY, Number.isFinite(joined) ? joined : -Infinity)
  }
  since = Math.min(current, Math.max(floor, since))
  return { since: new Date(since).toISOString(), visitOpen }
}
