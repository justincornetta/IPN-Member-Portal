import type { InstagramPost } from "./post-match"

export type Kind = "media" | "expense"
export const MEDIA_STATUSES = [
  "submitted",
  "accepted",
  "assigned",
  "director_review",
  "ready_to_post",
  "posted",
  "delivered",
  "needs_information",
  "cancelled"
] as const
export const EXPENSE_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "purchased",
  "awaiting_reimbursement",
  "reimbursed",
  "cancelled"
] as const
// A media request that was saved but not sent. It is private to its creator and
// is not one of the queue stages: sending it makes it "submitted".
export const DRAFT_STATUS = "draft"
export type Status =
  | (typeof MEDIA_STATUSES)[number]
  | (typeof EXPENSE_STATUSES)[number]
  | "in_production" // Legacy stage.
  | typeof DRAFT_STATUS
export const STATUS_LABELS: Record<Status, string> = {
  draft: "Draft",
  submitted: "Submitted",
  needs_information: "Needs information",
  accepted: "Accepted",
  assigned: "Assigned: In Progress",
  in_production: "Assigned: In Progress",
  director_review: "Draft Complete: Pending Review",
  ready_to_post: "Approved: Ready to Publish",
  posted: "Published",
  delivered: "Delivered: Ready for partner use",
  pending: "Pending approval",
  approved: "Awaiting purchase",
  rejected: "Rejected",
  purchased: "Purchased",
  awaiting_reimbursement: "Awaiting reimbursement",
  reimbursed: "Reimbursed",
  cancelled: "Cancelled"
}
export type Person = {
  id: string
  name: string
  email: string
  team: string | null
}
export type AssetLink = { label: string; url: string }
// Optional questions that save the Media team a round of follow-up.
export const MEDIA_QUESTIONS = [
  { key: "reference", label: "Example of the look you want", placeholder: "Paste a link to a past post or design, and say what you like about it" },
  { key: "reuse", label: "Existing content to reuse", placeholder: "Paste a link to an older post or video, and say what to do with it, such as repost it or cut it into clips" },
  { key: "featured", label: "Who will be shown or named?", placeholder: "List each person and whether they've agreed to be in the post" },
  { key: "partners", label: "Partners to tag or credit", placeholder: "List each partner's handle or website, and any wording or logo rules they gave you" }
] as const
// Example text shown inside empty boxes on the new and edit request forms.
export const MEDIA_EXAMPLES = {
  title: "Such as Mentorship launch post",
  team: "IPN team asking, such as Community",
  brief: "What do you want to share? Who is it for, and what should they do after seeing it?",
  eventBrief: "What is the event about? Who is it for, and what should they do, such as register?",
  caption: "Write the full post: an opening line, the main message, key details, and what people should do next, with any links",
  partnerCaption: "Write the text partners can post with the asset",
  usageNotes: "Say who can use it, where, and any rules, such as tagging IPN",
  links: "Paste a link to each photo, logo or draft, one per line. Share the files with the Media team first.",
  destinationUrl: "The link people should open",
  linkPlacement: "Such as the caption or bio",
  additionalDetails: "Anything else the Media team should know. This won't be published.",
  event: {
    name: "The title people will see",
    kind: "Such as webinar or meetup",
    time: "Such as Jan 20, 6 to 7 PM ET",
    leader: "Names of the speakers or hosts",
    howTo: "Sign-up link, Zoom link or address"
  }
} as const
// Date and list boxes can't hold example text, so theirs sits below.
export const mediaDateHint = (media: { assetOnly?: boolean }) =>
  media.assetOnly
    ? "The day the asset should be ready, not a posting date."
    : "The last day it can go live, not the event date."
export const EXISTING_EVENT_HINT =
  "If it's already in the portal, choose it to fill in the details below."
