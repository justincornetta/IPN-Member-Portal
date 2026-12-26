"use client"

import { useSyncExternalStore } from "react"

function viewerTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return null
  }
}

/** A calendar-page tile (Dec / 4) in the viewer's own time zone. */
export default function EventDateTile({
  startsAt,
  timezone,
}: {
  startsAt: string
  timezone: string
}) {
  const zone = useSyncExternalStore(() => () => {}, viewerTimezone, () => null) ?? timezone
  const date = new Date(startsAt)
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone }).format(date)

  return (
    <span
      aria-hidden="true"
      className="flex h-12 w-12 flex-none flex-col items-center overflow-hidden rounded-xl border border-ipn-rule bg-white text-center"
    >
      <span className="w-full bg-ipn py-px text-[11px] font-semibold text-white">
        {part({ month: "short" })}
      </span>
      <span className="font-display text-lg font-bold leading-6 text-zinc-900">
        {part({ day: "numeric" })}
      </span>
    </span>
  )
}
