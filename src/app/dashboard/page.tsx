import Link from "next/link"
import { redirect } from "next/navigation"
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CalendarDaysIcon,
  MapPinIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline"
import QuietSynapses from "@/components/brand/QuietSynapses"
import InviteFriendsCard from "@/components/InviteFriendsCard"
import { getDashboardProfile, getDashboardViewer } from "@/lib/supabase/dashboard-viewer"
import { withTicketRegistrationState } from "@/lib/events/tickets"
import type { EventRecord, EventWithRegistration } from "@/lib/events/types"
import type { ConnectionEntry, DirectoryMapMember } from "@/lib/directory/types"
import {
  getEducationMapForMembers,
} from "@/lib/directory/queries"
import type { ConferenceRecord } from "@/lib/conferences/types"
import { formatConferenceDateRange } from "@/lib/conferences/format"
import type { ResourceRecord } from "@/lib/resources/types"
import {
  latestPublishedDefaultNewsletter,
  withNewsletterCoverImage,
} from "@/lib/resources/newsletters"
import { STUDENT_BACKGROUNDS } from "@/lib/constants/registration"
import type { OnboardingProgress } from "@/lib/onboarding/progress"
import { activationSummary, isProfileMilestoneComplete } from "./activation-model"
import UpcomingEventsCarousel from "./UpcomingEventsCarousel"
import ActivationChecklist from "./ActivationChecklist"
import FeaturedMembersPreview from "./FeaturedMembersPreview"
import WhatsNewVisit from "./WhatsNewVisit"
import { updatesLine } from "@/lib/whats-new/digest"
import { loadWhatsNew } from "@/lib/whats-new/load"
import { whatsNewWindow } from "@/lib/whats-new/window"
import { recommendFeaturedMembers } from "./featured-member-recommendations"
import { getProfileCompletion } from "./profile/profile-completion"

type MemberProfile = {
  first_name: string | null
  persona: string | null
  affiliation: string | null
  school: string | null
  field: string | null
  avatar_url: string | null
  bio: string | null
  interest_tags: string[] | null
  role_and_goals: string | null
  inspiration: string | null
  linkedin_url: string | null
  whatsapp_url: string | null
}

function ConferencesPreview({ conferences }: { conferences: ConferenceRecord[] }) {
  return (
    <section className="border-b border-zinc-200 pb-4" aria-labelledby="conferences-to-plan-for">
      <div className="flex items-center justify-between gap-4">
        <h2 id="conferences-to-plan-for" className="text-xl font-semibold text-zinc-900">
          Conferences to plan for
        </h2>
        <Link
          href="/dashboard/conferences"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-ipn hover:underline"
        >
          <span className="sm:hidden">View all</span>
          <span className="hidden sm:inline">View all conferences</span>
          <ArrowRightIcon className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {conferences.length ? (
        <div className="mt-1 overflow-hidden rounded-2xl border border-zinc-200 bg-white sm:mt-2 sm:grid sm:grid-cols-2 sm:divide-x sm:divide-zinc-200 sm:rounded-none sm:border-x-0 sm:border-b-0 sm:border-t-0">
          {conferences.slice(0, 2).map((conference) => {
            const location = [conference.city, conference.state ?? conference.country]
              .filter(Boolean)
              .join(", ")

            return (
              <Link
                key={conference.id}
                href={`/dashboard/conferences/${conference.slug}`}
                className="group flex min-h-24 items-center gap-4 border-b border-zinc-100 px-4 py-3 last:border-b-0 hover:bg-ipn-light/30 sm:border-b-0 sm:px-0 sm:first:pr-7 sm:last:pl-7"
              >
                <span className="relative h-16 w-24 flex-none overflow-hidden rounded-xl bg-plum sm:h-[4.5rem] sm:w-28">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={conference.cover_image_url || "/brand/neural/quiet-synapses-full-width.webp"}
                    alt=""
                    className={`h-full w-full object-cover ${conference.cover_image_url ? "" : "opacity-70"}`}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-zinc-900 group-hover:text-ipn">
                    {conference.name}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 sm:text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
                      {formatConferenceDateRange(conference.starts_at, conference.ends_at, conference.timezone)}
                    </span>
                    {location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPinIcon className="h-4 w-4" aria-hidden="true" />
                        {location}
                      </span>
                    )}
                  </span>
                </span>
                <ArrowRightIcon className="h-5 w-5 flex-none text-ipn" aria-hidden="true" />
              </Link>
            )
          })}
        </div>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-zinc-200 p-5 text-sm text-zinc-500">
          New conference listings are coming soon.
        </p>
      )}
    </section>
  )
}