export const MEDIA_FORMATS = [
  "Media to advise",
  "Image",
  "Carousel",
  "Story",
  "Short video",
  "Long video",
  "Blog / article",
  "Newsletter",
  "Email Campaign",
  "Other"
] as const
export const MEDIA_PLATFORMS = [
  "Media to advise",
  "Instagram",
  "LinkedIn",
  "Newsletter",
  "Email",
  "Website / blog",
  "Member portal"
] as const
// Asset-only requests are made for partners or internal use; IPN does not post them.
export const ASSET_PLATFORMS = [
  "N/A",
  "For partners: Instagram",
  "For partners: LinkedIn"
] as const
export function mediaPlatformChoices(assetOnly?: boolean): readonly string[] {
  return assetOnly ? ASSET_PLATFORMS : MEDIA_PLATFORMS
}
// The first choice ("Media to advise" or "N/A") cannot be combined with others.
export function toggleMediaPlatform(
  current: string[],
  value: string,
  assetOnly?: boolean
): string[] {
  const fallback = mediaPlatformChoices(assetOnly)[0]
  if (value === fallback) return [value]
  const next = current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current.filter((item) => item !== fallback), value]
  return next.length ? next : [fallback]
}
// "Needed by" for asset-only requests, "Post by" otherwise.
export function mediaDateLabel(media: Pick<MediaBrief, "assetOnly">) {
  return media.assetOnly ? "Needed by" : "Post by"
}
// Returns "TBD", the YYYY-MM-DD date, or "" when neither is set (older records).
export function mediaDeadline(
  media: Pick<MediaBrief, "postedBy" | "postedByTbd">
) {
  return media.postedByTbd ? "TBD" : media.postedBy
}
export function mediaFormats(media: MediaBrief): string[] {
  return media.formats?.length
    ? media.formats
    : [media.format || "Media to advise"]
}
export type Deliverable = {
  id: string
  name: string
  platform: string
  format: string
  assigneeId: string
  publisherId: string
  scheduledDate: string
  status: "planned" | "in_production" | "review" | "ready" | "posted"
  assetUrl: string
  publishedUrl: string
  linkedinUrl?: string // Pasted by hand; the portal has no LinkedIn connection.
  postedDate: string
}
export type MediaBrief = {
  type: "event" | "announcement" | "campaign" | "educational"
  team: string
  brief: string
  postedBy: string // YYYY-MM-DD, or "" when postedByTbd is true.
  postedByTbd?: boolean
  assetOnly?: boolean // Asset for partner/internal use; IPN does not post it.
  placeholder?: boolean // Placeholder, not ready for production.
  urgent: boolean
  platforms: string[]
  format: string
  needsCopyHelp: boolean
  formats?: string[]
  headline: string // Legacy; new requests keep the headline in caption.
  body?: string // Legacy requests; new copy is stored in caption.
  caption: string
  usageNotes?: string // Asset-only: how partners may use the asset.
  additionalDetails?: string
  reference?: string
  reuse?: string
  featured?: string
  partners?: string
  links: AssetLink[]
  destinationUrl?: string
  linkPlacement?: string
  linkConfirmedAt?: string
  linkConfirmedBy?: string
  eventId: string
  eventDetails: string // Legacy free text; derived from eventFields for new requests.
  eventFields?: EventFields
  deliverables: Deliverable[]
  productionOwnerId: string
  publisherId: string
  acceptedBy?: string
  acceptedAt?: string
  reviewedBy?: string
  reviewedAt?: string
}
export type Expense = {
  purpose: string
  amountCents: number
  itemUrl: string
  expectedMonth: string
  approvedBy?: string
  approvedAt?: string
  approvedAmountCents?: number
  paymentMethod?: "ipn_card" | "personal"
  actualAmountCents?: number
  purchaseDate?: string
  paidDate?: string
  account?: string
  receiptUrl: string
  bankTransactionId?: string
}
export type MediaSlackChange = {
  event: string
  statusChanged: boolean
  previousStatus?: Status
  status: Status
  ownerChanged: boolean
  previousOwnerId: string
  ownerId: string
  scheduledDateChanged: boolean
  previousScheduledDate: string
  scheduledDate: string
  note: string
  publishedUrl: string
  linkedinUrl?: string
  assetUrl?: string // Set when a draft is ready for review.
  reviewRequested?: boolean // Tag the submitter and media lead.
  reviewNote?: string // Suggestions left in the portal during review.
  assetOnly?: boolean
  editedBy?: string
  edits?: MediaEdit[]
}
// One changed request field, for the Slack thread reply after an edit.
export type MediaEdit = {
  label: string
  from?: string // Short fields show old → new.
  to?: string
  text?: string // Long fields show the new text.
}
export type WorkflowRequest = {
  id: string
  kind: Kind
  requesterId: string
  requesterName: string
  requesterEmail: string
  title: string
  status: Status
  revision: number
  submittedAt: string
  updatedAt: string
  deletedAt?: string
  deletedBy?: string
  media?: MediaBrief
  expense?: Expense
  slackChannel?: string
  slackTs?: string
  slackChange?: MediaSlackChange
}
export type Activity = {
  id: string
  requestId: string
  actorName: string
  event: string
  note: string
  createdAt: string
}
export type BankEntry = {
  id: string
  date: string
  amountCents: number
  description: string
  account: string
  requestId?: string
}
export type EventFields = {
  name: string
  kind: string
  time: string
  leader: string
  howTo: string
}
export const EVENT_FIELD_LABELS: [keyof EventFields, string][] = [
  ["name", "Event name"],
  ["kind", "Kind of event"],
  ["time", "Date and time"],
  ["leader", "Speaker or host"],
  ["howTo", "How to join"]
]
export const emptyEventFields = (): EventFields => ({
  name: "",
  kind: "",
  time: "",
  leader: "",
  howTo: ""
})
export function hasEventFields(fields?: Partial<EventFields>) {
  return EVENT_FIELD_LABELS.some(([key]) => fields?.[key]?.trim())
}
export function eventFieldsText(fields: EventFields) {
  return EVENT_FIELD_LABELS.filter(([key]) => fields[key])
    .map(([key, label]) => `${label}: ${fields[key]}`)
    .join("\n")
}
export type EventOption = {
  id: string
  title: string
  details: string
  fields: EventFields
  description: string
  registrationUrl: string // Prefills the request's "Link to include".
  postedBy: string
}
export type Cash = {
  relayCents: number
  relayAsOf: string
  reconsiderCents: number
  reconsiderAsOf: string
  reconsiderEstimated: boolean
  source: string
}
export type Bootstrap = {
  user: Person
  approverId: string
  people: Person[]
  events: EventOption[]
  requests: WorkflowRequest[]
  instagramPosts: InstagramPost[] // Recent posts, for filling in published links.
  drafts: WorkflowRequest[] // The signed-in user's own unsent media drafts.
  activity: Activity[]
  bankEntries: BankEntry[]
  cash: Cash | null
  demo: boolean
  integrations: { slack: boolean; sheets: boolean; pending: number }
}
export class WorkflowError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new WorkflowError("Invalid request details.")
  return value as Record<string, unknown>
}
export function text(
  value: unknown,
  label: string,
  required = false,
  max = 8000
): string {
  if (value != null && typeof value !== "string")
    throw new WorkflowError(`${label} must be text.`)
  const result = (value as string | undefined)?.trim() ?? ""
  if ((required && !result) || result.length > max)
    throw new WorkflowError(
      `${label} ${!result ? "is required" : "is too long"}.`
    )
  return result
}
export function cents(value: unknown): number {
  const n =
    typeof value === "string" && /^\d+(\.\d{1,2})?$/.test(value)
      ? Math.round(Number(value) * 100)
      : value
  if (!Number.isSafeInteger(n) || Number(n) <= 0 || Number(n) > 100_000_000)
    throw new WorkflowError(
      "Enter a positive USD amount with no more than two decimal places."
    )
  return Number(n)
}
export function date(value: unknown, label = "Date", required = true): string {
  const v = text(value, label, required, 10)
  if (!v && !required) return ""
  const parsed = new Date(v + "T12:00:00Z")
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== v
  )
    throw new WorkflowError(`${label} must be a valid date.`)
  return v
}
export function url(
  value: unknown,
  label = "Link",
  assetsOnly = false
): string {
  const v = text(value, label, false, 2000)
  if (!v) return ""
  let u: URL
  try {
    u = new URL(v)
  } catch {
    throw new WorkflowError(`${label} must be a full HTTPS link.`)
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    (assetsOnly &&
      ![
        "drive.google.com",
        "docs.google.com",
        "canva.com",
        "www.canva.com"
      ].includes(u.hostname))
  )
    throw new WorkflowError(
      assetsOnly
        ? `${label} must link to Google Drive or Canva.`
        : `${label} must be a full HTTPS link.`
    )
  return u.href
}
function strings(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 10)
    throw new WorkflowError("Choose the requested platforms.")
  return value.map((v) => text(v, "Platform", true, 80))
}
// Headline and legacy body copy now live in the post caption.
export function mediaPostCaption(media: {
  headline?: string
  body?: string
  caption?: string
}) {
  return [
    ...new Set(
      [media.headline?.trim(), media.body?.trim(), media.caption?.trim()].filter(
        Boolean
      )
    )
  ].join("\n\n")
}
function parseEventFields(
  type: string,
  value: unknown,
  legacyDetails: unknown
): Pick<MediaBrief, "eventDetails" | "eventFields"> {
  if (type !== "event" || value == null)
    return { eventDetails: text(legacyDetails, "Event details") }
  const v = object(value)
  const fields: EventFields = {
    name: text(v.name, "Event name", false, 300),
    kind: text(v.kind, "Kind of event", false, 150),
    time: text(v.time, "Date and time", false, 300),
    leader: text(v.leader, "Speaker or host", false, 1000),
    howTo: text(v.howTo, "How to join", false, 2000)
  }
  return hasEventFields(fields)
    ? { eventDetails: eventFieldsText(fields), eventFields: fields }
    : { eventDetails: "" }
}
// Unanswered questions stay off the record, so older requests do not change.
function parseQuestions(v: Record<string, unknown>) {
  const answers: Partial<Record<(typeof MEDIA_QUESTIONS)[number]["key"], string>> = {}
  for (const { key, label } of MEDIA_QUESTIONS) {
    const answer = text(v[key], label, false, 2000)
    if (answer) answers[key] = answer
  }
  return answers
}
export function parseMedia(value: unknown): MediaBrief {
  const v = object(value)
  const type = text(v.type, "Request type", true)
  if (!["event", "announcement", "campaign", "educational"].includes(type))
    throw new WorkflowError("Choose a request type.")
  const links = Array.isArray(v.links) ? v.links : []
  if (links.length > 20)
    throw new WorkflowError("Use at most 20 supporting links.")
  const caption = text(
    mediaPostCaption({
      headline: text(v.headline, "Headline", false, 1000),
      body: text(v.body, "Legacy body"),
      caption: text(v.caption, "Post caption", false, 20002)
    }),
    "Post caption",
    false,
    21004
  )
  const assetOnly = v.assetOnly === true
  // Asset-only requests may skip copy: partner captions are optional.
  if (!assetOnly && v.needsCopyHelp !== true && !caption)
    throw new WorkflowError("Choose copywriting help or provide draft copy.")
  const postedByTbd = v.postedByTbd === true
  const dateLabel = assetOnly ? "Needed-by date" : "Posted-by date"
  if (postedByTbd && text(v.postedBy, dateLabel, false, 10))
    throw new WorkflowError(`Choose a ${dateLabel.toLowerCase()} or TBD, not both.`)
  if (!postedByTbd && !text(v.postedBy, dateLabel, false, 10))
    throw new WorkflowError(`Choose a ${dateLabel.toLowerCase()} or mark it TBD.`)
  const platforms = strings(
    v.platforms ?? [mediaPlatformChoices(assetOnly)[0]]
  )
  const assetChoices: readonly string[] = ASSET_PLATFORMS
  if (
    !platforms.length ||
    (assetOnly
      ? platforms.some((p) => !assetChoices.includes(p))
      : platforms.some((p) => assetChoices.includes(p)))
  )
    throw new WorkflowError(
      assetOnly
        ? "Choose N/A or a partner platform for an asset-only request."
        : "Partner and N/A platforms are only for asset-only requests."
    )
  const formats =
    v.formats === undefined
      ? [text(v.format, "Media format", false, 100) || "Media to advise"]
      : strings(v.formats)
  if (
    !formats.length ||
    (v.formats !== undefined &&
      formats.some(
        (f) => !MEDIA_FORMATS.includes(f as (typeof MEDIA_FORMATS)[number])
      ))
  )
    throw new WorkflowError(
      "Choose at least one media format, or Media to advise."
    )
  // Early drafts kept an event registration link with the event fields; the
  // request's "Link to include" is now the only link.
  const draftRegistration =
    type === "event" && v.eventFields && typeof v.eventFields === "object"
      ? url(
          (v.eventFields as Record<string, unknown>).registrationUrl,
          "Registration link"
        )
      : ""
  const destinationUrl =
    url(v.destinationUrl, "Link to include") || draftRegistration
  const linkPlacement =
    text(
      v.linkPlacement,
      "Where to include the link",
      Boolean(destinationUrl) && !draftRegistration,
      1000
    ) || (draftRegistration ? "Event registration link" : "")
  if (linkPlacement && !destinationUrl)
    throw new WorkflowError(
      "Add the destination URL for the link instructions."
    )
  const uniqueFormats = [...new Set(formats)]
  if (uniqueFormats.includes("Media to advise") && uniqueFormats.length > 1)
    throw new WorkflowError("Choose specific formats or Media to advise.")
  return {
    type: type as MediaBrief["type"],
    team: text(v.team, "Team / project", true, 150),
    brief: text(v.brief, type === "event" ? "Event description" : "Idea / brief", true),
    postedBy: postedByTbd ? "" : date(v.postedBy, dateLabel),
    postedByTbd,
    assetOnly,
    placeholder: v.placeholder === true,
    urgent: v.urgent === true,
    platforms,
    formats: uniqueFormats,
    format: uniqueFormats.join(", "),
    destinationUrl,
    linkPlacement,
    needsCopyHelp: v.needsCopyHelp === true,
    headline: "",
    caption,
    usageNotes: text(v.usageNotes, "Usage notes", false, 10000),
    additionalDetails: text(v.additionalDetails, "Additional details", false, 10000),
    ...parseQuestions(v),
    links: links
      .map((l) => {
        const x = object(l)
        return {
          label:
            text(x.label, "Link label", false, 150) || "Supporting material",
          url: url(x.url, "Supporting material", true)
        }
      })
      .filter((l) => l.url),
    eventId: text(v.eventId, "Event", false, 200),
    ...parseEventFields(type, v.eventFields, v.eventDetails),
    productionOwnerId: "",
    publisherId: "",
    deliverables: []
  }
}
export function parseExpense(value: unknown): Expense {
  const v = object(value)
  return {
    purpose: text(v.purpose, "Purpose", true),
    amountCents: cents(v.amountCents),
    itemUrl: url(v.itemUrl, "Item / expense link"),
    expectedMonth: "",
    receiptUrl: ""
  }
}
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export function createRequest(
  input: unknown,
  actor: Person,
  now = new Date()
): WorkflowRequest {
  const v = object(input)
  if (v.kind !== "media" && v.kind !== "expense")
    throw new WorkflowError("Choose a request workflow.")
  const id = text(v.id, "Request ID", true, 36)
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id
    )
  )
    throw new WorkflowError("Invalid request ID.")
  return {
    id,
    kind: v.kind,
    requesterId: actor.id,
    requesterName: actor.name,
    requesterEmail: actor.email,
    title: text(
      v.title,
      v.kind === "media" ? "Idea name" : "Expense",
      true,
      180
    ),
    status: v.kind === "media" ? "submitted" : "pending",
    revision: 1,
    submittedAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...(v.kind === "media"
      ? { media: parseMedia(v.media) }
      : { expense: parseExpense(v.expense) })
  }
}
export const isDraft = (r: Pick<WorkflowRequest, "status">) =>
  r.status === DRAFT_STATUS
