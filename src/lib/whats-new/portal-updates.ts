/**
 * Material changes to the Member Portal that members should hear about.
 * Add an entry here in the same pull request as the change, dated the day it
 * ships. Members see it in "What's new" on Home if they have not visited since.
 * Keep it to changes a member would notice; skip fixes and internal work.
 */
export type PortalUpdate = {
  id: string
  /** The day it shipped, YYYY-MM-DD. */
  date: string
  title: string
  summary: string
  /** Where to see it, when the change has a page of its own. */
  href?: string
  cta?: string
}

export const PORTAL_UPDATES: PortalUpdate[] = [
  {
    id: "2026-11-member-home",
    date: "2026-11-28",
    title: "A calmer Home and faster event RSVPs",
    summary: "Home now opens with what's new since your last visit, and RSVPing to an event takes one tap.",
    href: "/dashboard/events",
    cta: "See events",
  },
]
