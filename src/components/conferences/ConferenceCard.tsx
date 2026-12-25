import Link from "next/link"
import { ArrowRightIcon, TagIcon } from "@heroicons/react/24/outline"
import ConferenceCover from "@/components/conferences/ConferenceCover"
import { formatConferenceDateRange } from "@/lib/conferences/format"
import type { ConferenceRecord } from "@/lib/conferences/types"

export default function ConferenceCard({
  conference,
  priority = false,
  preview = false,
  compact = false,
}: {
  conference: ConferenceRecord
  priority?: boolean
  preview?: boolean
  compact?: boolean
}) {
  const location = [conference.city, conference.state, conference.country].filter(Boolean).join(", ")
  const card = (
    <article className={`flex h-full min-w-0 flex-col rounded-2xl border border-zinc-200 bg-white p-3 transition group-hover:border-ipn/30 ${compact ? "" : "sm:p-4"}`}>
      <ConferenceCover
        imageUrl={conference.cover_image_url}
        hasMeetup={conference.meetups.length > 0}
        sizes="(max-width: 639px) calc(100vw - 56px), (max-width: 1023px) 44vw, 27vw"
        className="rounded-xl"
        priority={priority}
      />

      <div className={`mt-3 flex min-w-0 flex-1 flex-col ${compact ? "" : "sm:mt-4"}`}>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <p className="font-semibold text-ipn">
            {formatConferenceDateRange(conference.starts_at, conference.ends_at, conference.timezone)}
          </p>
          <p className="text-zinc-500">{conference.category}</p>
        </div>
        <h3 className="mt-1 text-lg font-semibold leading-snug text-zinc-900 group-hover:text-ipn">{conference.name}</h3>
        <p className="mt-1 text-sm text-zinc-600">{location}</p>
        {conference.summary && <p className="mt-2 line-clamp-2 text-[15px] leading-6 text-zinc-600">{conference.summary}</p>}
        {conference.discounts.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-sm font-semibold leading-5 text-zinc-900">
            <TagIcon className="mt-0.5 h-4 w-4 flex-none text-ipn" aria-hidden="true" />
            <span className="sr-only">Member discount:</span>
            <span>{conference.discounts[0].label}</span>
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <span className="text-sm text-zinc-600">
            {conference.rsvp_count ? `${conference.rsvp_count} IPN member${conference.rsvp_count === 1 ? "" : "s"} going` : "Be the first to RSVP"}
          </span>
          <ArrowRightIcon className="h-5 w-5 flex-none text-ipn" aria-hidden="true" />
        </div>
      </div>
    </article>
  )

  if (preview) return <div className="group h-full min-w-0">{card}</div>
  return <Link href={`/dashboard/conferences/${conference.slug}`} className="group block h-full min-w-0">{card}</Link>
}
