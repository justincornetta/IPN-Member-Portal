import EventArtwork from "@/components/events/EventArtwork"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import EventDateTime from "@/components/events/EventDateTime"
import EventDateTile from "@/components/events/EventDateTile"
import EventFact from "@/components/events/EventFact"
import AddToCalendarButton from "@/components/events/AddToCalendarButton"
import styles from "@/components/events/EventArtworkCard.module.css"
import { CalendarDaysIcon, MapPinIcon, MicrophoneIcon, UserGroupIcon } from "@heroicons/react/24/outline"
import type { EventRecord } from "@/lib/events/types"
import icon from "../../../../assets/purple_icon.png"
import GuestRsvp from "@/components/events/GuestRsvp"
import { guestFeatureEnabled } from "@/lib/guest-events/service"
import { guestRsvpAvailable, memberRsvpAvailable, safeWebUrl } from "@/lib/guest-events/domain"
import { buildGoogleCalendarUrl, formatEventDateTime, registrationBand } from "@/lib/events/calendar"
import { rsvpFromEventPage, signInAndRsvpForEvent } from "@/lib/events/public-rsvp-actions"

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const admin = createAdminClient()
  const { data } = await admin
    .from("events")
    .select("title, summary")
    .eq("slug", slug)
    .eq("status", "published")
    .eq("is_recording", false)
    .single()

  if (!data) return { title: "Event | IPN Member Portal" }

  return {
    title: `${data.title} | IPN`,
    description: data.summary ?? undefined,
    openGraph: {
      title: data.title,
      description: data.summary ?? undefined,
      type: "website",
    },
  }
}

function eventHasEnded(event: Pick<EventRecord, "starts_at" | "ends_at">, now = Date.now()) {
  return new Date(event.ends_at ?? event.starts_at).getTime() <= now
}

