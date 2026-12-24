import { createSign } from "node:crypto"
import type { createAdminClient } from "@/lib/supabase/admin"
import {
  projectedCash,
  STATUS_LABELS,
  usd,
  WorkflowError,
  type Cash,
  type WorkflowRequest
} from "./domain"
import type { IntegrationJob } from "./worker"
import {
  mediaOwnerId,
  mediaParentMessage,
  mediaThreadReplyMessage,
  shouldBroadcastMediaReply,
  shouldUpdateMediaParent,
  type SlackPersonRef
} from "./slack-media"
export { DIRECTOR_SLACK_ID } from "./slack-media"
type DB = ReturnType<typeof createAdminClient>
export const FINANCE_SHEET_ID = "1hG9oRgo19vH9HH54kYIWDy8YeJaQdUtNJdJAARpfnmE"
export const APPROVER_SLACK_ID = "U061Z7YC3DX"
const site = () =>
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://members.intercollegiatepsychedelics.net"
export function requestUrl(r: WorkflowRequest) {
  return `${site()}/dashboard/admin/${r.kind === "media" ? "media" : "expenses"}?request=${encodeURIComponent(r.id)}`
}
export function integrationReady() {
  return {
    slack:
      process.env.WORKFLOW_INTEGRATION_MODE === "live" &&
      !!process.env.WORKFLOW_SLACK_BOT_TOKEN,
    sheets:
      process.env.WORKFLOW_INTEGRATION_MODE === "live" &&
      !!(
        process.env.WORKFLOW_GOOGLE_CLIENT_EMAIL &&
        process.env.WORKFLOW_GOOGLE_PRIVATE_KEY
      )
  }
}
export { verifySlack } from "./slack-signature"
// Some Slack methods, such as users.lookupByEmail, reject JSON and need a form body.
export async function slack(
  method: string,
  body: unknown,
  options: { form?: boolean } = {}
) {
  const token = process.env.WORKFLOW_SLACK_BOT_TOKEN
  if (!integrationReady().slack) throw new Error("Slack bot setup is pending.")
  const response = await fetch(`https://slack.com/api/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": options.form
        ? "application/x-www-form-urlencoded"
        : "application/json; charset=utf-8"
    },
    body: options.form
      ? new URLSearchParams(body as Record<string, string>)
      : JSON.stringify(body),
    signal: AbortSignal.timeout(2000)
  })
  const result = await response.json()
  if (!response.ok || !result.ok)
    throw new Error(`Slack delivery failed: ${result.error || response.status}`)
  return result
}
const escapeSlack = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
export async function expenseMessage(
  r: WorkflowRequest,
  cash: Cash | null,
  records: WorkflowRequest[]
) {
  const e = r.expense!
  const fields = [
    `*Submitter*\n${escapeSlack(r.requesterName)}`,
    `*Cost*\n${usd(e.amountCents)}`,
    `*Expense*\n${escapeSlack(r.title)}`,
    `*Status*\n${STATUS_LABELS[r.status]}`
  ]
  let balances =
    "Cash projection unavailable right now."
  if (cash) {
    const p = projectedCash(cash, records, r)
    balances = `Recorded Relay cash as of ${cash.relayAsOf}: *${usd(cash.relayCents)}*\nAfter this proposed purchase: *${usd(p.afterRequest)}*\nAfter this and other approved unpaid commitments: *${usd(p.afterCommitments)}*\nReconsider-held funds${cash.reconsiderEstimated ? " (estimated)" : ""} as of ${cash.reconsiderAsOf}: ${usd(cash.reconsiderCents)}`
  }
  const actions: Record<string, unknown>[] = [
    {
      type: "button",
      text: { type: "plain_text", text: "Open in Portal" },
      url: requestUrl(r)
    }
  ]
  if (r.status === "pending")
    actions.unshift(
      {
        type: "button",
        text: { type: "plain_text", text: "Approve" },
        style: "primary",
        action_id: "ipn_expense_approve",
        value: `${r.id}:${r.revision}`
      },
      {
        type: "button",
        text: { type: "plain_text", text: "Reject" },
        style: "danger",
        action_id: "ipn_expense_reject",
        value: `${r.id}:${r.revision}`
      }
    )
  return {
    text: `Expense ${STATUS_LABELS[r.status]}: ${r.title} (${usd(e.amountCents)})`,
    parse: "none",
    unfurl_links: false,
    unfurl_media: false,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `<@${APPROVER_SLACK_ID}> · Expense submission`
        }
      },
      {
        type: "section",
        fields: fields.map((text) => ({ type: "mrkdwn", text }))
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Purpose*\n${escapeSlack(e.purpose).slice(0, 2500)}${e.itemUrl ? `\n<${e.itemUrl}|Item / expense link>` : ""}`
        }
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text:
            r.status === "pending"
              ? balances
              : "The status is updated in the portal and tracker."
        }
      },
      { type: "actions", elements: actions }
    ]
  }
}
let googleToken: { value: string; expires: number } | null = null
async function googleAuth() {
  if (googleToken && googleToken.expires > Date.now() + 60_000)
    return googleToken.value
  const email = process.env.WORKFLOW_GOOGLE_CLIENT_EMAIL,
    key = process.env.WORKFLOW_GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n")
  if (!email || !key)
    throw new Error("Google Sheets service account setup is pending.")
  const now = Math.floor(Date.now() / 1000)
  const encode = (v: unknown) =>
    Buffer.from(JSON.stringify(v)).toString("base64url")
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iss: email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`
  const signature = createSign("RSA-SHA256")
    .update(unsigned)
    .sign(key, "base64url")
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`
    }),
    signal: AbortSignal.timeout(10000)
  })
  const data = await response.json()
  if (!response.ok || !data.access_token)
    throw new Error("Unable to authenticate Google Sheets service account.")
  googleToken = {
    value: data.access_token,
    expires: Date.now() + Number(data.expires_in) * 1000
  }
  return googleToken.value
}
async function sheets(path: string, method = "GET", body?: unknown) {
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${process.env.WORKFLOW_FINANCE_SHEET_ID || FINANCE_SHEET_ID}/${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${await googleAuth()}`,
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000)
    }
  )
  if (!response.ok)
    throw new Error(`Finance tracker request failed (${response.status}).`)
  return response.json()
}
async function values(range: string) {
  return (await sheets(`values/${encodeURIComponent(range)}`)).values ?? []
}
function serial(day: string | undefined) {
  if (!day) return ""
  return (
    (Date.parse(day.slice(0, 10) + "T00:00:00Z") - Date.UTC(1899, 11, 30)) /
    86400000
  )
}
function fromSerial(value: unknown) {
  if (typeof value === "number")
    return new Date(Date.UTC(1899, 11, 30) + value * 86400000)
      .toISOString()
      .slice(0, 10)
  const s = String(value || "")
  const parsed = new Date(s)
  return Number.isNaN(parsed.getTime()) ? s : parsed.toISOString().slice(0, 10)
}
const isDate = (v: unknown) =>
  typeof v === "number" || (typeof v === "string" && !Number.isNaN(Date.parse(v)))
export async function readCash(): Promise<Cash | null> {
  if (!integrationReady().sheets) return null
  const rows = await values("Accounts!A5:F60")
  const relay = rows.find(
    (r: unknown[]) => r[0] === "Relay Financial" || r[0] === "Relay"
  )
  // Match the label start, not the whole label, and require a dated row so a
  // summary line with no date (such as "Included in forecast start?") is skipped.
  const held = rows.find(
    (r: unknown[]) =>
      /^(Reconsider-held funds|Estimated current)/.test(String(r[0])) &&
      isDate(r[2])
  )
  const money = (v: unknown) =>
    Math.round(Number(String(v).replace(/[^\d.-]/g, "")) * 100)
  if (
    !relay ||
    !held ||
    !Number.isFinite(money(relay[1])) ||
    !Number.isFinite(money(held[1]))
  )
    throw new Error("Finance account balances are unavailable.")
  return {
    relayCents: money(relay[1]),
    relayAsOf: fromSerial(relay[2]),
    reconsiderCents: money(held[1]),
    reconsiderAsOf: fromSerial(held[2]),
    reconsiderEstimated: true,
    source: "IPN Finance Dashboard & Forecast"
  }
}
async function expenseRequestRow(id: string) {
  const ids = await values(`'Expense Requests'!A6:A1000`)
  const index = ids.findIndex((r: unknown[]) => r[0] === id)
  if (index >= 0) return index + 6
  const row = ids.length + 6
  if (row > 1000)
    throw new Error("Expense Requests needs more rows before sync can continue.")
  return row
}
export async function syncExpense(r: WorkflowRequest) {
  const e = r.expense!
  const approved =
    !!e.approvedAt && !["pending", "rejected", "cancelled"].includes(r.status)
  const row = await expenseRequestRow(r.id)
  const data = [
    r.id,
    r.submittedAt,
    r.requesterName,
    r.title,
    e.purpose,
    e.amountCents / 100,
    e.itemUrl,
    approved
      ? "Approved"
      : r.status === "rejected"
        ? "Rejected"
        : r.status === "cancelled"
          ? "Cancelled"
          : "Pending",
    e.approvedBy || "",
    e.approvedAt || "",
    e.expectedMonth ? serial(e.expectedMonth + "-01") : "",
    STATUS_LABELS[r.status],
    e.actualAmountCents ? e.actualAmountCents / 100 : "",
    serial(e.purchaseDate),
    e.account || "",
    serial(e.paidDate),
    e.receiptUrl,
    requestUrl(r),
    r.updatedAt,
    e.bankTransactionId || "",
    r.revision
  ]
  // The bank row in Transactions is the only cash record. Match Request ID at close.
  await sheets("values:batchUpdate", "POST", {
    valueInputOption: "RAW",
    data: [{ range: `'Expense Requests'!A${row}:U${row}`, values: [data] }]
  })
  return { requestRow: row }
}
// Expense notices describe the request's current status, so an old or replaced
// notice would repeat or contradict a newer one. Close those instead of posting.
const STALE_NOTICE_MS = 48 * 3600_000
export function staleSlackNotice(
  job: Pick<IntegrationJob, "target" | "payload" | "created_at">,
  r: WorkflowRequest
) {
  if (r.kind !== "expense" || !["slack_expense", "slack_dm"].includes(job.target))
    return ""
  if ((job.payload?.revision ?? r.revision) < r.revision)
    return "Replaced by a newer update"
  if (Date.now() - Date.parse(job.created_at) > STALE_NOTICE_MS)
    return "Older than 48 hours"
  return ""
}
export async function deliverJob(db: DB, job: IntegrationJob) {
  const { data: stored } = await db
    .from("leadership_requests")
    .select("data")
    .eq("id", job.request_id)
    .single()
  if (!stored) throw new Error("Request is no longer available.")
  const r = stored.data as WorkflowRequest
  if (r.deletedAt) return { skipped: "Request deleted" }
  const stale = staleSlackNotice(job, r)
  if (stale) return { skipped: stale }
  if (job.target === "sheets") return syncExpense(r)
  if (job.target === "slack_expense") {
    const channel = process.env.WORKFLOW_EXPENSE_SLACK_CHANNEL_ID
    if (!channel) throw new Error("Expense Slack channel setup is pending.")
    const { data: all } = await db
      .from("leadership_requests")
      .select("data")
      .eq("kind", "expense")
    // Balances only appear on pending notices, and a notice posts without them if the tracker is down.
    const cash = r.status === "pending" ? await readCash().catch(() => null) : null
    const message = await expenseMessage(
      r,
      cash,
      (all ?? []).map((a) => a.data as WorkflowRequest)
    )
    const result = await slack("chat.postMessage", {
      channel,
      client_msg_id: job.id,
      ...message
    })
    return { channel: result.channel, ts: result.ts }
  }
  if (job.target === "slack_media") {
    return deliverMediaSlack(db, job, r)
  }
  const { data: settings } = await db
    .from("leadership_workflow_settings")
    .select("slack_user_ids")
    .eq("singleton", true)
    .single()
  let userId = settings?.slack_user_ids?.[job.recipient_id!]
  if (!userId) {
    const { data: p } = await db
      .from("profiles")
      .select("email")
      .eq("id", job.recipient_id!)
      .single()
    if (!p?.email) return { skipped: "Recipient has no email to find in Slack" }
    try {
      const lookup = await slack(
        "users.lookupByEmail",
        { email: p.email },
        { form: true }
      )
      userId = lookup.user.id
    } catch (e) {
      // Not in the workspace is final; any other failure retries.
      if (e instanceof Error && e.message.endsWith("users_not_found"))
        return { skipped: "Recipient is not in the Slack workspace" }
      throw e
    }
  }
  const opened = await slack("conversations.open", { users: userId })
  const message =
    r.kind === "expense"
      ? `Your expense request “${escapeSlack(r.title)}” is now *${STATUS_LABELS[r.status]}*.\n${usd(r.expense!.amountCents)} · <${requestUrl(r)}|View details and review notes>`
      : `Media request “${escapeSlack(r.title)}” needs information.\n<${requestUrl(r)}|Open the request and add the missing details>`
  const result = await slack("chat.postMessage", {
    channel: opened.channel.id,
    text: message,
    parse: "none",
    unfurl_links: false,
    client_msg_id: job.id
  })
  return { channel: result.channel, ts: result.ts }
}

type SlackRef = { channel: string; ts: string }
function slackRefFrom(value: unknown): SlackRef | null {
  if (!value || typeof value !== "object") return null
  const row = value as { channel?: unknown; ts?: unknown }
  if (
    typeof row.channel === "string" &&
    typeof row.ts === "string" &&
    row.channel &&
    row.ts
  )
    return { channel: row.channel, ts: row.ts }
  return null
}
async function persistMediaSlackRef(
  db: DB,
  requestId: string,
  channel: string,
  ts: string
) {
  const merge = async (revision: number, data: WorkflowRequest) => {
    if (data.slackTs) return true
    const next = { ...data, slackChannel: channel, slackTs: ts }
    const { data: updated } = await db
      .from("leadership_requests")
      .update({ data: next })
      .eq("id", requestId)
      .eq("revision", revision)
      .select("id")
    return !!(updated && updated.length)
  }
  const { data: row } = await db
    .from("leadership_requests")
    .select("data, revision")
    .eq("id", requestId)
    .single()
  if (!row?.data) return
  if (await merge(row.revision, row.data as WorkflowRequest)) return
  const { data: retry } = await db
    .from("leadership_requests")
    .select("data, revision")
    .eq("id", requestId)
    .single()
  if (retry?.data) await merge(retry.revision, retry.data as WorkflowRequest)
}
async function findLegacyMediaThread(db: DB, requestId: string) {
  const { data } = await db
    .from("leadership_integration_jobs")
    .select("event, result, created_at")
    .eq("request_id", requestId)
    .eq("target", "slack_media")
    .eq("state", "done")
    .order("created_at")
  const refs = (data ?? []).map((job) => ({
    event: job.event as string,
    ref: slackRefFrom(job.result)
  }))
  return (
    refs.find((job) => job.event === "submitted" && job.ref)?.ref ||
    refs.find((job) => job.ref)?.ref ||
    null
  )
}
async function loadProfile(
  db: DB,
  id: string
): Promise<{ id: string; name: string; email: string } | null> {
  if (!id) return null
  const { data } = await db
    .from("profiles")
    .select("id, first_name, last_name, email")
    .eq("id", id)
    .maybeSingle()
  if (!data) return null
  return {
    id: data.id,
    name:
      [data.first_name, data.last_name].filter(Boolean).join(" ") || "IPN member",
    email: data.email || ""
  }
}
async function resolveSlackUserId(db: DB, profileId: string) {
  if (!profileId) return
  const { data: settings } = await db
    .from("leadership_workflow_settings")
    .select("slack_user_ids")
    .eq("singleton", true)
    .single()
  const mapped = settings?.slack_user_ids?.[profileId]
  if (typeof mapped === "string" && mapped) return mapped
  const profile = await loadProfile(db, profileId)
  if (!profile?.email) return
  try {
    const lookup = await slack("users.lookupByEmail", { email: profile.email })
    const userId = lookup.user?.id
    return typeof userId === "string" ? userId : undefined
  } catch {
    return
  }
}
async function slackPerson(
  db: DB,
  profileId: string,
  fallbackName?: string
): Promise<SlackPersonRef | undefined> {
  if (!profileId && !fallbackName) return
  const profile = profileId ? await loadProfile(db, profileId) : null
  const name = profile?.name || fallbackName
  if (!name) return
  const slackId = profileId ? await resolveSlackUserId(db, profileId) : undefined
  return { name, slackId }
}
async function deliverMediaSlack(
  db: DB,
  job: IntegrationJob,
  latest: WorkflowRequest
) {
  const channel = process.env.WORKFLOW_MEDIA_SLACK_CHANNEL_ID || "C088ZJBM0QY"
  const snapshot = (job.payload as WorkflowRequest | undefined) || latest
  const change = snapshot.slackChange
  const owner = await slackPerson(db, mediaOwnerId(snapshot))
  const submitter = await slackPerson(
    db,
    snapshot.requesterId,
    snapshot.requesterName
  )
  let thread =
    slackRefFrom({
      channel: latest.slackChannel,
      ts: latest.slackTs
    }) || (await findLegacyMediaThread(db, job.request_id))
  if (thread && !latest.slackTs)
    await persistMediaSlackRef(db, job.request_id, thread.channel, thread.ts)
  const parentRequest = latest.media ? latest : snapshot
  if (job.event === "submitted") {
    if (thread) return { channel: thread.channel, ts: thread.ts, parent: true }
    const result = await slack("chat.postMessage", {
      channel,
      client_msg_id: job.id,
      ...mediaParentMessage(snapshot, {
        tagDirector: true,
        ownerName: owner?.name
      })
    })
    await persistMediaSlackRef(db, job.request_id, result.channel, result.ts)
    return { channel: result.channel, ts: result.ts, parent: true }
  }
  if (!change || !shouldUpdateMediaParent(change))
    return { skipped: "No Slack media update" }
  if (!thread) {
    const result = await slack("chat.postMessage", {
      channel,
      client_msg_id: `${job.id}:parent`,
      ...mediaParentMessage(parentRequest, {
        tagDirector: false,
        ownerName: owner?.name
      })
    })
    thread = { channel: result.channel, ts: result.ts }
    await persistMediaSlackRef(db, job.request_id, thread.channel, thread.ts)
  } else {
    await slack("chat.update", {
      channel: thread.channel,
      ts: thread.ts,
      ...mediaParentMessage(parentRequest, {
        tagDirector: false,
        ownerName: owner?.name
      })
    })
  }
  const reply = await slack("chat.postMessage", {
    channel: thread.channel,
    thread_ts: thread.ts,
    client_msg_id: job.id,
    ...(shouldBroadcastMediaReply(change) ? { reply_broadcast: true } : {}),
    ...mediaThreadReplyMessage(change, { submitter, owner })
  })
  return { channel: reply.channel, ts: reply.ts, thread_ts: thread.ts }
}
export function parseSlackAction(raw: string) {
  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(new URLSearchParams(raw).get("payload") || "")
  } catch {
    throw new WorkflowError("Invalid Slack payload.")
  }
  return payload
}
