import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { buildIcsContent } from "@/lib/events/calendar"
import type { EventRecord } from "@/lib/events/types"

// A stable calendar file for "Apple Calendar" buttons in the portal and in
// emails. It carries 1-day and 1-hour alerts and links back to the portal
// event page. The private join link is only included for the registered
// member who is signed in; everyone else joins from the portal page.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const admin = createAdminClient()
  const { data } = await admin
    .from("events")
    .select("id, slug, title, starts_at, ends_at, summary, description, join_url, location_label, location_details")
    .eq("slug", slug)
    .eq("status", "published")
    .eq("is_recording", false)
    .maybeSingle()

  const event = data as Pick<EventRecord, "id" | "slug" | "title" | "starts_at" | "ends_at" | "summary" | "description" | "join_url" | "location_label" | "location_details"> | null
  if (!event) return new Response("Event not found", { status: 404 })

  let joinUrl: string | null = null
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user && event.join_url) {
      const { data: registration } = await supabase
        .from("event_registrations")
        .select("event_id")
        .eq("event_id", event.id)
        .eq("user_id", user.id)
        .maybeSingle()
      if (registration) joinUrl = event.join_url
    }
  } catch {
    joinUrl = null
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(request.url).origin
  const body = buildIcsContent({
    ...event,
    join_url: joinUrl,
    url: `${origin}/dashboard/events/${encodeURIComponent(event.slug)}`,
  })
  const filename = `${event.slug.replace(/[^a-z0-9-]/gi, "") || "ipn-event"}.ics`

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  })
}
