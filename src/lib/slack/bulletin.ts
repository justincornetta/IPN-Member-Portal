import "server-only"

import { KIND_COPY, type BulletinKind } from "@/lib/bulletin/posts"

type BulletinSlackEvent = "submitted" | "edited" | "published" | "reported"

const HEADINGS: Record<BulletinSlackEvent, string> = {
  submitted: "New bulletin post to review",
  edited: "Edited bulletin post to review",
  published: "New on the community bulletin",
  reported: "A bulletin post was reported",
}

const escapeSlack = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** Best effort: posting to the bulletin never fails because Slack did. No webhook, no message. */
export async function sendBulletinSlackNotification(
  event: BulletinSlackEvent,
  post: { id: string; kind: BulletinKind; title: string; author: string; note?: string },
) {
  const webhookUrl = process.env.SLACK_BULLETIN_WEBHOOK_URL
  if (!webhookUrl) return
  const site = (process.env.DEPLOY_PRIME_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "")
  const href = event === "published" ? `${site}/dashboard/bulletin/${post.id}` : `${site}/dashboard/bulletin?view=review`
  const lines = [`*${escapeSlack(post.title)}*`, `${KIND_COPY[post.kind].label}, from ${escapeSlack(post.author)}`]
  if (post.note) lines.push(`Reason: ${escapeSlack(post.note)}`)
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        text: `${HEADINGS[event]}: ${escapeSlack(post.title)}`,
        blocks: [
          { type: "header", text: { type: "plain_text", text: HEADINGS[event] } },
          { type: "section", text: { type: "mrkdwn", text: lines.join("\n"), verbatim: true } },
          { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: event === "published" ? "Open post" : "Review" }, url: href }] },
        ],
      }),
    })
    if (!response.ok) console.error("[bulletin] Slack post failed", response.status, response.statusText)
  } catch (error) {
    console.error("[bulletin] Slack post failed:", error instanceof Error ? error.message : error)
  }
}
