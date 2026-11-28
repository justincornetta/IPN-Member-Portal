import { Resend } from "resend"
import { buildGoogleCalendarUrl, buildOutlookCalendarUrl, formatEventDateTime } from "./calendar"
import {
  absoluteImageUrl,
  renderBrandEmail,
  renderBrandText,
  type BrandEmail,
  type BrandEmailDetail,
} from "../email/brand-email"
import type { EventRecord } from "./types"
import { PERMANENT_WHATSAPP_CHANNELS, eventWhatsAppChannel, validateWhatsAppInviteUrl } from "../whatsapp/channels"
import { createAdminClient } from "../supabase/admin"
import { guestFeatureEnabled } from "../guest-events/service"
import {
  FEEDBACK_INBOX,
  FEEDBACK_PROMPTS,
  feedbackMailto,
  postEventThanksDue,
  thanksBody,
  thanksSubject,
} from "./post-event"

export type EventEmailKind =
  | "rsvp_confirmation"
  | "reminder_24h"
  | "reminder_1h"
  | "post_event_thanks"

type ProfileRow = {
  id: string
  email: string | null
  first_name: string | null
  last_name: string | null
}

type RegistrationRow = {
  event_id: string
  user_id: string
  created_at: string
}

type DeliveryRow = {
  id: string
  status: "pending" | "sent" | "failed" | "skipped"
  attempt_count: number
  created_at: string
}

type DeliveryReservation =
  | { ok: true; id: string }
  | { ok: false; reason: "already_sent" | "pending" | "missing_email" }

export type EventEmailResult = {
  kind: EventEmailKind
  eventId: string
  userId: string
  status: "sent" | "skipped" | "failed"
  error?: string
}

export type EventReminderRunResult = {
  checkedEvents: number
  checkedRegistrations: number
  sent: number
  skipped: number
  failed: number
  results: EventEmailResult[]
}

const DEFAULT_EVENT_EMAIL_FROM =
  "IPN Events <events@members.intercollegiatepsychedelics.net>"
const DEFAULT_EVENT_EMAIL_REPLY_TO = "info@intercollegiatepsychedelics.net"

function getEnv(name: string) {
  return process.env[name]?.trim() || null
}

function siteUrl() {
  const explicit = getEnv("NEXT_PUBLIC_SITE_URL")
  const deployUrl = getEnv("DEPLOY_PRIME_URL") ?? getEnv("URL")
  return (explicit ?? deployUrl ?? "http://localhost:3000").replace(/\/$/, "")
}

function normalizeEmail(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? ""
}

function displayName(profile: ProfileRow) {
  return profile.first_name?.trim() || profile.last_name?.trim() || "there"
}

function tagValue(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "unknown"
}

function eventUrl(event: Pick<EventRecord, "slug">) {
  return `${siteUrl()}/dashboard/events/${event.slug}`
}

function subjectFor(kind: EventEmailKind, event: EventRecord) {
  if (kind === "reminder_24h") return `Tomorrow: ${event.title}`
  if (kind === "reminder_1h") return `Starting soon: ${event.title}`
  if (kind === "post_event_thanks") return thanksSubject(event.title)
  return `RSVP confirmed: ${event.title}`
}

const EVENT_RECEIPT_REASON =
  "You are receiving this because you RSVP'd for this IPN event in the member portal."

type EventEmailContent = BrandEmail & { subject: string }

function isOnlineEvent(event: EventRecord) {
  if (event.join_url) return true
  const location = `${event.location_label ?? ""} ${event.location_details ?? ""}`
  return !location.trim() || /online|zoom|virtual|google meet|teams/i.test(location)
}

function eventDetails(event: EventRecord, formattedTime: string): BrandEmailDetail[] {
  const details: BrandEmailDetail[] = [
    { label: "When", value: formattedTime },
    { label: "Where", value: event.location_label ?? event.location_details ?? "Online" },
  ]
  const speakers = event.speakers?.trim()
  if (speakers) details.push({ label: "With", value: speakers })
  if (event.join_url) {
    details.push({ label: "Join link", value: event.join_url, href: event.join_url })
  } else if (isOnlineEvent(event)) {
    details.push({ label: "Join link", value: "Posted on the event page before it starts" })
  }
  return details
}