export default async function PublicEventPage({ params }: Props) {
  const { slug } = await params
  const admin = createAdminClient()
  const supabase = await createClient()
  const now = new Date().toISOString()

  const [{ data: event }, { data: { user } }, { data: otherEvents }] = await Promise.all([
    admin
      .from("events")
      .select("*")
      .eq("slug", slug)
      .eq("status", "published")
      .eq("is_recording", false)
      .single(),
    supabase.auth.getUser(),
    admin
      .from("events")
      .select("slug, title, event_type, starts_at, ends_at, timezone, thumbnail_url")
      .eq("status", "published")
      .eq("is_recording", false)
      .neq("slug", slug)
      .gte("starts_at", now)
      .order("starts_at", { ascending: true })
      .limit(3),
  ])

  if (!event) notFound()

  if (user) {
    const { data: profile } = await supabase.from("profiles").select("is_banned").eq("id", user.id).maybeSingle()
    if (profile?.is_banned) redirect("/banned")
  }
  const e = event as EventRecord
  const inlineRsvp = memberRsvpAvailable(e)
  const allowGuestRsvp = guestFeatureEnabled() && guestRsvpAvailable(e)
  const memberRegistration = user && inlineRsvp ? await supabase.from("event_registrations").select("event_id").eq("event_id", e.id).eq("user_id", user.id).maybeSingle() : null

  const countLabel = registrationBand(e.registration_count ?? 0)
  const online = Boolean(e.join_url) || /online|zoom|virtual|google meet|teams/i.test(e.location_label ?? "")
  const ended = eventHasEnded(e)
  const siteOrigin = (() => {
    try { return process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).origin : null } catch { return null }
  })()
  // The private join link never reaches this public page before an RSVP.
  const calendarEvent = {
    id: e.id, slug: e.slug, title: e.title, starts_at: e.starts_at, ends_at: e.ends_at, timezone: e.timezone,
    summary: e.summary, description: e.description, join_url: null,
    location_label: e.location_label, location_details: e.location_details,
    url: user ? undefined : siteOrigin ? `${siteOrigin}/events/${e.slug}` : undefined,
  }
  const attendance = countLabel && (
    <span className={styles.attendanceCount}>
      <UserGroupIcon className="h-4 w-4" aria-hidden="true" />
      {countLabel}
    </span>
  )

  return (
    <div className="flex min-h-full shrink-0 flex-col bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white px-4 py-2 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <Image src={icon} alt="" width={28} height={28} />
            <span className="font-display text-sm font-semibold text-zinc-900">
              IPN<span className="hidden min-[380px]:inline"> Member Portal</span>
            </span>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {user ? (
              <Link href={`/dashboard/events/${slug}`} className="btn btn-secondary btn-sm">
                Open in portal
              </Link>
            ) : (
              <>
                <Link href={`/login?next=/events/${slug}`} className="btn btn-quiet btn-sm">
                  Sign in
                </Link>
                <Link href={`/register?next=/events/${slug}`} className="btn btn-primary btn-sm">
                  Join IPN
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className={styles.detail}>
          <header className={styles.detailHero}>
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <EventArtwork src={e.thumbnail_url} />
            </div>
            <div className="mt-6">
              <span className="inline-flex rounded-md bg-ipn-light px-2.5 py-1 text-xs font-semibold text-ipn">
                {e.event_type}
              </span>
              <h1 className="mt-3 text-[1.875rem] font-bold leading-[1.15] text-zinc-900 sm:text-4xl">
                {e.title}
              </h1>
              {e.summary && (
                <p className="mt-3 max-w-3xl text-[17px] leading-7 text-zinc-600">{e.summary}</p>
              )}
            </div>
          </header>

          <aside className={styles.detailActions} aria-label="RSVP">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <EventDateTile startsAt={e.starts_at} timezone={e.timezone} />
                <p className="min-w-0 text-sm font-medium leading-6 text-zinc-700">
                  <EventDateTime startsAt={e.starts_at} endsAt={e.ends_at} timezone={e.timezone} />
                </p>
              </div>
              <div className="mt-5 border-t border-zinc-100 pt-5">
                {inlineRsvp ? (
                  <GuestRsvp
                    slug={slug}
                    title={e.title}
                    date={formatEventDateTime(e.starts_at, e.ends_at, e.timezone)}
                    signedIn={Boolean(user)}
                    registered={Boolean(memberRegistration?.data)}
                    allowGuestRsvp={allowGuestRsvp}
                    onMemberRsvp={rsvpFromEventPage.bind(null, slug)}
                    onSignInRsvp={signInAndRsvpForEvent.bind(null, slug)}
                    memberJoinUrl={user ? safeWebUrl(e.join_url) : null}
                    memberCalendarUrl={user ? buildGoogleCalendarUrl(e) : null}
                    calendarEvent={calendarEvent}
                    countLabel={countLabel}
                    online={online}
                  />
                ) : ended ? (
                  <div className={styles.eventActions}>
                    <p className={styles.actionStatus}>This event has ended.</p>
                    {user && (
                      <Link href="/dashboard/events" className={styles.primaryButton}>
                        See upcoming events
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className={styles.eventActions}>
                    <div className={styles.statusLine}>
                      <p className={styles.actionStatus}>
                        {user
                          ? "Open this event in the member portal to register and get the join link."
                          : "IPN membership is free. Join to register and get the join link."}
                      </p>
                      {attendance}
                    </div>
                    <div className={styles.actionControls}>
                      {user ? (
                        <Link href={`/dashboard/events/${slug}`} className={styles.primaryButton}>
                          Open in portal
                        </Link>
                      ) : (
                        <>
                          <Link href={`/register?next=/events/${slug}`} className={styles.primaryButton}>
                            Join IPN (it&apos;s free)
                          </Link>
                          <Link href={`/login?next=/events/${slug}`} className={styles.calendarButton}>
                            Sign in
                          </Link>
                        </>
                      )}
                    </div>
                    <AddToCalendarButton event={calendarEvent} compact label="Add to calendar" className={`${styles.quietAction} self-center`} />
                  </div>
                )}
              </div>
            </div>
          </aside>

          <dl className={`${styles.detailFacts} grid gap-4 sm:grid-cols-2`}>
            <EventFact icon={CalendarDaysIcon} label="When">
              <EventDateTime
                startsAt={e.starts_at}
                endsAt={e.ends_at}
                timezone={e.timezone}
                showEventTimezone
                secondaryClassName="text-sm text-zinc-500"
              />
            </EventFact>
            {e.location_label && <EventFact icon={MapPinIcon} label="Where">{e.location_label}</EventFact>}
            {e.speakers && <EventFact icon={MicrophoneIcon} label="With">{e.speakers}</EventFact>}
            {countLabel && <EventFact icon={UserGroupIcon} label="Attending">{countLabel}</EventFact>}
          </dl>

          <div className={styles.detailContent}>
            {(e.description || e.location_details) && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-7">
                {e.description && (
                  <>
                    <h2 className="text-xl font-semibold text-zinc-900">About this event</h2>
                    <div className="mt-3 space-y-4 text-base leading-7 text-zinc-700">
                      {e.description.split("\n").filter(Boolean).map((paragraph, index) => (
                        <p key={`${index}-${paragraph}`}>{paragraph}</p>
                      ))}
                    </div>
                  </>
                )}
                {e.location_details && (
                  <div className={e.description ? "mt-6 border-t border-zinc-100 pt-6" : ""}>
                    <h2 className="text-xl font-semibold text-zinc-900">Getting there</h2>
                    <p className="mt-2 text-base leading-7 text-zinc-700">{e.location_details}</p>
                  </div>
                )}
              </section>
            )}

            {otherEvents && otherEvents.length > 0 && (
              <section aria-labelledby="more-ipn-events">
                <h2 id="more-ipn-events" className="text-lg font-semibold text-zinc-900">More IPN events</h2>
                <div className="mt-3 flex flex-col gap-2.5">
                  {(otherEvents as { slug: string; title: string; event_type: string; starts_at: string; ends_at: string | null; timezone: string; thumbnail_url: string | null }[]).map((ev) => (
                    <Link
                      key={ev.slug}
                      href={`/events/${ev.slug}`}
                      className="group flex items-center gap-3.5 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm transition hover:border-ipn/30 hover:shadow-md"
                    >
                      <EventDateTile startsAt={ev.starts_at} timezone={ev.timezone} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-ipn">{ev.event_type}</p>
                        <p className="mt-0.5 truncate text-[15px] font-semibold text-zinc-900 transition group-hover:text-ipn">
                          {ev.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                          <EventDateTime startsAt={ev.starts_at} endsAt={ev.ends_at} timezone={ev.timezone} />
                        </p>
                      </div>
                      <span aria-hidden="true" className="flex-none pr-1 text-ipn transition group-hover:translate-x-0.5">→</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-200 bg-white px-5 py-5 text-center text-xs text-zinc-500">
        <Link href="/" className="transition hover:text-ipn">Intercollegiate Psychedelics Network</Link>
        {" · "}
        <Link href="/register" className="transition hover:text-ipn">Join IPN</Link>
        {" · "}
        <Link href="/login" className="transition hover:text-ipn">Sign in</Link>
      </footer>
    </div>
  )
}
