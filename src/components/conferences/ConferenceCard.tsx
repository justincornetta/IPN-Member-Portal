import Link from "next/link"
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
  const discount = conference.discounts[0]
  const going = conference.rsvp_count
    ? `${conference.rsvp_count} member${conference.rsvp_count === 1 ? "" : "s"} going`
    : null
  const community = [going, conference.meetups.length > 0 ? "IPN meetup" : null].filter(Boolean).join(" · ")
  const card = (
    <article className="min-w-0">
      <ConferenceCover
        imageUrl={conference.cover_image_url}
        sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) 46vw, 30vw"
        className="rounded-xl"
        priority={priority}
      />

      <h3 className={`mt-3 font-semibold leading-snug text-zinc-900 group-hover:text-ipn ${compact ? "text-base" : "text-lg"}`}>
        {conference.name}
      </h3>
      <p className="mt-1 text-[15px] leading-6 text-zinc-800">
        {formatConferenceDateRange(conference.starts_at, conference.ends_at, conference.timezone)}
        {location && <span className="text-zinc-600"> · {location}</span>}
      </p>
      {community && <p className="text-sm leading-6 text-zinc-600">{community}</p>}
      {discount && (
        <p className="text-sm font-medium leading-6 text-zinc-800">
          Member discount: {discount.label}
        </p>
      )}
    </article>
  )

  if (preview) return <div className="group h-full min-w-0">{card}</div>
  return <Link href={`/dashboard/conferences/${conference.slug}`} className="group block h-full min-w-0">{card}</Link>
}
