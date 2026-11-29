"use client"

import { useMemo, useState, useSyncExternalStore } from "react"
import CommunityEventDetail, {
  type CommunityActivity,
} from "@/components/events/CommunityEventDetail"
import EventCard from "@/components/events/EventCard"
import type { ConferenceRecord } from "@/lib/conferences/types"
import type { EventWithRegistration } from "@/lib/events/types"

type AgendaActivity =
  | {
      key: string
      kind: "event"
      startsAt: string
      timezone: string
      event: EventWithRegistration
    }
  | {
      key: string
      kind: "community"
      startsAt: string
      timezone: string
      item: CommunityActivity
    }

type Filter = { id: string; label: string; matches: (activity: AgendaActivity) => boolean }

const MEETUPS = "conference-meetups"

function viewerTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return null
  }
}

function eventTypeLabel(type: string) {
  const trimmed = type.trim()
  if (/^ipn labs?$/i.test(trimmed)) return "IPN Labs"
  return trimmed
}

export default function UpcomingAgenda({
  events,
  conferences,
  registeredMeetupIds = [],
}: {
  events: EventWithRegistration[]
  conferences: ConferenceRecord[]
  registeredMeetupIds?: string[]
}) {
  const [filterId, setFilterId] = useState("all")
  const zone = useSyncExternalStore(() => () => {}, viewerTimezone, () => null)

  const activities = useMemo<AgendaActivity[]>(
    () =>
      [
        ...events.map((event) => ({
          key: `event:${event.id}`,
          kind: "event" as const,
          startsAt: event.starts_at,
          timezone: event.timezone,
          event,
        })),
        ...conferences.flatMap((conference) =>
          conference.meetups.map((meetup) => ({
            key: `community:${conference.id}:${meetup.id}`,
            kind: "community" as const,
            startsAt: meetup.startsAt,
            timezone: conference.timezone,
            item: { meetup, conference },
          })),
        ),
      ].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [conferences, events],
  )

  // Filters only appear for kinds of events that are actually on the list.
  const filters = useMemo<Filter[]>(() => {
    const isGoing = (activity: AgendaActivity) =>
      activity.kind === "event"
        ? activity.event.is_registered
        : registeredMeetupIds.includes(activity.item.meetup.id)
    const types = Array.from(new Set(events.map((event) => eventTypeLabel(event.event_type))))
    const list: Filter[] = [{ id: "all", label: "All", matches: () => true }]
    if (activities.some(isGoing)) list.push({ id: "going", label: "Going", matches: isGoing })
    for (const type of types) {
      list.push({
        id: `type:${type}`,
        label: type,
        matches: (activity) => activity.kind === "event" && eventTypeLabel(activity.event.event_type) === type,
      })
    }
    if (activities.some((activity) => activity.kind === "community")) {
      list.push({ id: MEETUPS, label: "Conference meetups", matches: (activity) => activity.kind === "community" })
    }
    return list
  }, [activities, events, registeredMeetupIds])

  const activeFilter = filters.find((filter) => filter.id === filterId) ?? filters[0]
  const visible = activities.filter(activeFilter.matches)
  const counts = new Map(filters.map((filter) => [filter.id, activities.filter(filter.matches).length]))

  const months = useMemo(() => {
    const groups: { key: string; label: string; items: AgendaActivity[] }[] = []
    for (const activity of visible) {
      const date = new Date(activity.startsAt)
      const timeZone = zone ?? activity.timezone
      const key = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone }).format(date)
      const label = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone }).format(date)
      const group = groups.at(-1)
      if (group?.key === key) group.items.push(activity)
      else groups.push({ key, label, items: [activity] })
    }
    return groups
  }, [visible, zone])

  return (
    <section aria-label="Upcoming events">
      <div className="flex flex-col gap-4">
        {filters.length > 2 && (
          <div
            role="group"
            aria-label="Filter events"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
          >
            {filters.map((filter) => {
              const active = filter.id === activeFilter.id
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterId(filter.id)}
                  className={`inline-flex min-h-10 flex-none items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition ${
                    active
                      ? "border-ipn bg-ipn text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-ipn/40 hover:text-ipn"
                  }`}
                >
                  {filter.label}
                  <span className={`text-xs font-medium ${active ? "text-white/80" : "text-zinc-500"}`}>
                    {counts.get(filter.id)}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {months.map((month) => (
          <div key={month.key} className="flex flex-col gap-3">
            <h2 className="pt-2 text-sm font-semibold uppercase tracking-wider text-zinc-500">
              {month.label}
            </h2>
            {month.items.map((activity) =>
              activity.kind === "event" ? (
                <EventCard
                  key={activity.key}
                  event={activity.event}
                  variant="full"
                />
              ) : (
                <CommunityEventDetail
                  key={activity.key}
                  item={activity.item}
                  isRegistered={registeredMeetupIds.includes(activity.item.meetup.id)}
                />
              ),
            )}
          </div>
        ))}

        {!visible.length && (
          <p className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-10 text-center text-[15px] text-zinc-600">
            Nothing here yet. Try another filter.
          </p>
        )}
      </div>
    </section>
  )
}
