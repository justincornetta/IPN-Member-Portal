/** Shared shape, wording and rules for bulletin posts. Pure, so forms, actions, emails and tests agree. */

export const BULLETIN_KINDS = ["study", "research", "opportunity", "community"] as const
export type BulletinKind = (typeof BULLETIN_KINDS)[number]
export type BulletinStatus = "pending" | "published" | "declined" | "removed"

export type BulletinPost = {
  id: string
  author_id: string
  kind: BulletinKind
  title: string
  body: string
  link_url: string | null
  who_can_join: string | null
  time_needed: string | null
  ethics_approval: string | null
  closes_on: string | null
  status: BulletinStatus
  review_note: string | null
  published_at: string | null
  broadcast_at: string | null
  created_at: string
  updated_at: string
}

export type BulletinAuthor = {
  id: string
  name: string
  firstName: string
  avatarUrl: string | null
  context: string | null
  /** Only members listed in the directory get a profile link. */
  isDiscoverable: boolean
}

export type BulletinPostWithAuthor = BulletinPost & { author: BulletinAuthor }

export type BulletinInput = {
  kind: BulletinKind
  title: string
  body: string
  linkUrl: string
  whoCanJoin: string
  timeNeeded: string
  ethicsApproval: string
  closesOn: string
}

export const EMPTY_INPUT: BulletinInput = {
  kind: "study", title: "", body: "", linkUrl: "", whoCanJoin: "", timeNeeded: "", ethicsApproval: "", closesOn: "",
}

export const TITLE_MAX = 120
export const BODY_MAX = 4000

type ExtraField = { name: "whoCanJoin" | "timeNeeded" | "ethicsApproval" | "linkUrl" | "closesOn"; label: string; placeholder?: string; required?: boolean; type?: "url" | "date" }

export const KIND_COPY: Record<BulletinKind, { label: string; plural: string; prompt: string; hint: string; titleLabel: string; linkAction: string; fields: ExtraField[] }> = {
  study: {
    label: "Study", plural: "Studies", prompt: "Recruiting for a study", hint: "Find participants for approved research",
    titleLabel: "What is the study about?", linkAction: "Open study page",
    fields: [
      { name: "whoCanJoin", label: "Who can join", placeholder: "Adults 21 and over in the US" },
      { name: "timeNeeded", label: "Time needed", placeholder: "One 30-minute survey" },
      { name: "ethicsApproval", label: "Ethics approval number", placeholder: "Review board and number", required: true },
      { name: "linkUrl", label: "Study page or sign-up form", placeholder: "https://", type: "url" },
      { name: "closesOn", label: "Last day to join", type: "date" },
    ],
  },
  research: {
    label: "Research", plural: "Research", prompt: "Sharing research or writing", hint: "A paper, preprint, article or talk",
    titleLabel: "Title of the work", linkAction: "Read the work",
    fields: [{ name: "linkUrl", label: "Link to the work", placeholder: "https://", type: "url" }],
  },
  opportunity: {
    label: "Opportunity", plural: "Opportunities", prompt: "A job, grant or opening", hint: "Roles, funding, fellowships and calls",
    titleLabel: "What is the opportunity?", linkAction: "View and apply",
    fields: [
      { name: "linkUrl", label: "Link to apply", placeholder: "https://", type: "url" },
      { name: "closesOn", label: "Deadline", type: "date" },
    ],
  },
  community: {
    label: "Community", plural: "Community", prompt: "Something else", hint: "An event, a resource or an ask",
    titleLabel: "Headline", linkAction: "Open link",
    fields: [
      { name: "linkUrl", label: "Link", placeholder: "https://", type: "url" },
      { name: "closesOn", label: "Show until", type: "date" },
    ],
  },
}

export const REPORT_REASONS = [
  ["substances", "Sourcing or selling substances"],
  ["unsafe", "Unsafe or medical advice"],
  ["harassment", "Harassment or hate"],
  ["spam", "Spam"],
  ["other", "Something else"],
] as const
export type ReportReason = (typeof REPORT_REASONS)[number][0]

export const isBulletinKind = (value: unknown): value is BulletinKind =>
  (BULLETIN_KINDS as readonly unknown[]).includes(value)

