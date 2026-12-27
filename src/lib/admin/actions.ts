"use server"

import { EVENT_ARTWORK_EXTENSIONS, eventArtworkUploadError } from "@/lib/events/artwork"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { permanentlyDeleteMailchimpContact } from "@/lib/mailchimp/actions"
import { clean, isValidTimeZone, slugify, toIso, toIsoInTimeZone } from "@/lib/admin/content-utils"
import type { EventSpeakerResources } from "@/lib/events/types"
import { queueNewEventAnnouncement } from "@/lib/member-notifications/email-service"
import {
  mergeMemberDirectoryDetail,
  normalizeMemberEmail,
} from "@/lib/admin/analytics/member-directory"
import {
  isLeadershipTeam,
  isPortalAdminRole,
  roleAfterLeadershipAssignment,
} from "@/lib/admin/leadership"
import type {
  LegacyMemberSotRow,
  PortalDirectoryProfileRow,
  PortalEducationRow,
} from "@/lib/admin/analytics/member-directory"
import type { MemberDirectoryDetail } from "@/lib/admin/analytics/member-directory-types"

export type AdminContentType =
  | "upcoming_event"
  | "past_recording"
  | "member_resource"
  | "blog_post"
  | "newsletter"
  | "partner"

export type AdminContentPayload = {
  contentType: AdminContentType
  draftId?: string
  title: string
  slug?: string
  summary?: string
  description?: string
  url?: string
  imageUrl?: string
  category?: string
  startsAt?: string
  endsAt?: string
  timezone?: string
  eventType?: string
  speakers?: string
  locationLabel?: string
  locationDetails?: string
  joinUrl?: string
  chatExternalUrl?: string
  registrationUrl?: string
  registrationProvider?: string
  externalEventId?: string
  requiresVerifiedTicket?: boolean
  registrationReminderEnabled?: boolean
  guestRsvpEnabled?: boolean
  recordingProvider?: string
  recordingCategory?: string
  sourceId?: string
  sourceName?: string
  author?: string
  publishedAt?: string
  benefitNote?: string
  detailBody?: string
  speakerResources?: EventSpeakerResources
}

async function verifySuperadmin(): Promise<{ error: string } | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Not authenticated" }
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (data?.role !== "superadmin") return { error: "Unauthorized" }
  return null
}

export async function verifyAdmin(): Promise<
  { userId: string; role: string } | { error: string }
> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Not authenticated" }

  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (!isPortalAdminRole(data?.role)) {
    return { error: "Unauthorized" }
  }

  return { userId: user.id, role: data.role }
}

async function verifySuperadminUser(): Promise<
  { userId: string } | { error: string }
> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Not authenticated" }

  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (data?.role !== "superadmin") return { error: "Unauthorized" }
  return { userId: user.id }
}

function youtubeId(url: string | null) {
  if (!url) return null
  return (
    url.match(/[?&]v=([^&]+)/)?.[1] ??
    url.match(/youtu\.be\/([^?&]+)/)?.[1] ??
    url.match(/youtube\.com\/embed\/([^?&]+)/)?.[1] ??
    null
  )
}

function youtubeThumbnailUrl(videoId: string | null) {
  return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null
}

async function canPublishContent(
  userId: string,
  role: string,
  contentType: AdminContentType,
) {
  if (role === "superadmin") return true

  const admin = createAdminClient()

  // Check team-level permissions first
  const { data: profile } = await admin
    .from("profiles")
    .select("team")
    .eq("id", userId)
    .single()

  const team = (profile as { team?: string | null } | null)?.team

  if (team) {
    const { data: teamPerms } = await admin
      .from("team_content_permissions")
      .select("content_type, can_publish")
      .eq("team", team)

    // Only block when there is an explicit can_publish = false row
    const blocked = (teamPerms ?? []).some(
      (row) =>
        (row as { content_type: string; can_publish: boolean }).content_type === contentType &&
        !(row as { content_type: string; can_publish: boolean }).can_publish,
    )
    return !blocked
  }

  // Fall back to legacy per-user permissions for users without a team
  const { data } = await admin
    .from("admin_content_permissions")
    .select("content_type, can_publish")
    .eq("profile_id", userId)

  if (!data?.length) return true
  return data.some(
    (row) =>
      (row as { content_type?: string; can_publish?: boolean }).content_type ===
        contentType &&
      (row as { can_publish?: boolean }).can_publish,
  )
}