export function canRead(
  r: WorkflowRequest,
  actorId: string,
  approverId: string
) {
  // Drafts are private to their creator, including from the approver.
  if (isDraft(r)) return r.requesterId === actorId
  return (
    r.kind === "media" || r.requesterId === actorId || actorId === approverId
  )
}
// What the queue, calendar and every list built from them may show.
export const isQueueRequest = (r: WorkflowRequest) =>
  !r.deletedAt && !isDraft(r)
// A person's own unsent drafts, most recently saved first.
export function ownDrafts(rows: WorkflowRequest[], actorId: string) {
  return rows
    .filter(
      (r) =>
        r.kind === "media" &&
        isDraft(r) &&
        !r.deletedAt &&
        r.requesterId === actorId
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
// Lenient version of parseMedia for "Save draft": keeps whatever is filled in,
// checks only types and sizes, and never invents a date. Sending the draft runs
// the strict parseMedia.
export function parseMediaDraft(value: unknown): MediaBrief {
  const v = object(value)
  const typeText = text(v.type, "Request type", false, 40)
  const type = (
    ["event", "announcement", "campaign", "educational"].includes(typeText)
      ? typeText
      : "announcement"
  ) as MediaBrief["type"]
  const assetOnly = v.assetOnly === true
  const postedByTbd = v.postedByTbd === true
  const list = (raw: unknown, label: string) => {
    if (raw == null) return []
    if (!Array.isArray(raw) || raw.length > 10)
      throw new WorkflowError(`${label} has too many choices.`)
    return raw.map((item) => text(item, label, true, 100))
  }
  const platforms = list(v.platforms, "Platforms")
  const formats = [...new Set(list(v.formats, "Formats"))]
  const links = Array.isArray(v.links) ? v.links : []
  if (links.length > 20)
    throw new WorkflowError("Use at most 20 supporting links.")
  const destinationUrl = text(v.destinationUrl, "Link to include", false, 2000)
  return {
    type,
    team: text(v.team, "Team / project", false, 150),
    brief: text(v.brief, "Idea / brief"),
    postedBy: postedByTbd ? "" : text(v.postedBy, "Date", false, 10),
    postedByTbd,
    assetOnly,
    placeholder: v.placeholder === true,
    urgent: v.urgent === true,
    platforms: platforms.length ? platforms : [mediaPlatformChoices(assetOnly)[0]],
    formats: formats.length ? formats : ["Media to advise"],
    format: (formats.length ? formats : ["Media to advise"]).join(", "),
    destinationUrl,
    linkPlacement: text(v.linkPlacement, "Where to include the link", false, 1000),
    needsCopyHelp: v.needsCopyHelp === true,
    headline: "",
    caption: text(v.caption, "Post caption", false, 21004),
    usageNotes: text(v.usageNotes, "Usage notes", false, 10000),
    additionalDetails: text(v.additionalDetails, "Additional details", false, 10000),
    ...parseQuestions(v),
    links: links.map((l) => {
      const x = object(l)
      return {
        label: text(x.label, "Link label", false, 150) || "Supporting material",
        url: text(x.url, "Supporting material", false, 2000)
      }
    }).filter((l) => l.url),
    eventId: text(v.eventId, "Event", false, 200),
    ...parseEventFields(type, v.eventFields, v.eventDetails),
    productionOwnerId: "",
    publisherId: "",
    deliverables: []
  }
}
// Create a draft, or update the creator's existing draft. No required-field
// checks, no Slack jobs: the strict checks run when the draft is sent.
export function saveDraft(
  existing: WorkflowRequest | undefined,
  input: unknown,
  actor: Person,
  now = new Date()
): { record: WorkflowRequest; event: string } {
  const v = object(input)
  const title = text(v.title, "Idea name", false, 180)
  const media = parseMediaDraft(v.media ?? {})
  if (!existing) {
    const id = text(v.id, "Request ID", true, 36)
    if (!UUID.test(id)) throw new WorkflowError("Invalid request ID.")
    return {
      event: "draft_saved",
      record: {
        id,
        kind: "media",
        requesterId: actor.id,
        requesterName: actor.name,
        requesterEmail: actor.email,
        title,
        status: DRAFT_STATUS,
        revision: 1,
        submittedAt: now.toISOString(),
        updatedAt: now.toISOString(),
        media
      }
    }
  }
  if (!isDraft(existing) || existing.kind !== "media" || existing.deletedAt)
    throw new WorkflowError("This request has already been sent.", 409)
  if (existing.requesterId !== actor.id)
    throw new WorkflowError("Request not found.", 404)
  if (v.revision !== existing.revision)
    throw new WorkflowError(
      "This draft changed in another window. Reload it before saving.",
      409
    )
  return {
    event: "draft_saved",
    record: {
      ...existing,
      title,
      media,
      requesterName: actor.name,
      requesterEmail: actor.email,
      revision: existing.revision + 1,
      updatedAt: now.toISOString()
    }
  }
}
// Send a saved draft through the normal submission checks.
export function sendDraft(
  existing: WorkflowRequest,
  input: unknown,
  actor: Person,
  now = new Date()
): WorkflowRequest {
  if (!isDraft(existing) || existing.deletedAt)
    throw new WorkflowError("This request has already been sent.", 409)
  if (existing.requesterId !== actor.id)
    throw new WorkflowError("Request not found.", 404)
  const sent = createRequest(input, actor, now)
  if (sent.kind !== "media" || sent.id !== existing.id)
    throw new WorkflowError("Invalid request ID.")
  return {
    ...sent,
    revision: existing.revision + 1,
    submittedAt: now.toISOString()
  }
}
// Show every stage; validate its prerequisites when saving rather than hide it.
// Asset-only requests end at Delivered; posted requests end at Published.
export function mediaStages(assetOnly?: boolean): Status[] {
  return MEDIA_STATUSES.filter((stage) =>
    assetOnly ? stage !== "posted" : stage !== "delivered"
  )
}
export type PublicationField = "assetUrl" | "postedDate"
export const PUBLICATION_FIELD_LABELS: Record<PublicationField, string> = {
  assetUrl: "Final asset link",
  postedDate: "Actual posting date"
}
function listLabels(labels: string[]) {
  return labels.length < 2
    ? labels.join("")
    : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`
}
// Name the publication fields a media save still needs, so the form can
// point at them instead of failing with a general message.
export function missingPublicationFields(
  current: Status,
  desired: Status,
  assetOnly: boolean | undefined,
  details: Partial<Record<PublicationField | "publishedUrl" | "linkedinUrl", unknown>>
): { fields: PublicationField[]; message: string } | null {
  const has = (key: PublicationField) =>
    typeof details[key] === "string" && Boolean((details[key] as string).trim())
  const hasLink = [details.publishedUrl, details.linkedinUrl].some(
    (link) => typeof link === "string" && link.trim()
  )
  const needed = new Set<PublicationField>()
  if (desired === "ready_to_post" || desired === "delivered")
    needed.add("assetUrl")
  // Any stage can move to Published once the posting date is recorded.
  // The link is optional: Instagram's is found from the analytics refresh.
  if (!assetOnly && (desired === "posted" || hasLink)) {
    needed.add("postedDate")
  }
  const fields = (["assetUrl", "postedDate"] as const).filter(
    (key) => needed.has(key) && !has(key)
  )
  if (fields.length) {
    const names = listLabels(fields.map((key) => PUBLICATION_FIELD_LABELS[key]))
    return {
      fields,
      message:
        desired !== current &&
        ["ready_to_post", "delivered", "posted"].includes(desired)
          ? `To move this to ${STATUS_LABELS[desired]}, add the ${names}.`
          : `Add the ${names} to record publication.`
    }
  }
  return null
}
export function mediaNextStatuses(status: Status, assetOnly?: boolean): Status[] {
  return status === "posted"
    ? []
    : mediaStages(assetOnly).filter((stage) => stage !== status)
}
function linkedinLink(value: unknown) {
  const link = url(value, "LinkedIn post link")
  if (link && !/(^|\.)linkedin\.com$/.test(new URL(link).hostname))
    throw new WorkflowError("The LinkedIn post link must be a linkedin.com address.")
  return link
}
export function applyChange(
  current: WorkflowRequest,
  input: unknown,
  actor: Person,
  approverId: string,
  people: Person[],
  now = new Date()
): { record: WorkflowRequest; event: string; note: string } {
  if (!canRead(current, actor.id, approverId))
    throw new WorkflowError("You do not have access to this expense.", 403)
  if (current.deletedAt)
    throw new WorkflowError("Request not found.", 404)
  const v = object(input)
  // Drafts are edited and sent from My drafts; here the creator can only delete.
  if (isDraft(current) && v.action !== "delete")
    throw new WorkflowError("Open this draft from My drafts to edit or send it.")
  if (v.revision !== current.revision)
    throw new WorkflowError(
      "This request has changed. Reload it before saving.",
      409
    )
  const action = text(v.action, "Action", true)
  const note = text(v.note, "Note")
  const record = structuredClone(current)
  const isApprover = actor.id === approverId
  const member = (id: string) => {
    if (id && !people.some((p) => p.id === id))
      throw new WorkflowError("Choose a current leadership team member.")
    return id
  }
  if (action === "delete") {
    if (record.kind !== "media")
      throw new WorkflowError("Only media requests can be deleted.")
    record.deletedAt = now.toISOString()
    record.deletedBy = actor.id
  } else if (action === "comment") {
    if (record.kind === "expense")
      throw new WorkflowError(
        "Discuss expense requests in Slack. Activity history is recorded automatically."
      )
    if (!note) throw new WorkflowError("Write a comment first.")
  } else if (record.kind === "media") {
    const m = record.media!
    if (record.status === "posted")
      throw new WorkflowError(
        "Posted requests retain their final record. Add a comment or create a follow-up request."
      )
    if (action === "media_save") {
      const desiredStatus = text(v.status, "Status", true) as Status
      if (
        desiredStatus !== current.status &&
        !mediaNextStatuses(current.status, m.assetOnly).includes(desiredStatus)
      )
        throw new WorkflowError(
          "That status change is not available from the current stage."
        )
      const ownerMissing =
        !v.ownerId &&
        ["assigned", "in_production", "director_review", "ready_to_post", "delivered"].includes(desiredStatus)
      // An unassigned owner is reported first by the status change below.
      if (m.deliverables.length <= 1 && !ownerMissing) {
        const missing = missingPublicationFields(
          current.status,
          desiredStatus,
          m.assetOnly,
          v.publication ? object(v.publication) : {}
        )
        if (missing) throw new WorkflowError(missing.message)
      }
      const publication = (v.publication || {}) as Record<string, unknown>
      if (
        !v.ownerId &&
        !m.assetOnly &&
        (desiredStatus === "posted" || publication.postedDate)
      )
        throw new WorkflowError("Select a media owner before recording publication.")
      // Validate the whole form in memory, then persist one revision and audit event.
      let result = applyChange(
        current,
        {
          revision: current.revision,
          ownerId: v.ownerId,
          ...(m.deliverables.length > 1
            ? { action: "production", deliverables: m.deliverables }
            : { action: "publication", publication: v.publication })
        },
        actor,
        approverId,
        people,
        now
      )
      if (result.record.status === "posted") {
        if (desiredStatus !== current.status && desiredStatus !== "posted")
          throw new WorkflowError(
            "Clear the publication record before moving to another status."
          )
      } else if (
        desiredStatus !== current.status &&
        desiredStatus !== result.record.status
      ) {
        result = applyChange(
          result.record,
          {
            revision: result.record.revision,
            action: "status",
            status: desiredStatus,
            note
          },
          actor,
          approverId,
          people,
          now
        )
      }
      result.record.revision = current.revision + 1
      return { record: result.record, event: "saved", note }
    } else if (action === "edit") {
      const edited = parseMedia(v.media)
      record.title = text(v.title, "Idea name", true, 180)
      record.media = {
        ...m,
        ...Object.fromEntries(MEDIA_QUESTIONS.map(({ key }) => [key, undefined])),
        ...edited,
        productionOwnerId: m.productionOwnerId,
        publisherId: m.publisherId,
        deliverables: m.deliverables
      }
      delete record.media.body
      if (
        edited.destinationUrl !== m.destinationUrl ||
        edited.linkPlacement !== m.linkPlacement
      ) {
        delete record.media.linkConfirmedAt
        delete record.media.linkConfirmedBy
      }
      const changed =
        record.title !== current.title ||
        JSON.stringify(record.media) !== JSON.stringify(m)
      // Saving the form without changes leaves in-progress work where it is.
      if (
        changed &&
        !["submitted", "needs_information", "cancelled"].includes(record.status)
      ) {
        record.status = "director_review"
        delete record.media.reviewedAt
        delete record.media.reviewedBy
      }
    } else if (action === "production" || action === "publication") {
      const publication =
        action === "publication" ? object(v.publication) : null
      let publicationPosted = false
      if (publication) {
        if (m.deliverables.length > 1)
          throw new WorkflowError(
            "This older request has several outputs. Retain its records and create separate requests for new work."
          )
        const publishedUrl = url(publication.publishedUrl, "Published link")
        const postedDate = date(publication.postedDate, "Posted date", false)
        const linkedinUrl = linkedinLink(publication.linkedinUrl)
        if ((publishedUrl || linkedinUrl) && !postedDate)
          throw new WorkflowError(
            "Add the actual posting date with the published link."
          )
        publicationPosted = Boolean(postedDate)
        if (publicationPosted && m.assetOnly)
          throw new WorkflowError(
            "IPN does not post asset-only requests. Mark them Delivered instead."
          )
        const old = m.deliverables[0]
        v.deliverables = [
          {
            ...publication,
            id: old?.id || `publication-${record.id}`,
            name: record.title.slice(0, 150),
            platform: m.platforms.join(", ").slice(0, 80) || "Media to advise",
            format: mediaFormats(m).join(", ").slice(0, 80),
            assigneeId: "",
            status: publicationPosted
              ? "posted"
              : ["director_review", "ready_to_post"].includes(record.status)
                ? "review"
                : "planned"
          }
        ]
      }
      m.productionOwnerId = member(
        text(v.ownerId ?? v.productionOwnerId, "Media owner", false, 36)
      )
      // Retain the legacy keys for stored records; both duties use one owner.
      m.publisherId = m.productionOwnerId
      if (!Array.isArray(v.deliverables) || v.deliverables.length > 30)
        throw new WorkflowError("Use at most 30 deliverables.")
      m.deliverables = v.deliverables.map((value) => {
        const d = object(value)
        const status = text(d.status, "Deliverable status", true)
        if (
          !["planned", "in_production", "review", "ready", "posted"].includes(
            status
          )
        )
          throw new WorkflowError("Invalid deliverable status.")
        const deliverableId = text(d.id, "Deliverable ID", true, 80)
        const old = m.deliverables.find((x) => x.id === deliverableId)
        const assigneeId = member(
          text(d.assigneeId, "Deliverable owner", false, 36)
        )
        const ownerId = assigneeId || m.productionOwnerId
        const linkedinUrl = linkedinLink(d.linkedinUrl)
        const result: Deliverable = {
          id: deliverableId,
          name: text(d.name, "Deliverable name", true, 150),
          platform: text(d.platform, "Platform", true, 80),
          format: text(d.format, "Format", false, 80),
          assigneeId,
          publisherId: old?.status === "posted" ? old.publisherId : ownerId,
          scheduledDate: date(d.scheduledDate, "Scheduled date", false),
          status: status as Deliverable["status"],
          assetUrl: url(d.assetUrl, "Final asset link"),
          publishedUrl: url(d.publishedUrl, "Published link"),
          ...(linkedinUrl ? { linkedinUrl } : {}),
          postedDate: date(d.postedDate, "Posted date", false)
        }
        if (
          old?.status === "posted" &&
          JSON.stringify(old) !== JSON.stringify(result)
        )
          throw new WorkflowError(
            "Posted deliverables retain their final record."
          )
        if (status === "ready" && !result.assetUrl)
          throw new WorkflowError(
            "Add a final asset link before marking a deliverable ready."
          )
        if (status === "posted" && (!result.postedDate || !result.publisherId))
          throw new WorkflowError("Record the publisher and posted date.")
        return result
      })
      if (
        new Set(m.deliverables.map((d) => d.id)).size !== m.deliverables.length
      )
        throw new WorkflowError("Deliverable IDs must be unique.")
      if (
        current.media!.deliverables.some(
          (d) =>
            d.status === "posted" && !m.deliverables.some((n) => n.id === d.id)
        )
      )
        throw new WorkflowError("Retain posted deliverables.")
      if (
        ["director_review", "ready_to_post"].includes(record.status) &&
        m.deliverables.some(
          (d) =>
            d.assetUrl !==
            current.media!.deliverables.find((old) => old.id === d.id)?.assetUrl
        )
      ) {
        record.status = "director_review"
        delete m.reviewedAt
        delete m.reviewedBy
      }
      if (
        ["director_review", "ready_to_post"].includes(record.status) &&
        m.deliverables.some(
          (d) =>
            d.status !== "posted" && !["ready", "review"].includes(d.status)
        )
      ) {
        record.status = "assigned"
        delete m.reviewedAt
        delete m.reviewedBy
      }
      if (publicationPosted) record.status = "posted"
    } else if (action === "status") {
      const status = text(v.status, "Status", true) as Status
      if (!mediaNextStatuses(record.status, m.assetOnly).includes(status))
        throw new WorkflowError(
          m.assetOnly && status === "posted"
            ? "IPN does not post asset-only requests. Mark them Delivered instead."
            : !m.assetOnly && status === "delivered"
              ? "Delivered is only for asset-only requests."
              : "That status change is not available from the current stage."
        )
      if (status === "needs_information" && !note)
        throw new WorkflowError("Explain what information is needed.")
      if (["assigned", "in_production", "director_review", "ready_to_post", "delivered"].includes(status) && !m.productionOwnerId)
        throw new WorkflowError("Select a media owner first.")
      if (
        (status === "ready_to_post" || status === "delivered") &&
        (!m.deliverables.length || m.deliverables.some((d) => !d.assetUrl))
      )
        throw new WorkflowError(
          status === "delivered"
            ? "Add a final asset link before marking the asset delivered."
            : "Add a final asset link before the request is ready to publish."
        )
      if (
        status === "posted" &&
        (!m.deliverables.length ||
          m.deliverables.some((d) => d.status !== "posted"))
      )
        throw new WorkflowError(
          "Record publication for every deliverable first."
        )
      if (status !== "ready_to_post" && status !== "posted") {
        delete m.reviewedAt
        delete m.reviewedBy
      }
      record.status = status
      if (status === "accepted") {
        m.acceptedBy = actor.id
        m.acceptedAt = now.toISOString()
      }
      if (status === "ready_to_post") {
        m.reviewedBy = actor.id
        m.reviewedAt = now.toISOString()
      }
    } else throw new WorkflowError("Unknown media action.")
  } else {
    const e = record.expense!
    if (action === "edit") {
      if (!["pending", "approved", "rejected"].includes(record.status))
        throw new WorkflowError(
          "Purchased expenses retain their payment record."
        )
      const edited = parseExpense(v.expense)
      record.title = text(v.title, "Expense", true, 180)
      const material =
        record.title !== current.title ||
        edited.purpose !== e.purpose ||
        edited.amountCents !== e.amountCents ||
        edited.itemUrl !== e.itemUrl
      record.expense = {
        ...e,
        ...edited,
        expectedMonth: e.expectedMonth,
        receiptUrl: e.receiptUrl
      }
      if (material || record.status === "rejected") {
        record.status = "pending"
        delete record.expense.approvedBy
        delete record.expense.approvedAt
        delete record.expense.approvedAmountCents
      }
    } else if (action === "approve" || action === "reject") {
      if (!isApprover)
        throw new WorkflowError("Only Justin can approve expenses.", 403)
      if (record.status !== "pending")
        throw new WorkflowError("This request has already been reviewed.", 409)
      const month = text(v.expectedMonth, "Expected month", false, 7)
      if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
        throw new WorkflowError("Choose a valid expected spending month.")
      if (action === "reject" && !note)
        throw new WorkflowError("Add a reason for rejection.")
      record.status = action === "approve" ? "approved" : "rejected"
      e.expectedMonth = month
      if (action === "approve") {
        e.approvedBy = actor.id
        e.approvedAt = now.toISOString()
        e.approvedAmountCents = e.amountCents
      }
    } else if (action === "schedule") {
      if (!isApprover)
        throw new WorkflowError("Only Justin schedules spending.", 403)
      if (!["approved", "awaiting_reimbursement"].includes(record.status))
        throw new WorkflowError("Schedule an approved unpaid expense.")
      const month = text(v.expectedMonth, "Expected month", false, 7)
      if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
        throw new WorkflowError("Choose a valid expected month.")
      e.expectedMonth = month
    } else if (action === "purchase") {
      if (record.status !== "approved")
        throw new WorkflowError("Get approval before recording a purchase.")
      if (v.paymentMethod !== "ipn_card" && v.paymentMethod !== "personal")
        throw new WorkflowError("Choose how it was paid.")
      if (v.paymentMethod === "ipn_card" && !isApprover)
        throw new WorkflowError(
          "Justin records payments from IPN accounts.",
          403
        )
      const actual = cents(v.actualAmountCents)
      if (actual > (e.approvedAmountCents ?? 0))
        throw new WorkflowError(
          "The actual cost exceeds approval. Update the request and get approval again."
        )
      const purchased = date(v.purchaseDate, "Purchase date")
      if (
        purchased < e.approvedAt!.slice(0, 10) ||
        purchased > now.toISOString().slice(0, 10)
      )
        throw new WorkflowError(
          "Use a purchase date after approval and no later than today."
        )
      e.actualAmountCents = actual
      e.paymentMethod = v.paymentMethod
      e.purchaseDate = purchased
      e.receiptUrl = url(v.receiptUrl, "Receipt", true)
      e.account =
        v.paymentMethod === "ipn_card"
          ? text(v.account, "Payment account", true, 80)
          : "Personal"
      if (
        e.account !== "Personal" &&
        !["Relay", "Reconsider"].includes(e.account)
      )
        throw new WorkflowError("Choose Relay or Reconsider.")
      e.paidDate = v.paymentMethod === "ipn_card" ? purchased : ""
      record.status =
        v.paymentMethod === "personal" ? "awaiting_reimbursement" : "purchased"
    } else if (action === "reimburse") {
      if (!isApprover)
        throw new WorkflowError(
          "Only Justin records reimbursement payments.",
          403
        )
      if (record.status !== "awaiting_reimbursement")
        throw new WorkflowError("This expense is not awaiting reimbursement.")
      e.paidDate = date(v.paidDate, "Reimbursement date")
      if (
        e.paidDate < e.purchaseDate! ||
        e.paidDate > now.toISOString().slice(0, 10)
      )
        throw new WorkflowError(
          "Use a reimbursement date after the purchase and no later than today."
        )
      e.account = text(v.account, "Payment account", true, 80)
      if (!["Relay", "Reconsider"].includes(e.account))
        throw new WorkflowError("Choose Relay or Reconsider.")
      record.status = "reimbursed"
    } else if (action === "receipt") {
      if (
        !["purchased", "awaiting_reimbursement", "reimbursed"].includes(
          record.status
        )
      )
        throw new WorkflowError(
          "Add a receipt after purchasing the approved expense."
        )
      e.receiptUrl = url(v.receiptUrl, "Receipt", true)
      if (!e.receiptUrl) throw new WorkflowError("Add a receipt link.")
    } else if (action === "cancel") {
      if (!["pending", "approved", "rejected"].includes(record.status))
        throw new WorkflowError("Paid expenses cannot be cancelled.")
      record.status = "cancelled"
    } else if (action === "match") {
      if (!isApprover)
        throw new WorkflowError("Only Justin reconciles bank activity.", 403)
      if (!["purchased", "reimbursed"].includes(record.status))
        throw new WorkflowError(
          "Record the completed IPN payment before matching it."
        )
      e.bankTransactionId = text(
        v.bankTransactionId,
        "Bank transaction",
        true,
        100
      )
    } else throw new WorkflowError("Unknown expense action.")
  }
  record.revision += 1
  record.updatedAt = now.toISOString()
  return { record, event: action, note }
}
export function unpaidCents(r: WorkflowRequest) {
  return r.kind === "expense" &&
    ["approved", "awaiting_reimbursement"].includes(r.status)
    ? (r.expense!.actualAmountCents ?? r.expense!.amountCents)
    : 0
}
export function projectedCash(
  cash: Cash,
  records: WorkflowRequest[],
  request: WorkflowRequest
) {
  const others = records
    .filter((r) => r.id !== request.id)
    .reduce((n, r) => n + unpaidCents(r), 0)
  const amount = request.expense!.amountCents
  return {
    afterRequest: cash.relayCents - amount,
    afterCommitments: cash.relayCents - amount - others,
    otherCommitments: others
  }
}
export function usd(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(n / 100)
}
