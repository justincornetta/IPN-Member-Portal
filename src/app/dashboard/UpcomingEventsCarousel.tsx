"use client"

import Link from "next/link"
import { ArrowRightIcon, CheckIcon } from "@heroicons/react/24/outline"
import CommunityEventDetail from "@/components/events/CommunityEventDetail"
import EventCard from "@/components/events/EventCard"
import EventDateTile from "@/components/events/EventDateTile"
import EventDateTime from "@/components/events/EventDateTime"
import { meetupDisplayDetails } from "@/lib/conferences/meetup-display"
import type { ConferenceRecord } from "@/lib/conferences/types"
import type { EventWithRegistration } from "@/lib/events/types"

type Props = {
  events: EventWithRegistration[]
  conferences: ConferenceRecord[]
  registeredMeetupIds?: string[]
  className?: string
}

type DashboardActivity =
  | { kind: "event"; key: string; startsAt: string; event: EventWithRegistration }
  | {
      kind: "community"
      key: string
      startsAt: string
      conference: ConferenceRecord
      meetup: ConferenceRecord["meetups"][number]
      isRegistered: boolean
    }

function activityDetails(activity: DashboardActivity) {
  if (activity.kind === "event") {
    return {
      href: `/dashboard/events/${activity.event.slug}`,
      title: activity.event.title,
      label: activity.event.event_type,
      startsAt: activity.event.starts_at,
      timezone: activity.event.timezone,
      isRegistered: activity.event.is_registered,
    }
  }
  const schedule = meetupDisplayDetails(activity.meetup, activity.conference)
  return {
    href: `/dashboard/conferences/${activity.conference.slug}#ipn-meetups`,
    title: activity.meetup.title,
    label: `Meetup at ${activity.conference.name}`,
    startsAt: schedule.startsAt,
    timezone: schedule.timezone,
    isRegistered: activity.isRegistered,
  }
}

/** A small "also coming up" row: date tile, title, and whether you're going. */
function UpNextRow({ activity }: { activity: DashboardActivity }) {
  const details = activityDetails(activity)

  return (
    <li className="min-w-0">
      <Link
        href={details.href}
        data-analytics-event="curated_click"
        data-analytics-id={`home-up-next-${activity.key}`}
        data-analytics-label="Home up next event"
        className="group flex h-full items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-3 transition hover:border-ipn/30 hover:shadow-sm"
      >
        <EventDateTile startsAt={details.startsAt} timezone={details.timezone} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-ipn">{details.label}</span>
          <span className="mt-0.5 block truncate text-[15px] font-semibold leading-5 text-zinc-900 group-hover:text-ipn">
            {details.title}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-zinc-500">
            {details.isRegistered ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#17633a]">
                <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
                You’re going
              </span>
            ) : (
              <EventDateTime startsAt={details.startsAt} timezone={details.timezone} />
            )}
          </span>
        </span>
      </Link>
    </li>
  )
}

/**
 * Home's event spotlight: the very next event or IPN meetup, with RSVP and
 * calendar right on the card, then the next few at a glance.
 */
export default function UpcomingEventsCarousel({
  events,
  conferences = [],
  registeredMeetupIds = [],
  className = "",
}: Props) {
  const activities: DashboardActivity[] = [
    ...events.map((event) => ({ kind: "event" as const, key: `event-${event.slug}`, startsAt: event.starts_at, event })),
    ...conferences.flatMap((conference) =>
      conference.meetups.map((meetup) => ({
        kind: "community" as const,
        key: `meetup-${meetup.id}`,
        startsAt: meetupDisplayDetails(meetup, conference).startsAt,
        conference,
        meetup,
        isRegistered: registeredMeetupIds.includes(meetup.id),
      })),
    ),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const [nextActivity, ...rest] = activities
  const upNext = rest.slice(0, 3)

  return (
    <section className={className} aria-labelledby="your-next-event">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id="your-next-event" className="text-xl font-semibold text-zinc-900">
          Your next event
        </h2>
        <Link
          href="/dashboard/events"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ipn hover:underline"
        >
          All events
          <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {nextActivity ? (
        nextActivity.kind === "event" ? (
          <EventCard event={nextActivity.event} variant="featured" />
        ) : (
          <CommunityEventDetail
            item={{ meetup: nextActivity.meetup, conference: nextActivity.conference }}
            isRegistered={nextActivity.isRegistered}
            featured
          />
        )
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-10 text-center">
          <h3 className="font-semibold text-zinc-900">New events are coming soon</h3>
          <p className="mt-2 text-[15px] text-zinc-600">
            IPN Labs and community meetups will appear here when they are announced.
          </p>
        </div>
      )}

      {upNext.length > 0 && (
        <div className="mt-4">
          <h3 className="sr-only">Also coming up</h3>
          <ul className="grid gap-2 sm:grid-cols-3">
            {upNext.map((activity) => (
              <UpNextRow key={activity.key} activity={activity} />
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
