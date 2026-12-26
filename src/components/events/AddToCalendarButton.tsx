"use client"

import { useId, useState } from "react"
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  buildOutlookCalendarUrl,
  type CalendarEvent,
} from "@/lib/events/calendar"
import EventDateTime from "@/components/events/EventDateTime"
import Dialog from "@/components/ui/Dialog"

type CalendarTarget = CalendarEvent & { timezone: string; slug?: string | null }

type Props = {
  event: CalendarTarget
  className?: string
}

function openInNewTab(url: string) {
  window.open(url, "_blank", "noopener,noreferrer")
}

function withPortalUrl(event: CalendarTarget): CalendarTarget {
  if (event.url || !event.slug || typeof window === "undefined") return event
  return { ...event, url: `${window.location.origin}/dashboard/events/${encodeURIComponent(event.slug)}` }
}

/** Saves a calendar file. Portal events use the stable file route; meetups build one in the browser. */
function downloadCalendarFile(event: CalendarTarget) {
  const fileName = `${event.title.replace(/[^a-z0-9]+/gi, "-").replace(/(^-|-$)/g, "").toLowerCase() || "ipn-event"}.ics`
  const blobUrl = event.slug
    ? null
    : URL.createObjectURL(new Blob([buildIcsContent(event)], { type: "text/calendar;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = blobUrl ?? `/api/events/${encodeURIComponent(event.slug ?? "")}/calendar`
  link.download = event.slug ? `${event.slug}.ics` : fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  if (blobUrl) window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
}

/**
 * Google, Apple and Outlook side by side. Every option adds the event with
 * the portal link; the Apple calendar file also carries alerts 1 day and
 * 1 hour before.
 */
export function CalendarLinks({ event, className = "" }: { event: CalendarTarget; className?: string }) {
  const target = withPortalUrl(event)
  const options = [
    { id: "google", label: "Google", onClick: () => openInNewTab(buildGoogleCalendarUrl(target)) },
    { id: "apple", label: "Apple", onClick: () => downloadCalendarFile(target) },
    { id: "outlook", label: "Outlook", onClick: () => openInNewTab(buildOutlookCalendarUrl(target)) },
  ]

  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={option.onClick}
          data-analytics-event="curated_click"
          data-analytics-id={`calendar-${option.id}`}
          data-analytics-label={`Add to ${option.label} Calendar`}
          className="btn btn-secondary btn-sm px-2"
        >
          <span className="sr-only">Add to </span>
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default function AddToCalendarButton({ event, className = "" }: Props) {
  const [open, setOpen] = useState(false)
  const titleId = useId()

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`btn btn-secondary ${className}`}>
        Add to calendar
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <div className="p-6">
          <h2 id={titleId} className="pr-8 text-xl font-semibold text-zinc-900">
            Add to your calendar
          </h2>
          <p className="mt-1 text-[15px] font-medium text-zinc-700">{event.title}</p>
          <p className="mt-0.5 text-sm text-zinc-500">
            <EventDateTime startsAt={event.starts_at} endsAt={event.ends_at} timezone={event.timezone} />
          </p>
          <CalendarLinks event={event} className="mt-5" />
          <p className="mt-4 text-sm leading-6 text-zinc-600">
            Apple Calendar adds alerts 1 day and 1 hour before. Google and Outlook use your usual alerts.
          </p>
        </div>
      </Dialog>
    </>
  )
}
