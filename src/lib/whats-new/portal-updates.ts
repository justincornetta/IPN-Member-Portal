/**
 * Material changes to the Member Portal that members should hear about.
 * Most come from merged pull requests labeled `member-update` (see
 * member-update-prs.ts). Use this list only for a change without such a PR,
 * dated the day it ships. Members who have not signed in since see it under New portal features
 * when they open "See updates" on Home.
 *
 * Only key changes to the member experience belong here, written for members.
 * Never list admin tools, IPN leadership-only features, analytics, internal
 * work or small fixes.
 */
export type PortalUpdate = {
  id: string
  /** When it shipped: YYYY-MM-DD, or a full ISO time for merged PRs. */
  date: string
  title: string
  summary: string
}

export const PORTAL_UPDATES: PortalUpdate[] = [
  {
    id: "2026-11-member-home",
    date: "2026-11-28",
    title: "A calmer Home and faster event RSVPs",
    summary: "See what's new since your last sign-in right from Home, and RSVP to events in one tap.",
  },
]
