import Link from "next/link"
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline"
import ConferenceCover from "@/components/conferences/ConferenceCover"
import type { PastConferenceRecord } from "@/lib/conferences/types"

function formatPastDateRange(startsAt: string | null, endsAt: string | null) {
  if (!startsAt) return null
  const start = new Date(startsAt)
  const end = endsAt ? new Date(endsAt) : start
  const sameMonth = start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear()

  const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" })
  const dayOnly = new Intl.DateTimeFormat("en", { day: "numeric" })
  const year = new Intl.DateTimeFormat("en", { year: "numeric" })

  if (sameMonth) return `${monthDay.format(start)}–${dayOnly.format(end)}, ${year.format(end)}`
  return `${monthDay.format(start)} – ${monthDay.format(end)}, ${year.format(end)}`
}

export default function PastConferenceCard({
  conference,
  preview = false,
  compact = false,
}: {
  conference: PastConferenceRecord
  preview?: boolean
  compact?: boolean
}) {
  const location = [conference.city, conference.state, conference.country].filter(Boolean).join(", ")
  const dateRange = formatPastDateRange(conference.starts_at, conference.ends_at)

  const photosLabel = (
    <>
      View and share photos
      <ArrowTopRightOnSquareIcon aria-hidden="true" />
    </>
  )

  return (
    <article className="min-w-0">
      <ConferenceCover
        imageUrl={conference.cover_image_url}
        sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) 46vw, 30vw"
        className="rounded-xl"
      />

      <h3 className={`mt-3 font-semibold leading-snug text-zinc-900 ${compact ? "text-base" : "text-lg"}`}>{conference.name}</h3>
      {(dateRange || location) && (
        <p className="mt-1 text-sm leading-6 text-zinc-600">{[dateRange, location].filter(Boolean).join(" · ")}</p>
      )}
      {conference.summary && (
        <p className="mt-1 line-clamp-2 text-sm leading-6 text-zinc-600">{conference.summary}</p>
      )}

      {conference.drive_folder_url && preview ? (
        <span className="btn btn-secondary btn-sm mt-3">{photosLabel}</span>
      ) : conference.drive_folder_url ? (
        <a href={conference.drive_folder_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm mt-3">
          {photosLabel}
        </a>
      ) : conference.slug && !preview ? (
        <Link href={`/dashboard/conferences/${conference.slug}`} className="btn btn-secondary btn-sm mt-3">
          View conference
        </Link>
      ) : null}
    </article>
  )
}