export type BulletinErrors = Partial<Record<keyof BulletinInput, string>>

/** Today as YYYY-MM-DD in New York, the zone the portal already dates things in. */
export function bulletinToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}

export function normalizeLink(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") ? url.toString() : undefined
  } catch {
    return undefined
  }
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

/** Checks a submission and returns the row to store. Fields that don't belong to the kind are dropped. */
export function validateBulletinInput(raw: BulletinInput, now = new Date()) {
  const errors: BulletinErrors = {}
  const kind = isBulletinKind(raw?.kind) ? raw.kind : null
  if (!kind) return { errors: { kind: "Choose what you are sharing." } as BulletinErrors, row: null }

  const title = text(raw.title)
  const body = text(raw.body)
  if (!title) errors.title = "Add a title."
  else if (title.length > TITLE_MAX) errors.title = `Keep the title under ${TITLE_MAX} characters.`
  if (!body) errors.body = "Tell members a little about it."
  else if (body.length > BODY_MAX) errors.body = `Keep this under ${BODY_MAX.toLocaleString("en-US")} characters.`

  const allowed = new Set(KIND_COPY[kind].fields.map((field) => field.name))
  const optional = (name: ExtraField["name"]) => (allowed.has(name) ? text(raw[name]) : "")

  const link = normalizeLink(optional("linkUrl"))
  if (link === undefined || (link && link.length > 500)) errors.linkUrl = "Enter a full web address, such as https://example.org."

  for (const name of ["whoCanJoin", "timeNeeded", "ethicsApproval"] as const) {
    if (optional(name).length > 200) errors[name] = "Keep this under 200 characters."
  }
  if (kind === "study" && !optional("ethicsApproval")) errors.ethicsApproval = "Studies need an ethics approval number."

  const closesOn = optional("closesOn")
  if (closesOn) {
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(closesOn) ? new Date(`${closesOn}T00:00:00Z`) : null
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== closesOn) errors.closesOn = "Enter a valid date."
    else if (closesOn < bulletinToday(now)) errors.closesOn = "Choose today or a later date."
  }

  if (Object.keys(errors).length) return { errors, row: null }
  return {
    errors,
    row: {
      kind, title, body,
      link_url: link ?? null,
      who_can_join: optional("whoCanJoin") || null,
      time_needed: optional("timeNeeded") || null,
      ethics_approval: optional("ethicsApproval") || null,
      closes_on: closesOn || null,
    },
  }
}

export const inputFromPost = (post: BulletinPost): BulletinInput => ({
  kind: post.kind, title: post.title, body: post.body,
  linkUrl: post.link_url ?? "", whoCanJoin: post.who_can_join ?? "", timeNeeded: post.time_needed ?? "",
  ethicsApproval: post.ethics_approval ?? "", closesOn: post.closes_on ?? "",
})

export const isClosed = (post: Pick<BulletinPost, "closes_on">, now = new Date()) =>
  Boolean(post.closes_on && post.closes_on < bulletinToday(now))

/** The line members see first, in email subjects and previews. Matches the app prototype. */
export function broadcastTitle(kind: BulletinKind, authorName: string) {
  if (kind === "study") return `${authorName} is recruiting for a study`
  if (kind === "research") return `${authorName} shared research`
  if (kind === "opportunity") return `New opportunity from ${authorName}`
  return `${authorName} posted on the IPN bulletin`
}

export const whatsappText = (post: Pick<BulletinPost, "title">, authorName: string, url: string) =>
  `*${post.title.replaceAll("*", "")}*\n${authorName} shared this on the IPN bulletin.\n${url}`

/** Members who should be emailed: everyone but the author, unless they turned this kind off. */
export function wantsBulletinEmail(kind: BulletinKind, preference: readonly string[] | null | undefined) {
  return preference ? preference.includes(kind) : true
}

export function formatDay(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`))
}

export function postedLabel(value: string, now = new Date()) {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(value)) / 60_000))
  if (minutes < 60) return minutes < 2 ? "Just now" : `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return days === 1 ? "Yesterday" : `${days} days ago`
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", timeZone: "America/New_York",
    ...(new Date(value).getUTCFullYear() === now.getUTCFullYear() ? {} : { year: "numeric" }),
  }).format(new Date(value))
}