function emailContent(
  kind: EventEmailKind,
  event: EventRecord,
  profile: ProfileRow,
): EventEmailContent {
  const formattedTime = formatEventDateTime(
    event.starts_at,
    event.ends_at,
    event.timezone,
  )
  const portalUrl = eventUrl(event)
  const calendarEvent = {
    ...(kind === "rsvp_confirmation" ? { ...event, join_url: null } : event),
    url: portalUrl,
  }
  const calendar = [
    { label: "Google Calendar", href: buildGoogleCalendarUrl(calendarEvent) },
    { label: "Apple Calendar", href: `${siteUrl()}/api/events/${encodeURIComponent(event.slug)}/calendar` },
    { label: "Outlook", href: buildOutlookCalendarUrl(calendarEvent) },
  ]
  const greeting = `Hi ${displayName(profile)},`
  const chat = PERMANENT_WHATSAPP_CHANNELS[eventWhatsAppChannel(event)]
  const whatsappUrl = validateWhatsAppInviteUrl(process.env[chat.envKey]?.trim())?.toString() ?? null
  const online = isOnlineEvent(event)
  const image = absoluteImageUrl(event.thumbnail_url, siteUrl())
  const shared = {
    headline: event.title,
    greeting,
    image: image ? { src: image, alt: event.title } : null,
    details: eventDetails(event, formattedTime),
    callout: whatsappUrl
      ? {
          title: `${chat.label} on WhatsApp`,
          body: "Meet other members and keep the conversation going before and after the event.",
          link: { label: `Join the ${chat.label} chat`, href: whatsappUrl },
        }
      : null,
    receiptReason: EVENT_RECEIPT_REASON,
  }

  if (kind === "rsvp_confirmation") {
    return {
      ...shared,
      subject: subjectFor(kind, event),
      preview: `You're RSVP'd for ${event.title}.`,
      eyebrow: "You’re going",
      body: [
        "Your RSVP is confirmed. Thanks for registering through the IPN member portal.",
        online
          ? "We’ll email you 24 hours and 1 hour before it starts. Join from the event page in the portal or with the join link below."
          : "We’ll email you a reminder 24 hours and 1 hour before it starts.",
      ],
      afterDetails: [
        "The event page has speaker details and resources, and it’s where you can cancel if your plans change.",
      ],
      primary: { label: "Open event page", href: portalUrl },
      calendar,
      closing: [
        "Questions or feedback? Reply to this email or write to info@intercollegiatepsychedelics.net.",
        "See you there!",
      ],
    }
  }

  if (kind === "post_event_thanks") {
    return {
      ...shared,
      details: [],
      callout: null,
      subject: subjectFor(kind, event),
      preview: "We’d love to hear how it went. Just hit reply.",
      eyebrow: "Thanks for joining",
      body: thanksBody(event.title),
      prompts: FEEDBACK_PROMPTS,
      primary: { label: "Reply with feedback", href: feedbackMailto(event.title) },
      secondary: [{ label: "See upcoming events", href: `${siteUrl()}/dashboard/events` }],
      closing: ["Thanks again for coming. See you at the next one!"],
    }
  }

  if (kind === "reminder_1h") {
    return {
      ...shared,
      subject: subjectFor(kind, event),
      preview: `${event.title} is starting soon.`,
      eyebrow: "Starting soon",
      body: [
        event.join_url
          ? "Your IPN event starts soon. Use the button below when you’re ready to join."
          : "Your IPN event starts soon. The event page has the latest details.",
      ],
      primary: event.join_url
        ? { label: "Join event", href: event.join_url }
        : { label: "Open event page", href: portalUrl },
      secondary: event.join_url ? [{ label: "Open event page", href: portalUrl }] : [],
    }
  }

  return {
    ...shared,
    subject: subjectFor(kind, event),
    preview: `${event.title} is coming up tomorrow.`,
    eyebrow: "Tomorrow",
    body: [
      "A quick reminder that your IPN event is tomorrow.",
      ...(online
        ? ["Join from the event page in the portal or with the join link below. We’ll send one more reminder an hour before it starts."]
        : []),
    ],
    primary: { label: "Open event page", href: portalUrl },
    calendar,
    closing: ["See you there!"],
  }
}

