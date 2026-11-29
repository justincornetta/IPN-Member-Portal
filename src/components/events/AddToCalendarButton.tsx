"use client"

import { useId, useState } from "react"
import { BellAlertIcon, CalendarDaysIcon } from "@heroicons/react/24/outline"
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
  compact?: boolean
  className?: string
  appearance?: "default" | "ipn"
  label?: string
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

export default function AddToCalendarButton({
  event,
  compact = false,
  className = "",
  appearance = "default",
  label = "Add to Calendar",
}: Props) {
  const [open, setOpen] = useState(false)
  const titleId = useId()

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border bg-white font-semibold transition ${
          appearance === "ipn"
            ? "border-[#d9c8ea] text-ipn hover:border-ipn hover:bg-[#faf6fd]"
            : "border-zinc-200 text-zinc-700 hover:border-ipn/40 hover:bg-[#faf6fd] hover:text-ipn"
        } ${compact ? "px-3 py-2 text-sm" : "px-4 py-2 text-[15px]"} ${className}`}
      >
        {appearance === "ipn" && <CalendarDaysIcon className="h-5 w-5" aria-hidden="true" />}
        {label}
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <div className="p-6 pt-7">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ipn-light text-ipn">
            <CalendarDaysIcon className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 id={titleId} className="mt-4 pr-8 text-xl font-semibold text-zinc-900">
            Add to your calendar
          </h2>
          <p className="mt-1 text-[15px] font-medium text-zinc-700">{event.title}</p>
          <p className="mt-0.5 text-sm text-zinc-500">
            <EventDateTime startsAt={event.starts_at} endsAt={event.ends_at} timezone={event.timezone} />
          </p>
          <CalendarLinks event={event} className="mt-5" />
          <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-zinc-500">
            <BellAlertIcon className="mt-0.5 h-5 w-5 flex-none text-ipn" aria-hidden="true" />
            Apple Calendar adds alerts 1 day and 1 hour before. Google and Outlook use your usual alerts.
          </p>
        </div>
      </Dialog>
    </>
  )
}
