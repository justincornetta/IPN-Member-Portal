import { PORTAL_UPDATES, type PortalUpdate } from "./portal-updates.ts"

/**
 * New portal features from merged pull requests.
 *
 * A pull request shows up only when it has the `member-update` label and its
 * description has a member-facing title, with an optional one-line summary:
 *
 *   Member update: Add events to your calendar in one tap
 *   Member summary: RSVP confirmations now lead with Google, Apple and Outlook buttons.
 *
 * Raw PR titles are never shown, so a labeled PR without that line is skipped.
 * Only label changes members will notice: never admin tools, IPN
 * leadership-only features, analytics, internal work or small fixes.
 */
export const MEMBER_UPDATE_LABEL = "member-update"

const DEFAULT_REPO = "justincornetta/IPN-Member-Portal"

type SearchItem = {
  number: number
  body?: string | null
  pull_request?: { merged_at?: string | null } | null
}

const line = (body: string, name: string) =>
  body.match(new RegExp(`^[ \\t>*_-]*${name}\\s*:\\s*(.+?)\\s*$`, "im"))?.[1]?.replace(/[*_`]+$/g, "").trim() ?? ""

/** The member-facing update in a PR description, or null when there is none. */
export function memberUpdateFromPullRequest(item: SearchItem): PortalUpdate | null {
  const mergedAt = item.pull_request?.merged_at
  const body = (item.body ?? "").replace(/<!--[\s\S]*?-->/g, "")
  const title = line(body, "Member update")
  if (!mergedAt || !title) return null
  return { id: `pr-${item.number}`, date: mergedAt, title, summary: line(body, "Member summary") }
}

/**
 * Merged `member-update` PRs, read from GitHub and cached for 15 minutes,
 * plus the hand-kept list. Without a token, or if GitHub fails, it is the
 * hand-kept list alone, so Home never breaks.
 */
export async function loadPortalUpdates(): Promise<PortalUpdate[]> {
  const token = process.env.GITHUB_MEMBER_UPDATES_TOKEN
  if (!token) return PORTAL_UPDATES
  const repo = process.env.GITHUB_MEMBER_UPDATES_REPO || DEFAULT_REPO
  const query = `repo:${repo} is:pr is:merged label:${MEMBER_UPDATE_LABEL}`
  try {
    const response = await fetch(
      `https://api.github.com/search/issues?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=30`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        next: { revalidate: 900 },
      },
    )
    if (!response.ok) return PORTAL_UPDATES
    const data = (await response.json()) as { items?: SearchItem[] }
    const fromPrs = (data.items ?? []).map(memberUpdateFromPullRequest).filter((update): update is PortalUpdate => update !== null)
    return [...fromPrs, ...PORTAL_UPDATES]
  } catch {
    return PORTAL_UPDATES
  }
}