export type AdminMemberProfile = {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  avatar_url: string | null
  role: string | null
  admin_role: string | null
  team: string | null
  persona: string | null
  bio: string | null
  whatsapp_url?: string | null
  is_banned?: boolean | null
  exclude_from_analytics?: boolean | null
}

export type AdminMemberDetail = AdminMemberProfile & {
  whatsapp_url: string | null
  linkedin_url: string | null
  country: string | null
  state: string | null
  city: string | null
  field: string | null
  psychedelic_field_status: string | null
  affiliation: string | null
  school: string | null
  interest_tags: string[] | null
  role_and_goals: string | null
}

const MEMBER_PROFILE_SELECT = "id, first_name, last_name, email, avatar_url, role, admin_role, team, persona, bio, whatsapp_url, is_banned"

export async function searchMembersForAdmin(query: string): Promise<AdminMemberProfile[]> {
  const auth = await verifyAdmin()
  if ("error" in auth) return []

  const q = query.trim().replace(/[,()%]/g, " ").slice(0, 80).trim()
  if (!q) return []

  const admin = createAdminClient()
  const { data } = await admin
    .from("profiles")
    .select(MEMBER_PROFILE_SELECT)
    .or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%`)
    .limit(10)

  return (data ?? []) as AdminMemberProfile[]
}

export async function getMemberDetail(userId: string): Promise<AdminMemberDetail | null> {
  const auth = await verifyAdmin()
  if ("error" in auth) return null
  const admin = createAdminClient()
  const { data } = await admin
    .from("profiles")
    .select("id, first_name, last_name, email, avatar_url, role, admin_role, team, persona, bio, whatsapp_url, linkedin_url, country, state, city, field, psychedelic_field_status, affiliation, school, interest_tags, role_and_goals, is_banned")
    .eq("id", userId)
    .single()
  if (!data) return null
  const { data: eligibility, error: eligibilityError } = await admin
    .from("profiles")
    .select("exclude_from_analytics")
    .eq("id", userId)
    .maybeSingle()
  if (eligibilityError) {
    console.warn("Analytics exclusion state is unavailable until its migration is applied.", {
      code: eligibilityError.code,
      message: eligibilityError.message,
    })
  }
  return {
    ...(data as AdminMemberDetail),
    exclude_from_analytics: eligibility?.exclude_from_analytics === true,
  }
}

export async function listBannedMembers(): Promise<AdminMemberProfile[]> {
  const authError = await verifySuperadmin()
  if (authError) return []
  const admin = createAdminClient()
  const { data } = await admin
    .from("profiles")
    .select(MEMBER_PROFILE_SELECT)
    .eq("is_banned", true)
    .order("first_name", { ascending: true })
    .limit(200)
  return (data ?? []) as AdminMemberProfile[]
}

export async function banMember(userId: string): Promise<{ error?: string }> {
  const authError = await verifySuperadmin()
  if (authError) return authError
  const admin = createAdminClient()
  const { error: authBanError } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: "876000h",
  })
  if (authBanError) return { error: authBanError.message }
  await admin.from("profiles").update({ is_banned: true }).eq("id", userId)
  revalidatePath("/dashboard/admin")
  return {}
}

export async function unbanMember(userId: string): Promise<{ error?: string }> {
  const authError = await verifySuperadmin()
  if (authError) return authError
  const admin = createAdminClient()
  const { error: authUnbanError } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: "none",
  })
  if (authUnbanError) return { error: authUnbanError.message }
  await admin.from("profiles").update({ is_banned: false }).eq("id", userId)
  revalidatePath("/dashboard/admin")
  return {}
}

export async function setMemberAnalyticsExclusion(
  userId: string,
  excluded: boolean,
): Promise<{ error?: string }> {
  const authError = await verifySuperadmin()
  if (authError) return authError
  const admin = createAdminClient()
  const { error } = await admin
    .from("profiles")
    .update({ exclude_from_analytics: excluded })
    .eq("id", userId)
  if (error) return { error: error.message }
  revalidatePath("/dashboard/admin")
  return {}
}

export async function deleteMemberAccount(
  userId: string,
  confirmationEmail: string,
): Promise<{ error?: string; mailchimpStatus?: "deleted" | "not_found" | "skipped" }> {
  const auth = await verifySuperadminUser()
  if ("error" in auth) return auth
  if (userId === auth.userId) return { error: "You cannot delete your own account." }

  const admin = createAdminClient()
  const { data: target, error: targetError } = await admin
    .from("profiles")
    .select("id, email, avatar_url")
    .eq("id", userId)
    .single()

  if (targetError || !target) return { error: "Member account was not found." }

  const email = target.email?.trim()
  if (!email) return { error: "This member does not have an email address to confirm deletion." }
  if (confirmationEmail.trim().toLowerCase() !== email.toLowerCase()) {
    return { error: "Type the member's email address to confirm deletion." }
  }

  const mailchimpResult = await permanentlyDeleteMailchimpContact(email)
  if (mailchimpResult.error) return { error: mailchimpResult.error }

  if (target.avatar_url) {
    await admin.storage.from("avatars").remove([userId])
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId, false)
  if (deleteError) return { error: deleteError.message }

  revalidatePath("/dashboard/admin")
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/directory")

  return {
    mailchimpStatus: mailchimpResult.notFound
      ? "not_found"
      : mailchimpResult.deleted
        ? "deleted"
        : "skipped",
  }
}

export async function assignAdminAccess(
  userId: string,
  adminRole: string | null,
  team: string | null,
): Promise<{ error?: string }> {
  const auth = await verifySuperadminUser()
  if ("error" in auth) return auth

  const normalizedAdminRole = clean(adminRole)?.slice(0, 120) ?? null
  const normalizedTeam = clean(team)
  if (normalizedTeam && !isLeadershipTeam(normalizedTeam)) {
    return { error: "Select a valid leadership team" }
  }

  const admin = createAdminClient()

  const { data: target, error: targetError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single()
  if (targetError || !target) return { error: "Member not found" }

  const newRole = roleAfterLeadershipAssignment(
    target.role,
    normalizedAdminRole,
    normalizedTeam,
  )

  const { error } = await admin
    .from("profiles")
    .update({ admin_role: normalizedAdminRole, team: normalizedTeam, role: newRole })
    .eq("id", userId)

  if (error) return { error: error.message }
  revalidatePath("/dashboard/admin")
  return {}
}

export async function publishAdminContent(
  payload: AdminContentPayload,
): Promise<{ error?: string; slug?: string }> {
  return saveAdminContent(payload, false)
}

export async function saveEventDraft(
  payload: AdminContentPayload,
): Promise<{ error?: string; slug?: string }> {
  if (payload.contentType !== "upcoming_event") return { error: "Only events can be saved as drafts here" }
  return saveAdminContent(payload, true)
}

async function saveAdminContent(
  payload: AdminContentPayload,
  asDraft: boolean,
): Promise<{ error?: string; slug?: string }> {
  const auth = await verifyAdmin()
  if ("error" in auth) return auth

  const title = clean(payload.title)
  if (!title) return { error: "Title is required" }

  const allowed = await canPublishContent(auth.userId, auth.role, payload.contentType)
  if (!allowed) return { error: "You do not have access to publish this content type" }

  const admin = createAdminClient()
  let slug = clean(payload.slug) ?? slugify(title)
  if (!slug && payload.contentType === "upcoming_event" && (asDraft || payload.draftId)) {
    slug = `event-${crypto.randomUUID()}`
  }
  const now = new Date().toISOString()
  const imageUrl = clean(payload.imageUrl)
  const description = clean(payload.description) ?? clean(payload.summary)
  const summary = clean(payload.summary) ?? description

  if (payload.contentType === "upcoming_event" || payload.contentType === "past_recording") {
    const recordingUrl = clean(payload.url)
    const sourceId = clean(payload.sourceId) ?? youtubeId(recordingUrl)
    const isRecording = payload.contentType === "past_recording"
    const timezone = clean(payload.timezone) ?? "America/New_York"
    if (!isValidTimeZone(timezone)) return { error: "Timezone is invalid" }

    const startsAt =
      toIsoInTimeZone(payload.startsAt, timezone) ??
      toIsoInTimeZone(payload.publishedAt, timezone) ??
      (isRecording ? now : null)
    const endsAt = toIsoInTimeZone(payload.endsAt, timezone)
    const chatExternalUrl = isRecording ? null : clean(payload.chatExternalUrl)

    if (!startsAt) return { error: "Start date is required" }
    if (payload.endsAt && !endsAt) return { error: "End date is invalid" }

    let existingEvent: { id: string; status: string; slug?: string } | null = null
    if (payload.draftId && !isRecording) {
      const { data, error: draftError } = await admin
        .from("events")
        .select("id, status, slug")
        .eq("id", payload.draftId)
        .eq("is_recording", false)
        .maybeSingle()
      if (draftError) return { error: draftError.message }
      if (!data || data.status !== "draft") {
        return { error: "This draft is no longer available or has already been published. Return to the list and refresh." }
      }
      existingEvent = data
      if (!clean(payload.slug)) slug = data.slug
    } else {
      const { data, error: lookupError } = await admin
        .from("events")
        .select("id, status")
        .eq("slug", slug)
        .maybeSingle()
      if (!isRecording && lookupError) return { error: lookupError.message }
      existingEvent = data
      if (asDraft && existingEvent) {
        return { error: "An event with this URL already exists. Open that event from the list or change the slug under Details." }
      }
      if (!isRecording && existingEvent?.status === "draft") {
        return { error: "A draft event already uses this URL. Open it under Draft events to review and publish it, or change the slug under Details." }
      }
    }

    if (payload.draftId && !isRecording && !asDraft && endsAt && Date.parse(endsAt) < Date.parse(startsAt)) {
      return { error: "End date must be after the start date" }
    }

    const eventPayload = {
      slug,
      title,
      event_type: clean(payload.eventType) ?? (isRecording ? "PsychedelX" : "IPN Labs"),
      starts_at: startsAt,
      ends_at: endsAt,
      timezone,
      summary,
      description,
      speakers: clean(payload.speakers),
      location_label: clean(payload.locationLabel) ?? (isRecording ? "YouTube" : "Online"),
      location_details: clean(payload.locationDetails),
      join_url: isRecording ? null : clean(payload.joinUrl),
      chat_platform: chatExternalUrl ? "whatsapp" : null,
      chat_external_url: chatExternalUrl,
      chat_status: chatExternalUrl ? (asDraft ? "draft" : "active") : "draft",
      thumbnail_url: imageUrl ?? (isRecording ? youtubeThumbnailUrl(sourceId) : null),
      registration_url: isRecording ? null : clean(payload.registrationUrl),
      registration_provider: isRecording ? null : clean(payload.registrationProvider),
      external_event_id: isRecording ? null : clean(payload.externalEventId),
      requires_verified_ticket: isRecording ? false : Boolean(payload.requiresVerifiedTicket),
      guest_rsvp_enabled: !isRecording && !payload.requiresVerifiedTicket && !clean(payload.registrationUrl) && payload.guestRsvpEnabled === true,
      registration_reminder_enabled: isRecording
        ? false
        : payload.registrationReminderEnabled !== false,
      is_recording: isRecording,
      recording_url: isRecording ? recordingUrl : null,
      recording_provider: isRecording ? clean(payload.recordingProvider) ?? "YouTube" : null,
      recording_category: isRecording ? clean(payload.recordingCategory) : null,
      recording_source_id: isRecording ? sourceId : null,
      recording_published_at: isRecording ? startsAt : null,
      speaker_resources: !isRecording && payload.speakerResources
        ? payload.speakerResources
        : null,
      status: asDraft ? "draft" : "published",
    }

    const eventsTable = admin.from("events")
    const draftWrite = !isRecording && (asDraft || Boolean(payload.draftId))
    const { data: savedEvent, error } = draftWrite
      ? payload.draftId
        ? await eventsTable
            .update({ ...eventPayload, updated_at: now })
            .eq("id", payload.draftId)
            .eq("status", "draft")
            .eq("is_recording", false)
            .select("id")
            .maybeSingle()
        : await eventsTable.insert(eventPayload).select("id").single()
      : await eventsTable
          .upsert(eventPayload, { onConflict: "slug" })
          .select("id")
          .single()
    if (error) {
      if (draftWrite && error.code === "23505") {
        return { error: "Another event already uses this URL or external event ID. Change the slug or registration details and try again." }
      }
      return { error: error.message }
    }
    if (draftWrite && !savedEvent) {
      return { error: "This draft is no longer available or has already been published. Return to the list and refresh." }
    }

    if (asDraft) {
      revalidatePath("/dashboard/admin")
      return { slug }
    }

    if (
      !isRecording &&
      savedEvent &&
      (!existingEvent || existingEvent.status !== "published")
    ) {
      try {
        const result = await queueNewEventAnnouncement(savedEvent.id)
        console.log("[member-notification] queued new event announcement", {
          eventId: savedEvent.id,
          ...result,
        })
      } catch (notificationError) {
        console.warn(
          "[member-notification] could not queue new event announcement:",
          notificationError instanceof Error
            ? notificationError.message
            : String(notificationError),
        )
      }
    }

    revalidatePath("/dashboard")
    revalidatePath("/dashboard/admin")
    revalidatePath("/dashboard/events")
    revalidatePath(`/dashboard/events/${slug}`)
    revalidatePath(`/events/${slug}`)
    if (existingEvent?.slug && existingEvent.slug !== slug) {
      revalidatePath(`/dashboard/events/${existingEvent.slug}`)
      revalidatePath(`/events/${existingEvent.slug}`)
    }
    return { slug }
  }

  const url = clean(payload.url)
  if (!url) return { error: "URL is required" }

  const resourceType =
    payload.contentType === "blog_post"
      ? "blog_post"
      : payload.contentType === "newsletter"
        ? "newsletter"
      : payload.contentType === "partner"
        ? "partner"
        : "affiliate_benefit"

  const resourcePayload = {
    slug,
    resource_type: resourceType,
    title,
    description,
    url,
    category:
      clean(payload.category) ??
      (resourceType === "blog_post"
        ? "IPN Blog"
        : resourceType === "newsletter"
          ? "IPN Members Newsletter"
        : resourceType === "partner"
          ? "Partner"
          : "Member benefits"),
    image_url: imageUrl,
    image_alt: imageUrl ? `${title} image` : null,
    thumbnail_url: imageUrl,
    benefit_note: resourceType === "affiliate_benefit" ? clean(payload.benefitNote) : null,
    detail_body: clean(payload.detailBody),
    author: clean(payload.author),
    published_at: toIso(payload.publishedAt) ?? now,
    source_id: clean(payload.sourceId) ?? (["blog_post", "newsletter"].includes(resourceType) ? url : null),
    source_name:
      clean(payload.sourceName) ?? (resourceType === "blog_post" ? "IPN Blog" : resourceType === "newsletter" ? "Mailchimp" : null),
    status: "published",
  }

  const { error } = await admin
    .from("resources")
    .upsert(resourcePayload, { onConflict: "slug" })
  if (error) return { error: error.message }

  revalidatePath("/dashboard/resources")
  revalidatePath("/dashboard")
  revalidatePath(`/dashboard/resources/${slug}`)
  return { slug }
}

export type AdminEventSummary = {
  id: string
  slug: string
  title: string
  event_type: string
  starts_at: string
  ends_at: string | null
  timezone: string
  summary: string | null
  description: string | null
  speakers: string | null
  location_label: string | null
  location_details: string | null
  join_url: string | null
  chat_platform: string | null
  chat_external_url: string | null
  chat_status: string | null
  thumbnail_url: string | null
  registration_url: string | null
  registration_provider: string | null
  external_event_id: string | null
  requires_verified_ticket: boolean
  registration_reminder_enabled: boolean
  guest_rsvp_enabled: boolean
  is_recording: boolean
  recording_url: string | null
  recording_provider: string | null
  recording_category: string | null
  recording_published_at: string | null
  speaker_resources: EventSpeakerResources | null
  status: string
}

export type AdminResourceSummary = {
  id: string
  slug: string
  title: string
  resource_type: string
  description: string | null
  url: string
  category: string | null
  image_url: string | null
  detail_body: string | null
  author: string | null
  benefit_note: string | null
  published_at: string | null
  status: string
}

export async function listAdminEvents(): Promise<AdminEventSummary[]> {
  const auth = await verifyAdmin()
  if ("error" in auth) return []
  const admin = createAdminClient()
  const columns = "id, slug, title, event_type, starts_at, ends_at, timezone, summary, description, speakers, location_label, location_details, join_url, chat_platform, chat_external_url, chat_status, thumbnail_url, registration_url, registration_provider, external_event_id, requires_verified_ticket, guest_rsvp_enabled, registration_reminder_enabled, is_recording, recording_url, recording_provider, recording_category, recording_published_at, speaker_resources, status"
  const [{ data }, drafts] = await Promise.all([
    admin
      .from("events")
      .select(columns)
      .order("starts_at", { ascending: true })
      .limit(200),
    admin
      .from("events")
      .select(columns)
      .eq("status", "draft")
      .eq("is_recording", false)
      .order("created_at", { ascending: false }),
  ])
  if (drafts.error) throw new Error("Could not load draft events. Please try again.")
  const draftRows = (drafts.data ?? []) as unknown as AdminEventSummary[]
  return [
    ...draftRows,
    ...((data ?? []) as unknown as AdminEventSummary[]).filter(
      (event) => event.is_recording || event.status !== "draft",
    ),
  ]
}

export async function listAdminResources(): Promise<AdminResourceSummary[]> {
  const auth = await verifyAdmin()
  if ("error" in auth) return []
  const admin = createAdminClient()
  const { data } = await admin
    .from("resources")
    .select("id, slug, title, resource_type, description, url, category, image_url, detail_body, author, benefit_note, published_at, status")
    .order("published_at", { ascending: false })
    .limit(200)
  return (data ?? []) as AdminResourceSummary[]
}

export async function deleteAdminContent(
  id: string,
  table: "events" | "resources",
): Promise<{ error?: string }> {
  const auth = await verifyAdmin()
  if ("error" in auth) return auth
  const admin = createAdminClient()
  const { error } = await admin.from(table).delete().eq("id", id)
  if (error) return { error: error.message }
  if (table === "events") {
    revalidatePath("/dashboard")
    revalidatePath("/dashboard/events")
  } else {
    revalidatePath("/dashboard")
    revalidatePath("/dashboard/resources")
  }
  return {}
}

export async function promoteToRecording(
  id: string,
  recordingUrl: string,
): Promise<{ error?: string }> {
  const auth = await verifyAdmin()
  if ("error" in auth) return auth

  const admin = createAdminClient()
  const trimmedUrl = recordingUrl.trim()

  const sourceId =
    trimmedUrl.match(/[?&]v=([^&]+)/)?.[1] ??
    trimmedUrl.match(/youtu\.be\/([^?]+)/)?.[1] ??
    null
  const provider = sourceId ? "YouTube" : "Other"

  const { error } = await admin
    .from("events")
    .update({
      is_recording: true,
      status: "published",
      recording_url: trimmedUrl,
      recording_provider: provider,
      recording_source_id: sourceId,
      recording_published_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("is_recording", false)
    .eq("status", "ended")

  if (error) return { error: error.message }

  revalidatePath("/dashboard")
  revalidatePath("/dashboard/events")
  return {}
}

export type TeamPermissionsMap = Partial<Record<string, Partial<Record<AdminContentType, boolean>>>>

export async function getTeamPermissions(): Promise<TeamPermissionsMap> {
  const authError = await verifySuperadmin()
  if (authError) return {}

  const admin = createAdminClient()
  const { data } = await admin
    .from("team_content_permissions")
    .select("team, content_type, can_publish")

  const result: TeamPermissionsMap = {}
  for (const row of (data ?? []) as { team: string; content_type: AdminContentType; can_publish: boolean }[]) {
    if (!result[row.team]) result[row.team] = {}
    result[row.team]![row.content_type] = row.can_publish
  }
  return result
}

export async function setTeamPermission(
  team: string,
  contentType: AdminContentType,
  canPublish: boolean,
): Promise<{ error?: string }> {
  const authError = await verifySuperadmin()
  if (authError) return authError

  const admin = createAdminClient()
  const { error } = await admin
    .from("team_content_permissions")
    .upsert(
      { team, content_type: contentType, can_publish: canPublish, updated_at: new Date().toISOString() },
      { onConflict: "team,content_type" },
    )

  if (error) return { error: error.message }
  return {}
}

export type FeedbackSubmission = {
  id: string
  user_id: string | null
  user_name: string | null
  user_email: string | null
  page: string | null
  type: string
  message: string
  status: string
  created_at: string
}

export async function listFeedbackSubmissions(): Promise<FeedbackSubmission[]> {
  const authError = await verifySuperadmin()
  if (authError) return []
  const admin = createAdminClient()
  const { data } = await admin
    .from("feedback_submissions")
    .select("id, user_id, user_name, user_email, page, type, message, status, created_at")
    .order("created_at", { ascending: false })
    .limit(200)
  return (data ?? []) as FeedbackSubmission[]
}

export async function updateFeedbackStatus(
  id: string,
  status: "new" | "in_progress" | "resolved",
): Promise<{ error?: string }> {
  const authError = await verifySuperadmin()
  if (authError) return authError
  const admin = createAdminClient()
  const { error } = await admin
    .from("feedback_submissions")
    .update({ status })
    .eq("id", id)
  if (error) return { error: error.message }
  return {}
}

export async function deleteFeedbackSubmission(id: string): Promise<{ error?: string }> {
  const authError = await verifySuperadmin()
  if (authError) return authError
  const admin = createAdminClient()
  const { error } = await admin.from("feedback_submissions").delete().eq("id", id)
  if (error) return { error: error.message }
  return {}
}

export type AnalyticsEventLabelOverride = {
  event_id: string
  event_topic: string | null
  event_date: string | null
  program_label: "IPN Labs" | "PsychedelX" | "Community" | "Other"
  event_type: "public" | "internal"
  include_in_analytics: boolean
  note: string | null
  updated_at: string | null
}

export async function listAnalyticsEventLabelOverrides(): Promise<AnalyticsEventLabelOverride[]> {
  const auth = await verifyAdmin()
  if ("error" in auth) return []

  const admin = createAdminClient()
  const { data, error } = await admin
    .from("analytics_event_label_overrides")
    .select("event_id, event_topic, event_date, program_label, event_type, include_in_analytics, note, updated_at")
    .order("event_date", { ascending: false, nullsFirst: false })

  if (error) return []
  return (data ?? []) as AnalyticsEventLabelOverride[]
}

export async function saveAnalyticsEventLabelOverride(payload: {
  eventId: string
  eventTopic: string
  eventDate: string | null
  programLabel: "IPN Labs" | "PsychedelX" | "Community" | "Other"
  eventType: "public" | "internal"
  includeInAnalytics: boolean
  note?: string | null
}): Promise<{ override?: AnalyticsEventLabelOverride; error?: string }> {
  const auth = await verifySuperadminUser()
  if ("error" in auth) return auth

  const eventId = clean(payload.eventId)
  if (!eventId) return { error: "Missing event ID" }
  if (!["IPN Labs", "PsychedelX", "Community", "Other"].includes(payload.programLabel)
    || !["public", "internal"].includes(payload.eventType) || typeof payload.includeInAnalytics !== "boolean") {
    return { error: "Invalid event labeling values" }
  }

  const admin = createAdminClient()
  const row = {
    event_id: eventId,
    event_topic: clean(payload.eventTopic),
    event_date: toIso(payload.eventDate),
    program_label: payload.programLabel,
    event_type: payload.eventType,
    include_in_analytics: payload.includeInAnalytics,
    note: clean(payload.note),
    updated_by: auth.userId,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await admin
    .from("analytics_event_label_overrides")
    .upsert(row, { onConflict: "event_id" })
    .select("event_id, event_topic, event_date, program_label, event_type, include_in_analytics, note, updated_at")
    .single()

  if (error) return { error: error.message }
  revalidatePath("/dashboard/admin")
  return { override: data as AnalyticsEventLabelOverride }
}

export async function getMemberDirectoryDetail(payload: {
  normalizedEmail: string
  portalId?: string | null
}): Promise<MemberDirectoryDetail | null> {
  const auth = await verifyAdmin()
  if ("error" in auth) return null

  const normalizedEmail = normalizeMemberEmail(payload.normalizedEmail)
  if (!normalizedEmail && !payload.portalId) return null

  const admin = createAdminClient()
  const [profileResult, legacyResult] = await Promise.all([
    payload.portalId
      ? admin
        .from("profiles")
        .select("id, first_name, last_name, email, persona, affiliation, school, field, interest_tags, country, state, city, city_lat, city_lng, is_discoverable, whatsapp_url, linkedin_url, bio, psychedelic_field_status, psychedelic_field_barriers, role_and_goals, inspiration, referral_source, mailchimp_status, created_at")
        .eq("id", payload.portalId)
        .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    normalizedEmail
      ? admin
        .from("legacy_member_sot_rows")
        .select("id, import_id, legacy_person_id, normalized_email, original_email, first_name, last_name, full_name, affiliation, country, state, city, self_description, primary_field, psychedelic_field_status, psychedelic_field_barriers, current_role_and_goals, ipn_inspiration, referral_source, channels_present, channel_count, in_form, in_mailchimp, in_eventbrite, in_zoom, in_oldapp, in_drive_historical, first_seen_at, last_seen_at, mailchimp_id, mailchimp_audiences, mailchimp_status, eventbrite_event_count, eventbrite_last_event_date, zoom_registrations, zoom_attended, zoom_last_event_date, zoom_total_minutes, zoom_attendance_status, oldapp_user_id, date_of_birth, gender, race, oldapp_signup_location, engagement_status, notes, raw_legacy, imported_at")
        .eq("normalized_email", normalizedEmail)
        .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])

  if (profileResult.error || legacyResult.error) {
    console.error("Unable to load core member directory detail.", {
      profileError: profileResult.error?.message ?? null,
      legacyError: legacyResult.error?.message ?? null,
    })
    return null
  }

  const profile = (profileResult.data ?? null) as PortalDirectoryProfileRow | null
  if (profile && payload.portalId) {
    const [referralResult, educationResult] = await Promise.all([
      admin
        .from("profiles")
        .select("referral_source_other")
        .eq("id", payload.portalId)
        .maybeSingle(),
      admin
        .from("member_education")
        .select("id, user_id, institution, education_level, degree_credential, area_of_study, status, graduation_year, sort_order")
        .eq("user_id", payload.portalId)
        .order("sort_order", { ascending: true }),
    ])

    if (referralResult.error) {
      console.warn("Optional referral detail is unavailable for this member.", {
        code: referralResult.error.code,
        message: referralResult.error.message,
      })
    } else {
      profile.referral_source_other = referralResult.data?.referral_source_other ?? null
    }

    if (educationResult.error) {
      console.warn("Optional education detail is unavailable for this member.", {
        code: educationResult.error.code,
        message: educationResult.error.message,
      })
      profile.education = []
    } else {
      profile.education = (educationResult.data ?? []) as PortalEducationRow[]
    }
  }

  const detail = mergeMemberDirectoryDetail(
    profile,
    (legacyResult.data ?? null) as LegacyMemberSotRow | null,
  )
  if (detail && auth.role !== "superadmin") {
    detail.sensitive = {
      oldappUserId: "",
      dateOfBirth: "",
      gender: "",
      race: "",
      oldappSignupLocation: "",
    }
  }
  if (detail) detail.canViewSensitive = auth.role === "superadmin"
  return detail
}

export async function saveLinkedInFollowerSnapshot(payload: {
  snapshotDate: string
  followerCount: number
}): Promise<{ error?: string }> {
  const auth = await verifySuperadminUser()
  if ("error" in auth) return auth
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.snapshotDate)) return { error: "Choose a valid date." }
  if (!Number.isInteger(payload.followerCount) || payload.followerCount < 0) {
    return { error: "Follower count must be a non-negative whole number." }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from("social_metric_snapshots")
    .upsert({
      platform: "linkedin",
      snapshot_date: payload.snapshotDate,
      follower_count: payload.followerCount,
      source: "manual",
      captured_at: new Date().toISOString(),
      updated_by: auth.userId,
    }, { onConflict: "platform,snapshot_date" })
  if (error) return { error: error.message }
  revalidatePath("/dashboard/admin")
  return {}
}

export async function uploadContentImage(
  formData: FormData,
): Promise<{ url?: string; error?: string }> {
  const auth = await verifyAdmin()
  if ("error" in auth) return auth

  const file = formData.get("file") as File | null
  if (!file) return { error: "No file provided" }

  const admin = createAdminClient()
  // Only event artwork bypasses the JPEG cropper; preserve its original format.
  const eventArtwork = formData.get("imageMode") === "event-artwork"
  const validationError = eventArtwork ? eventArtworkUploadError(file) : null
  if (validationError) return { error: validationError }
  const contentType = eventArtwork ? file.type : "image/jpeg"
  const extension = eventArtwork ? EVENT_ARTWORK_EXTENSIONS[file.type] : "jpg"
  const path = `content/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`
  const buffer = await file.arrayBuffer()

  const { error } = await admin.storage
    .from("content-images")
    .upload(path, buffer, { contentType, upsert: false })

  if (error) return { error: error.message }

  const { data } = admin.storage.from("content-images").getPublicUrl(path)
  return { url: data.publicUrl }
}
