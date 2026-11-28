"use client"

import { useSyncExternalStore } from "react"

function viewerTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return null
  }
}

/** A calendar-page tile (DEC / 4 / Thu) in the viewer's own time zone. */
export default function EventDateTile({
  startsAt,
  timezone,
  size = "md",
}: {
  startsAt: string
  timezone: string
  size?: "sm" | "md"
}) {
  const zone = useSyncExternalStore(() => () => {}, viewerTimezone, () => null) ?? timezone
  const date = new Date(startsAt)
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone }).format(date)
  const small = size === "sm"

  return (
    <span
      aria-hidden="true"
      className={`flex flex-none flex-col items-center overflow-hidden rounded-xl border border-ipn-rule bg-white text-center shadow-sm ${small ? "h-12 w-12" : "h-16 w-16"}`}
    >
      <span className={`w-full bg-ipn font-semibold uppercase tracking-wider text-white ${small ? "py-px text-[10px]" : "py-0.5 text-[11px]"}`}>
        {part({ month: "short" })}
      </span>
      <span className={`font-display font-bold text-zinc-900 ${small ? "text-lg leading-6" : "text-2xl leading-7"}`}>
        {part({ day: "numeric" })}
      </span>
      {!small && (
        <span className="text-[11px] font-medium uppercase leading-3 text-zinc-500">{part({ weekday: "short" })}</span>
      )}
    </span>
  )
}
