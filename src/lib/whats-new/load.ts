import type { SupabaseClient, User } from "@supabase/supabase-js"
import { buildWhatsNew, ITEMS_PER_SECTION, type WhatsNewInput } from "./digest"
import { PORTAL_UPDATES } from "./portal-updates"

const MEMBER_FIELDS = "id, first_name, last_name, avatar_url, school, affiliation, created_at"

/** Loads everything that changed since `since` and sorts it into sections. */
export async function loadWhatsNew(supabase: SupabaseClient, user: User, since: string) {
  const now = new Date().toISOString()
  const [events, registrations, recordings, conferences, conferenceRsvps, resources, requests, accepted, newMembers] = await Promise.all([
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
      .from("events")
      .select("id, slug, title, event_type, thumbnail_url, recording_published_at")
      .eq("status", "published")
      .eq("is_recording", true)
      .gt("recording_published_at", since)
      .order("recording_published_at", { ascending: false })
      .limit(ITEMS_PER_SECTION),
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
      .from("connections")
      .select("id, addressee_id, updated_at")
      .eq("requester_id", user.id)
      .eq("status", "accepted")
      .gt("updated_at", since)
      .order("updated_at", { ascending: false })
      .limit(ITEMS_PER_SECTION),
    supabase
      .from("profiles")
      .select(MEMBER_FIELDS, { count: "exact" })
      .eq("is_discoverable", true)
      .neq("id", user.id)
      .gt("created_at", since)
      .order("created_at", { ascending: false })
      .limit(ITEMS_PER_SECTION),
  ])

  const requestRows = (requests.data ?? []) as { id: string; requester_id: string; created_at: string | null }[]
  const acceptedRows = (accepted.data ?? []) as { id: string; addressee_id: string; updated_at: string | null }[]
  const peopleIds = [...new Set([...requestRows.map((row) => row.requester_id), ...acceptedRows.map((row) => row.addressee_id)])]
  const people = peopleIds.length
    ? await supabase.from("profiles").select(MEMBER_FIELDS).in("id", peopleIds)
    : { data: [] }
  const personById = new Map(((people.data ?? []) as WhatsNewInput["newMembers"]).map((person) => [person.id, person]))

  return buildWhatsNew({
    since,
    now,
    events: (events.data ?? []) as WhatsNewInput["events"],
    registeredEventIds: ((registrations.data ?? []) as { event_id: string }[]).map((row) => row.event_id),
    recordings: (recordings.data ?? []) as WhatsNewInput["recordings"],
    conferences: (conferences.data ?? []) as WhatsNewInput["conferences"],
    conferenceRsvpIds: ((conferenceRsvps.data ?? []) as { conference_id: string }[]).map((row) => row.conference_id),
    resources: (resources.data ?? []) as WhatsNewInput["resources"],
    requests: requestRows.flatMap((row) => {
      const requester = personById.get(row.requester_id)
      return requester ? [{ id: row.id, created_at: row.created_at, requester }] : []
    }),
    accepted: acceptedRows.flatMap((row) => {
      const person = personById.get(row.addressee_id)
      return person ? [{ id: row.id, accepted_at: row.updated_at, person }] : []
    }),
    newMembers: (newMembers.data ?? []) as WhatsNewInput["newMembers"],
    newMemberCount: newMembers.count ?? 0,
    portalUpdates: PORTAL_UPDATES,
  })
}