async function reserveDelivery({
  event,
  registration,
  profile,
  kind,
}: {
  event: EventRecord
  registration: RegistrationRow
  profile: ProfileRow
  kind: EventEmailKind
}): Promise<DeliveryReservation> {
  const admin = createAdminClient()
  const toEmail = normalizeEmail(profile.email)
  if (!toEmail) return { ok: false, reason: "missing_email" }

  const { data: existing, error: existingError } = await admin
    .from("event_email_deliveries")
    .select("id, status, attempt_count, created_at")
    .eq("event_id", event.id)
    .eq("user_id", registration.user_id)
    .eq("registration_created_at", registration.created_at)
    .eq("kind", kind)
    .maybeSingle()

  if (existingError) throw new Error(existingError.message)

  const existingDelivery = existing as DeliveryRow | null
  if (existingDelivery?.status === "sent" || existingDelivery?.status === "skipped") {
    return { ok: false, reason: "already_sent" }
  }

  if (existingDelivery?.status === "pending") {
    const createdAt = new Date(existingDelivery.created_at).getTime()
    if (Date.now() - createdAt < 5 * 60 * 1000) {
      return { ok: false, reason: "pending" }
    }
  }

  if (existingDelivery) {
    const { error } = await admin
      .from("event_email_deliveries")
      .update({
        status: "pending",
        to_email: toEmail,
        attempt_count: existingDelivery.attempt_count + 1,
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingDelivery.id)
    if (error) throw new Error(error.message)
    return { ok: true, id: existingDelivery.id }
  }

  const { data, error } = await admin
    .from("event_email_deliveries")
    .insert({
      event_id: event.id,
      user_id: registration.user_id,
      registration_created_at: registration.created_at,
      kind,
      to_email: toEmail,
      status: "pending",
      attempt_count: 1,
    })
    .select("id")
    .single()

  if (error) {
    if (error.code === "23505") return { ok: false, reason: "pending" }
    throw new Error(error.message)
  }

  return { ok: true, id: (data as { id: string }).id }
}

async function markDelivery(
  id: string,
  payload: {
    status: "sent" | "failed" | "skipped"
    resend_email_id?: string | null
    last_error?: string | null
    sent_at?: string | null
  },
) {
  const admin = createAdminClient()
  const { error } = await admin
    .from("event_email_deliveries")
    .update({
      ...payload,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
  if (error) throw new Error(error.message)
}

async function sendEventEmail({
  kind,
  event,
  registration,
  profile,
}: {
  kind: EventEmailKind
  event: EventRecord
  registration: RegistrationRow
  profile: ProfileRow
}): Promise<EventEmailResult> {
  const reservation = await reserveDelivery({ event, registration, profile, kind })
  if (!reservation.ok) {
    return {
      kind,
      eventId: event.id,
      userId: registration.user_id,
      status: "skipped",
      error: reservation.reason,
    }
  }

  const apiKey = getEnv("RESEND_API_KEY")
  if (!apiKey) {
    await markDelivery(reservation.id, {
      status: "failed",
      last_error: "RESEND_API_KEY is not configured",
    })
    return {
      kind,
      eventId: event.id,
      userId: registration.user_id,
      status: "failed",
      error: "RESEND_API_KEY is not configured",
    }
  }

  const toEmail = normalizeEmail(profile.email)
  const content = emailContent(kind, event, profile)
  const resend = new Resend(apiKey)
  const idempotencyKey = [
    kind,
    event.id,
    registration.user_id,
    registration.created_at,
  ].join("/")

  const { data, error } = await resend.emails.send(
    {
      from: getEnv("EVENT_EMAIL_FROM") ?? DEFAULT_EVENT_EMAIL_FROM,
      to: [toEmail],
      replyTo:
        kind === "post_event_thanks"
          ? FEEDBACK_INBOX
          : getEnv("EVENT_EMAIL_REPLY_TO") ?? DEFAULT_EVENT_EMAIL_REPLY_TO,
      subject: content.subject,
      html: renderBrandEmail(content, siteUrl()),
      text: renderBrandText(content),
      tags: [
        { name: "event", value: tagValue(event.slug) },
        { name: "kind", value: kind },
      ],
    },
    { idempotencyKey },
  )

  if (error) {
    const message = error.message ?? JSON.stringify(error)
    await markDelivery(reservation.id, {
      status: "failed",
      last_error: message,
    })
    return {
      kind,
      eventId: event.id,
      userId: registration.user_id,
      status: "failed",
      error: message,
    }
  }

  await markDelivery(reservation.id, {
    status: "sent",
    resend_email_id: data?.id ?? null,
    sent_at: new Date().toISOString(),
  })

  return {
    kind,
    eventId: event.id,
    userId: registration.user_id,
    status: "sent",
  }
}

async function loadEventRegistrationContext(eventId: string, userId: string) {
  const admin = createAdminClient()
  if (guestFeatureEnabled()) {
    const { data, error } = await admin.from("guest_event_registrations").select("id").eq("event_id", eventId).eq("converted_user_id", userId).is("cancelled_at", null).limit(1)
    if (error) throw error
    if (data?.length) return null // Guest delivery ledger continues this registration's reminders.
  }
  const [{ data: event }, { data: registration }, { data: profile }] =
    await Promise.all([
      admin
        .from("events")
        .select("*")
        .eq("id", eventId)
        .eq("status", "published")
        .eq("is_recording", false)
        .single(),
      admin
        .from("event_registrations")
        .select("event_id, user_id, created_at")
        .eq("event_id", eventId)
        .eq("user_id", userId)
        .single(),
      admin
        .from("profiles")
        .select("id, email, first_name, last_name")
        .eq("id", userId)
        .single(),
    ])

  if (!event || !registration || !profile) return null
  return {
    event: event as EventRecord,
    registration: registration as RegistrationRow,
    profile: profile as ProfileRow,
  }
}

export async function sendEventRegistrationConfirmation(
  eventId: string,
  userId: string,
): Promise<EventEmailResult | null> {
  try {
    const context = await loadEventRegistrationContext(eventId, userId)
    if (!context) return null
    return await sendEventEmail({
      ...context,
      kind: "rsvp_confirmation",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.warn("[event-email] confirmation failed:", message)
    return {
      kind: "rsvp_confirmation",
      eventId,
      userId,
      status: "failed",
      error: message,
    }
  }
}

function dueReminderKinds(event: EventRecord, now: Date): EventEmailKind[] {
  const startsAt = new Date(event.starts_at).getTime()
  const nowMs = now.getTime()
  if (!Number.isFinite(startsAt) || startsAt <= nowMs) return []

  const oneHourBefore = startsAt - 60 * 60 * 1000
  const dayBefore = startsAt - 24 * 60 * 60 * 1000

  if (nowMs >= oneHourBefore) return ["reminder_1h"]
  if (nowMs >= dayBefore) return ["reminder_24h"]
  return []
}

function dueEmailKinds(event: EventRecord, now: Date): EventEmailKind[] {
  return postEventThanksDue(event, now) ? ["post_event_thanks"] : dueReminderKinds(event, now)
}

export async function processDueEventReminders(
  now = new Date(),
): Promise<EventReminderRunResult> {
  const admin = createAdminClient()
  const horizonIso = new Date(now.getTime() + 25 * 60 * 60 * 1000).toISOString()

  // Upcoming events (reminders) and events that just ended (thank-you). Multi-day
  // events can start up to a week before they end, so look back that far.
  const lookbackIso = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000).toISOString()
  const { data: eventRows, error: eventError } = await admin
    .from("events")
    .select("*")
    .eq("status", "published")
    .eq("is_recording", false)
    .gt("starts_at", lookbackIso)
    .lte("starts_at", horizonIso)
    .order("starts_at", { ascending: true })

  if (eventError) throw new Error(eventError.message)

  const events = ((eventRows ?? []) as EventRecord[]).filter(
    (event) => dueEmailKinds(event, now).length > 0,
  )
  if (!events.length) {
    return {
      checkedEvents: 0,
      checkedRegistrations: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      results: [],
    }
  }

  const { data: registrationRows, error: registrationError } = await admin
    .from("event_registrations")
    .select("event_id, user_id, created_at")
    .in(
      "event_id",
      events.map((event) => event.id),
    )

  if (registrationError) throw new Error(registrationError.message)

  const registrations = (registrationRows ?? []) as RegistrationRow[]
  const guestKeys = new Set<string>()
  if (guestFeatureEnabled()) {
    const { data: converted, error } = await admin.from("guest_event_registrations").select("event_id, converted_user_id").in("event_id", events.map(e => e.id)).not("converted_user_id", "is", null).is("cancelled_at", null)
    if (error) throw error
    for (const row of converted ?? []) guestKeys.add(row.event_id + "/" + row.converted_user_id)
  }
  const userIds = Array.from(new Set(registrations.map((row) => row.user_id)))
  const { data: profileRows, error: profileError } = userIds.length
    ? await admin
        .from("profiles")
        .select("id, email, first_name, last_name")
        .in("id", userIds)
    : { data: [], error: null }

  if (profileError) throw new Error(profileError.message)

  const eventById = new Map(events.map((event) => [event.id, event]))
  const profileById = new Map(
    ((profileRows ?? []) as ProfileRow[]).map((profile) => [profile.id, profile]),
  )
  const results: EventEmailResult[] = []

  for (const registration of registrations) {
    if (guestKeys.has(registration.event_id + "/" + registration.user_id)) continue
    const event = eventById.get(registration.event_id)
    const profile = profileById.get(registration.user_id)
    if (!event || !profile) {
      results.push({
        kind: "reminder_24h",
        eventId: registration.event_id,
        userId: registration.user_id,
        status: "skipped",
        error: "missing event or profile",
      })
      continue
    }

    for (const kind of dueEmailKinds(event, now)) {
      try {
        results.push(
          await sendEventEmail({
            kind,
            event,
            registration,
            profile,
          }),
        )
      } catch (error) {
        results.push({
          kind,
          eventId: event.id,
          userId: registration.user_id,
          status: "failed",
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }
  }

  return {
    checkedEvents: events.length,
    checkedRegistrations: registrations.length,
    sent: results.filter((result) => result.status === "sent").length,
    skipped: results.filter((result) => result.status === "skipped").length,
    failed: results.filter((result) => result.status === "failed").length,
    results,
  }
}
