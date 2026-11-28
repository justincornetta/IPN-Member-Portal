import type { SupabaseClient, User } from "@supabase/supabase-js"
import { buildWhatsNew, ITEMS_PER_GROUP, type WhatsNewInput } from "./digest"
import { PORTAL_UPDATES } from "./portal-updates"

const MEMBER_FIELDS = "id, first_name, last_name, avatar_url, school, affiliation, created_at"

/** Loads everything that changed since `since` and shapes it for Home. */
export async function loadWhatsNew(supabase: SupabaseClient, user: User, since: string) {
  const now = new Date().toISOString()
  const [events, registrations, conferences, conferenceRsvps, resources, requests, newMembers] = await Promise.all([
    supabase
      .from("events")
      .select("id, slug, title, starts_at, timezone, location_label, thumbnail_url, created_at")
      .eq("status", "published")
      .eq("is_recording", false)
      .gt("created_at", since)
      .gte("starts_at", now)
      .order("starts_at", { ascending: true })
      .limit(12),
    supabase.from("event_registrations").select("event_id").eq("user_id", user.id),
    supabase
      .from("conferences")
      .select("id, slug, name, starts_at, ends_at, timezone, city, state, country, cover_image_url, created_at, meetups, discounts")
      .eq("status", "published")
      .gte("ends_at", now)
      .order("starts_at", { ascending: true })
      .limit(20),
    supabase.from("conference_rsvps").select("conference_id").eq("user_id", user.id),
    supabase
      .from("resources")
      .select("id, slug, resource_type, title, url, image_url, thumbnail_url, published_at, created_at")
      .eq("status", "published")
      .in("resource_type", ["newsletter", "blog_post", "affiliate_benefit", "partner"])
      .gt("published_at", since)
      .order("published_at", { ascending: false })
      .limit(12),
    supabase
      .from("connections")
      .select("id, requester_id, created_at")
      .eq("addressee_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("profiles")
      .select(MEMBER_FIELDS, { count: "exact" })
      .eq("is_discoverable", true)
      .neq("id", user.id)
      .gt("created_at", since)
      .order("created_at", { ascending: false })
      .limit(ITEMS_PER_GROUP + 1),
  ])

  const requestRows = (requests.data ?? []) as { id: string; requester_id: string; created_at: string | null }[]
  const requesterIds = requestRows.map((row) => row.requester_id)
  const requesters = requesterIds.length
    ? await supabase.from("profiles").select(MEMBER_FIELDS).in("id", requesterIds)
    : { data: [] }
  const requesterById = new Map(((requesters.data ?? []) as WhatsNewInput["newMembers"]).map((person) => [person.id, person]))

  return buildWhatsNew({
    since,
    now,
    events: (events.data ?? []) as WhatsNewInput["events"],
    registeredEventIds: ((registrations.data ?? []) as { event_id: string }[]).map((row) => row.event_id),
    conferences: (conferences.data ?? []) as WhatsNewInput["conferences"],
    conferenceRsvpIds: ((conferenceRsvps.data ?? []) as { conference_id: string }[]).map((row) => row.conference_id),
    resources: (resources.data ?? []) as WhatsNewInput["resources"],
    requests: requestRows.flatMap((row) => {
      const requester = requesterById.get(row.requester_id)
      return requester ? [{ id: row.id, created_at: row.created_at, requester }] : []
    }),
    newMembers: (newMembers.data ?? []) as WhatsNewInput["newMembers"],
    newMemberCount: newMembers.count ?? 0,
    portalUpdates: PORTAL_UPDATES,
  })
}
