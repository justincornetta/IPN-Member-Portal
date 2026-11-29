import { createAdminClient } from "@/lib/supabase/admin"
import { guestRsvpAvailable, safeWebUrl } from "@/lib/guest-events/domain"
import { buildGoogleCalendarUrl } from "@/lib/events/calendar"
import type { EventRecord } from "@/lib/events/types"

// Preview stand-in for the guest RSVP endpoint: validates the form like the
// real route but stores nothing and sends no email, Slack or analytics.
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const body = await request.json().catch(() => null) as { firstName?: string; lastName?: string; email?: string } | null
  if (!body?.firstName?.trim() || !body?.lastName?.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body?.email ?? "")) {
    return Response.json({ error: "Please add your name and a valid email." }, { status: 400 })
  }
  const { data } = await createAdminClient().from("events").select("*").eq("slug", slug).eq("status", "published").maybeSingle()
  const event = data as EventRecord | null
  if (!event || !guestRsvpAvailable(event)) return Response.json({ error: "This event is not accepting guest RSVPs." }, { status: 409 })
  const joinUrl = safeWebUrl(event.join_url)
  return Response.json({ ok: true, joinUrl, calendarUrl: buildGoogleCalendarUrl({ ...event, join_url: joinUrl }), emailStatus: "preview" })
}