function LatestFromIpn({ resource }: { resource: ResourceRecord | null }) {
  const published = resource?.published_at
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(resource.published_at))
    : null
  const href = resource?.url ?? "/dashboard/resources?tab=newsletters"
  const externalLinkProps = resource
    ? { target: "_blank" as const, rel: "noreferrer" }
    : {}

  return (
    <section aria-labelledby="latest-from-ipn">
      <div className="flex items-center justify-between gap-4">
        <h2 id="latest-from-ipn" className="text-xl font-semibold text-zinc-900">
          Latest from IPN
        </h2>
        <Link
          href="/dashboard/resources?tab=newsletters"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-ipn hover:underline sm:hidden"
        >
          Browse all
          <ArrowRightIcon className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* One standard cover frame: 16:9 like the Mailchimp covers and the Resources cards, always filled. */}
      <div className="mt-2 grid grid-cols-[9.5rem_minmax(0,1fr)] gap-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
        <a
          href={href}
          {...externalLinkProps}
          className="relative aspect-video self-start overflow-hidden rounded-xl bg-plum ring-1 ring-zinc-200"
        >
          {resource?.image_url || resource?.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resource.image_url || resource.thumbnail_url || ""}
              alt={resource.image_alt || ""}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-3 text-center text-base font-semibold text-white">
              IPN INSIGHTS
            </span>
          )}
        </a>
        <div className="min-w-0 py-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="rounded-md bg-ipn-light px-2 py-1 font-semibold text-ipn">Newsletter</span>
            {published && <span>{published}</span>}
          </div>
          <a href={href} {...externalLinkProps} className="group mt-3 block">
            <h3 className="line-clamp-3 text-base font-semibold leading-snug text-zinc-950 group-hover:text-ipn sm:line-clamp-2 sm:text-lg">
              {resource?.title ?? "Discover the latest news and insights from IPN"}
            </h3>
          </a>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-500">
            {resource?.description ?? "Research, community updates, and new opportunities for members."}
          </p>
        </div>
      </div>

      <div className="mt-3 hidden items-center gap-8 sm:flex">
        <a
          href={href}
          {...externalLinkProps}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-ipn hover:underline"
        >
          Read latest
          <ArrowRightIcon className="ml-2 h-4 w-4" aria-hidden="true" />
        </a>
        <Link
          href="/dashboard/resources?tab=newsletters"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-ipn hover:underline"
        >
          Browse archive
          <ArrowRightIcon className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

function greetingForDate(date: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      hour12: false,
      timeZone: "America/New_York",
    }).format(date),
  )
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

