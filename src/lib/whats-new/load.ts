import type { SupabaseClient, User } from "@supabase/supabase-js"
import { buildWhatsNew, type WhatsNewInput } from "./digest"
import { loadPortalUpdates } from "./member-update-prs"

/** Counts everything that changed since `since`, per category. */
export async function loadWhatsNew(supabase: SupabaseClient, user: User, since: string) {
  const now = new Date().toISOString()
  const [events, recordings, conferences, resources, requests, accepted, newMembers, portalUpdates] = await Promise.all([
    supabase
      .from("events")
      .select("starts_at, created_at")
      .eq("status", "published")
      .eq("is_recording", false)
      .gt("created_at", since)
      .gte("starts_at", now)
      .limit(50),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .eq("is_recording", true)
      .gt("recording_published_at", since),
    supabase
      .from("conferences")
      .select("ends_at, created_at, meetups, discounts")
      .eq("status", "published")
      .gte("ends_at", now)
      .limit(50),
    supabase
      .from("resources")
      .select("resource_type, published_at, created_at")
      .eq("status", "published")
      .in("resource_type", ["newsletter", "blog_post", "affiliate_benefit", "partner"])
      .gt("published_at", since)
      .limit(50),
    supabase.from("connections").select("created_at").eq("addressee_id", user.id).eq("status", "pending").limit(50),
    supabase
      .from("connections")
      .select("id", { count: "exact", head: true })
      .eq("requester_id", user.id)
      .eq("status", "accepted")
      .gt("updated_at", since),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_discoverable", true)
      .neq("id", user.id)
      .gt("created_at", since),
    loadPortalUpdates(),
  ])

  return buildWhatsNew({
    since,
    now,
    events: (events.data ?? []) as WhatsNewInput["events"],
    recordingCount: recordings.count ?? 0,
    conferences: (conferences.data ?? []) as WhatsNewInput["conferences"],
    resources: (resources.data ?? []) as WhatsNewInput["resources"],
    requests: (requests.data ?? []) as WhatsNewInput["requests"],
    acceptedCount: accepted.count ?? 0,
    newMemberCount: newMembers.count ?? 0,
    portalUpdates,
  })
}
