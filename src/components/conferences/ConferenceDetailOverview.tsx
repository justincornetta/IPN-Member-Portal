import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline"
import { formatConferenceDateRange } from "@/lib/conferences/format"
import type { ConferenceRecord } from "@/lib/conferences/types"
import ConferenceCover from "@/components/conferences/ConferenceCover"
import CopyCodeButton from "@/components/conferences/CopyCodeButton"
import WhatsAppHandoffAction from "@/components/whatsapp/WhatsAppHandoffAction"

function AboutConference({ conference }: { conference: ConferenceRecord }) {
  if (!conference.description && !conference.organizer) return null
  return (
    <section>
      <h2 className="text-lg font-semibold text-zinc-900 sm:text-xl">About the conference</h2>
      {conference.organizer && (
        <p className="mt-1 text-[15px] text-zinc-600">Organized by {conference.organizer}</p>
      )}
      {conference.description && (
        <div className="mt-3 max-w-3xl space-y-3 text-base leading-7 text-zinc-700">
          {conference.description.split("\n").filter(Boolean).map((paragraph, index) => (
            <p key={`${index}-${paragraph}`}>{paragraph}</p>
          ))}
        </div>
      )}
    </section>
  )
}

function MemberDiscounts({ conference, preview, compact }: { conference: ConferenceRecord; preview: boolean; compact: boolean }) {
  if (!conference.discounts.length) return null
  return (
    <section>
      <h2 className="text-lg font-semibold text-zinc-900 sm:text-xl">
        {conference.discounts.length === 1 ? "Member discount" : "Member discounts"}
      </h2>
      <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200">
        {conference.discounts.map((discount, index) => (
          <li
            key={`${discount.label}-${index}`}
            className={`flex flex-col gap-3 py-4 ${compact ? "" : "sm:flex-row sm:items-center sm:justify-between sm:gap-6"}`}
          >
            <div className="min-w-0 text-[15px] leading-6 text-zinc-600">
              <p className="font-semibold text-zinc-900">{discount.label}</p>
              {discount.description && <p>{discount.description}</p>}
              {discount.howToApply && <p>How to apply: {discount.howToApply}</p>}
              {discount.expiresAt && (
                <p>
                  Expires {new Date(discount.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </p>
              )}
            </div>
            <div className="flex flex-none flex-wrap items-center gap-2">
              {discount.code && <CopyCodeButton code={discount.code} />}
              {discount.url && (
                preview ? (
                  <span className="btn btn-secondary">Get discount <ArrowTopRightOnSquareIcon aria-hidden="true" /></span>
                ) : (
                  <a href={discount.url} target="_blank" rel="noreferrer" className="btn btn-secondary">
                    Get discount <ArrowTopRightOnSquareIcon aria-hidden="true" />
                  </a>
                )
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The conference page in three parts, so RSVP can sit between them:
 * "header" (photo, name, dates, place, links), "discounts" and "about".
 * "all" stacks them for the admin preview.
 */
export default function ConferenceDetailOverview({
  conference,
  preview = false,
  compact = false,
  section = "all",
}: {
  conference: ConferenceRecord
  preview?: boolean
  compact?: boolean
  section?: "all" | "header" | "discounts" | "about"
}) {
  const location = [conference.city, conference.state, conference.country].filter(Boolean).join(", ")
  const discounts = <MemberDiscounts conference={conference} preview={preview} compact={compact} />

  if (section === "about") return <AboutConference conference={conference} />
  if (section === "discounts") return discounts

  const websiteLabel = (
    <>
      Conference website <ArrowTopRightOnSquareIcon aria-hidden="true" />
    </>
  )
  const header = (
    <header className={`grid gap-5 ${compact ? "" : "md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center md:gap-8"}`}>
      <ConferenceCover
        imageUrl={conference.cover_image_url}
        sizes="(max-width: 767px) calc(100vw - 32px), 440px"
        className="rounded-2xl"
        priority={!preview}
      />

      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-bold leading-[1.2] text-zinc-900 sm:text-3xl">{conference.name}</h1>
        <p className="mt-2 text-base font-semibold text-zinc-900">
          {formatConferenceDateRange(conference.starts_at, conference.ends_at, conference.timezone)}
        </p>
        {(location || conference.venue) && (
          <p className="mt-0.5 text-base text-zinc-600">
            {[conference.venue, location].filter(Boolean).join(" · ")}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {conference.website_url && (
            preview ? (
              <span className="btn btn-secondary btn-sm">{websiteLabel}</span>
            ) : (
              <a href={conference.website_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                {websiteLabel}
              </a>
            )
          )}
          {preview ? (
            <span className="btn btn-secondary btn-sm">Join Conferences chat</span>
          ) : (
            <WhatsAppHandoffAction
              kind="permanent"
              slug="conferences"
              source="conference-detail"
              label="Join Conferences chat"
              className="btn btn-secondary btn-sm"
            />
          )}
        </div>
      </div>
    </header>
  )

  if (section === "header") return header
  return (
    <div className="flex flex-col gap-8">
      {header}
      {discounts}
      <AboutConference conference={conference} />
    </div>
  )
}