export default async function DashboardPage() {
  const { supabase, user } = await getDashboardViewer()

  if (!user) redirect("/login")

  const now = new Date().toISOString()
  const { since: whatsNewSince, visitOpen: whatsNewVisitOpen } = await whatsNewWindow(user, now)
  const onboardingResultPromise = (async () => {
    const fullResult = await supabase
      .from("member_onboarding_progress")
      .select(
        "profile_completed_at, whatsapp_current_step, whatsapp_completed_at, product_tour_completed_at, connection_request_completed_at, invite_completed_at, event_rsvp_completed_at, getting_started_completed_at, getting_started_success_seen_at",
      )
      .eq("user_id", user!.id)
      .maybeSingle()

    if (!fullResult.error || (fullResult.error.code !== "42703" && !fullResult.error.message.includes("does not exist"))) {
      return fullResult
    }

    const legacyResult = await supabase
      .from("member_onboarding_progress")
      .select(
        "profile_completed_at, whatsapp_completed_at, connection_request_completed_at, invite_completed_at, event_rsvp_completed_at",
      )
      .eq("user_id", user!.id)
      .maybeSingle()

    return {
      ...legacyResult,
      data: legacyResult.data
        ? {
            ...legacyResult.data,
            whatsapp_current_step: null,
            product_tour_completed_at: null,
            getting_started_completed_at: null,
            getting_started_success_seen_at: null,
          }
        : null,
    }
  })()
  const [
    profileResult,
    educationResult,
    upcomingResult,
    conferenceResult,
    latestResourceResult,
    mapRowsResult,
    onboardingResult,
    eventParticipationResult,
    ticketParticipationResult,
    conferenceParticipationResult,
    meetupParticipationResult,
    connectionParticipationResult,
    featuredConnectionResult,
    whatsNew,
  ] = await Promise.all([
    getDashboardProfile(user.id),
    supabase
      .from("member_education")
      .select("institution, degree_credential, area_of_study")
      .eq("user_id", user!.id),
    supabase
      .from("events")
      .select("*", { count: "exact" })
      .eq("status", "published")
      .eq("is_recording", false)
      .or(`starts_at.gte.${now},ends_at.gte.${now}`)
      .order("starts_at", { ascending: true })
      .limit(5),
    supabase
      .from("conferences")
      .select("id, slug, name, organizer, category, cover_image_url, summary, description, starts_at, ends_at, timezone, city, state, country, venue, website_url, registration_url, whatsapp_url, meetups, discounts, rsvp_count, status")
      .eq("status", "published")
      .gte("ends_at", now)
      .order("starts_at", { ascending: true })
      .limit(5),
    supabase
      .from("resources")
      .select("*")
      .eq("status", "published")
      .eq("resource_type", "newsletter")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select(
        "id, first_name, last_name, persona, school, affiliation, field, city, state, country, city_lat, city_lng, bio, interest_tags, linkedin_url, avatar_url, admin_role, team",
      )
      .eq("is_discoverable", true)
      .order("first_name", { ascending: true })
      .limit(500),
    onboardingResultPromise,
    supabase
      .from("event_registrations")
      .select("event_id").limit(1)
      .eq("user_id", user!.id),
    user?.email
      ? supabase
          .from("event_ticket_access")
          .select("event_id").limit(1)
          .eq("attendee_email_normalized", user.email.trim().toLowerCase())
      : Promise.resolve({ data: [] }),
    supabase
      .from("conference_rsvps")
      .select("conference_id").limit(1)
      .eq("user_id", user!.id),
    supabase
      .from("conference_meetup_rsvps")
      .select("meetup_id").limit(1)
      .eq("user_id", user!.id),
    supabase
      .from("connections")
      .select("id").limit(1)
      .eq("requester_id", user!.id),
    supabase
      .from("connections")
      .select("requester_id, addressee_id, status")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
    loadWhatsNew(supabase, user, whatsNewSince),
  ])

  const profile = profileResult.data as MemberProfile | null
  const onboardingProgress = onboardingResult.data as OnboardingProgress | null
  const profileCompletion = getProfileCompletion({
    avatarUrl: profile?.avatar_url ?? null,
    bio: profile?.bio ?? "",
    role: profile?.persona ?? "",
    requiresEducation: STUDENT_BACKGROUNDS.has(profile?.persona ?? ""),
    affiliation: profile?.affiliation ?? "",
    education: (educationResult.data ?? []).map((entry) => ({
      institution: entry.institution ?? "",
      degreeCredential: entry.degree_credential ?? "",
      areaOfStudy: entry.area_of_study ?? "",
    })),
    interests: profile?.interest_tags ?? [],
    roleAndGoals: profile?.role_and_goals ?? "",
    inspiration: profile?.inspiration ?? "",
    supportNeeds: typeof user?.user_metadata?.support_needs === "string"
      ? user.user_metadata.support_needs
      : "",
    linkedinUrl: profile?.linkedin_url ?? "",
    linkedinOptOut: user?.user_metadata?.linkedin_opt_out === true,
    whatsappUrl: profile?.whatsapp_url ?? null,
    whatsappOptOut: user?.user_metadata?.whatsapp_opt_out === true,
  })
  const profileMilestoneComplete = isProfileMilestoneComplete(
    onboardingProgress?.profile_completed_at,
    profileCompletion.completedCount,
    profileCompletion.totalCount,
  )
  const participationCompleted = [
    eventParticipationResult.data?.length,
    ticketParticipationResult.data?.length,
    conferenceParticipationResult.data?.length,
    meetupParticipationResult.data?.length,
    connectionParticipationResult.data?.length,
  ].some((count) => (count ?? 0) > 0)
  const gettingStartedSummary = activationSummary({
    whatsapp_completed_at: onboardingProgress?.whatsapp_completed_at ?? null,
    whatsapp_current_step: onboardingProgress?.whatsapp_current_step ?? null,
    profile_completed_at: profileMilestoneComplete ? "complete" : null,
    product_tour_completed_at: onboardingProgress?.product_tour_completed_at ?? null,
    event_rsvp_completed_at: onboardingProgress?.event_rsvp_completed_at ?? null,
    connection_request_completed_at: onboardingProgress?.connection_request_completed_at ?? null,
    participation_completed: participationCompleted,
  })
  const gettingStartedComplete = gettingStartedSummary.completedCount === gettingStartedSummary.totalCount
  const showGettingStarted = !gettingStartedComplete || !onboardingProgress?.getting_started_success_seen_at
  const featuredConnectionRows = featuredConnectionResult.data
  const acceptedConnectionIds = new Set(
    (featuredConnectionRows ?? [])
      .filter((connection) => connection.status === "accepted")
      .map((connection) =>
        connection.requester_id === user!.id
          ? connection.addressee_id
          : connection.requester_id,
      ),
  )
  const featuredMembers = recommendFeaturedMembers(
    (mapRowsResult.data ?? []) as DirectoryMapMember[],
    user!.id,
    {
      persona: profile?.persona ?? null,
      school: profile?.school ?? null,
      affiliation: profile?.affiliation ?? null,
      field: profile?.field ?? null,
      interest_tags: profile?.interest_tags ?? null,
      educationInstitutions: (educationResult.data ?? [])
        .map((entry) => entry.institution)
        .filter((institution): institution is string => Boolean(institution)),
    },
    acceptedConnectionIds,
  )
  const featuredMemberIds = featuredMembers.map((member) => member.id)
  const featuredConnectionMap: Record<string, ConnectionEntry> = {}
  for (const connection of featuredConnectionRows ?? []) {
    const otherId = connection.requester_id === user!.id
      ? connection.addressee_id
      : connection.requester_id
    if (!featuredMemberIds.includes(otherId)) continue
    featuredConnectionMap[otherId] = {
      status: connection.status as ConnectionEntry["status"],
      amRequester: connection.requester_id === user!.id,
    }
  }
  const rawUpcomingEvents = (upcomingResult.data ?? []) as EventRecord[]
  const conferenceRecords = (conferenceResult.data ?? []) as ConferenceRecord[]
  const latestResource = withNewsletterCoverImage(
    (latestResourceResult.data as ResourceRecord | null) ??
      latestPublishedDefaultNewsletter(),
  )
  const eventIds = rawUpcomingEvents.map((event) => event.id)
  const conferenceIds = conferenceRecords.map((conference) => conference.id)
  // Featured profiles, event registrations and meetup state are independent.
  const [featuredEducationMap, registrationResult, ticketResult, meetupResult] = await Promise.all([
    getEducationMapForMembers(supabase, featuredMemberIds),
    eventIds.length ? supabase.from("event_registrations").select("event_id")
      .eq("user_id", user.id).in("event_id", eventIds) : Promise.resolve({ data: [] }),
    eventIds.length && user.email ? supabase.from("event_ticket_access").select("event_id")
      .in("event_id", eventIds).eq("attendee_email_normalized", user.email.trim().toLowerCase()) : Promise.resolve({ data: [] }),
    conferenceIds.length ? supabase.from("conference_meetup_rsvps").select("meetup_id")
      .eq("user_id", user.id).in("conference_id", conferenceIds) : Promise.resolve({ data: [] }),
  ])
  const registrations = registrationResult.data ?? []
  const tickets = ticketResult.data ?? []
  const registeredMeetupIds = (meetupResult.data ?? []).map(row => row.meetup_id)
  const featuredMembersWithDetails = featuredMembers.map(member => ({
    ...member,
    education: featuredEducationMap.get(member.id) ?? [],
    // Recommendations exclude accepted connections. The modal rechecks contact
    // access when opened, so Home does not need a private-contact prefetch.
    contact: null,
  }))

  const registeredIds = new Set(
    registrations.map((registration) => registration.event_id),
  )
  const ticketIds = new Set(tickets.map((ticket) => ticket.event_id))
  const upcomingEvents: EventWithRegistration[] = rawUpcomingEvents.map((event) => {
    const withRegistration = withTicketRegistrationState(
      event,
      registeredIds.has(event.id),
      ticketIds.has(event.id),
    )
    return {
      ...withRegistration,
      chat_external_url:
        withRegistration.chat_platform === "whatsapp"
        && withRegistration.chat_status === "active"
        && withRegistration.chat_external_url
          ? "available"
          : null,
    }
  })

  const firstName = profile?.first_name ?? user!.email?.split("@")[0] ?? "there"
  const pendingRequestCount = (featuredConnectionRows ?? []).filter(
    (connection) => connection.status === "pending" && connection.addressee_id === user!.id,
  ).length
  // The greeting line carries at most one quiet text link: what's new since the
  // last sign-in first, then WhatsApp, then the profile.
  const nextStep: { message: string; link?: { href: string; label: string; newTab?: boolean } } = whatsNew.total > 0
    ? {
        message: `${updatesLine(whatsNew.total)}.`,
        link: { href: "/dashboard/whats-new", label: "See updates", newTab: true },
      }
    : !onboardingProgress?.whatsapp_completed_at
    ? {
        message: "Members meet day to day on WhatsApp.",
        link: { href: "/dashboard/whatsapp", label: "Join IPN on WhatsApp" },
      }
    : !profileMilestoneComplete
      ? {
          message: `Your profile is ${profileCompletion.completedCount} of ${profileCompletion.totalCount} complete.`,
          link: { href: "/dashboard/profile", label: "Finish your profile" },
        }
      : { message: "Here's what's happening across IPN this week." }
  const today = new Date()
  const briefingDate = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(today)

  return (
    <div className="shrink-0 bg-white">
      {/* Full-bleed greeting band: the neuron artwork runs edge to edge across the top of Home. */}
      <section className="relative isolate overflow-hidden bg-plum text-white">
        <QuietSynapses detail="crisp" fade="left" fiberOpacity={0.7} brightness={0.75} />
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-5 sm:px-7 sm:py-6 md:flex-row md:items-center md:justify-between md:gap-6 lg:px-8">
          <div className="min-w-0 md:flex-1">
            <h1
              data-tour-page="dashboard"
              className="text-2xl font-bold leading-tight tracking-tight sm:text-[1.75rem]"
            >
              {greetingForDate(today)}, {firstName}
            </h1>
            <p className="mt-1 text-sm leading-6 text-white/80">
              <span className="font-semibold text-sun">{briefingDate}</span>
              <span aria-hidden="true" className="px-1.5 text-white/40">·</span>
              {nextStep.message}
              {nextStep.link && (
                <>
                  {" "}
                  {nextStep.link.newTab ? (
                    <a
                      href={nextStep.link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-analytics-event="curated_click"
                      data-analytics-id="home-whats-new"
                      data-analytics-label={nextStep.link.label}
                      className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-sun underline-offset-4 hover:underline"
                    >
                      {nextStep.link.label}
                      <ArrowUpRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <Link
                      href={nextStep.link.href}
                      className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-sun underline-offset-4 hover:underline"
                    >
                      {nextStep.link.label}
                      <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </>
              )}
            </p>
          </div>
          <InviteFriendsCard
            id="invite-friends"
            variant="header"
            trackOnboardingInvite
            className="shrink-0"
            buttonClassName="btn btn-on-dark btn-sm [&_svg]:h-3.5 [&_svg]:w-3.5"
          />
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-5 sm:px-7 sm:py-7 lg:gap-8 lg:px-8">
        <WhatsNewVisit since={whatsNew.since} visitOpen={whatsNewVisitOpen} />
        {pendingRequestCount > 0 && (
          <Link
            href="/dashboard/directory?tab=connections"
            data-analytics-event="curated_click"
            data-analytics-id="home-pending-connection-requests"
            data-analytics-label="Review connection requests"
            className="group flex items-center gap-4 rounded-2xl border border-ipn-rule bg-ipn-light/60 px-4 py-3.5 transition hover:border-ipn/40"
          >
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white text-ipn shadow-sm">
              <UserPlusIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-[15px] text-zinc-800">
              <span className="font-semibold">
                {pendingRequestCount === 1 ? "1 member wants" : `${pendingRequestCount} members want`} to connect with you.
              </span>{" "}
              <span className="text-zinc-600">Accept to share contact details.</span>
            </span>
            <span className="hidden items-center gap-1.5 text-sm font-semibold text-ipn group-hover:underline sm:inline-flex">
              Review
              <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        )}

        {showGettingStarted && (
          <ActivationChecklist
            userId={user!.id}
            progress={onboardingProgress}
            profileCompletedCount={profileCompletion.completedCount}
            profileTotalCount={profileCompletion.totalCount}
            participationCompleted={participationCompleted}
          />
        )}

        <UpcomingEventsCarousel
          events={upcomingEvents}
          conferences={conferenceRecords}
          registeredMeetupIds={registeredMeetupIds}
        />

        <ConferencesPreview conferences={conferenceRecords} />

        <div className="grid gap-7 lg:grid-cols-[0.92fr_1.08fr] lg:divide-x lg:divide-zinc-200">
          <LatestFromIpn resource={latestResource} />
          <div className="border-t border-zinc-200 pt-6 lg:border-t-0 lg:pl-7 lg:pt-0">
            <FeaturedMembersPreview
              featuredMembers={featuredMembersWithDetails}
              currentUserId={user!.id}
              connectionMap={featuredConnectionMap}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
