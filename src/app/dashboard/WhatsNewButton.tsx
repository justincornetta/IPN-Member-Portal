"use client"

import { useId, useState } from "react"
import { ArrowUpRightIcon, ChevronRightIcon } from "@heroicons/react/24/outline"
import Dialog from "@/components/ui/Dialog"
import type { WhatsNewDigest } from "@/lib/whats-new/digest"

const sinceLabel = (since: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" }).format(
    new Date(since),
  )

/**
 * "See updates" in Home's greeting. Opens a small summary of what's new since
 * the last sign-in, one count per category, so members never leave Home.
 */
export default function WhatsNewButton({ digest }: { digest: WhatsNewDigest }) {
  const [open, setOpen] = useState(false)
  const titleId = useId()

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-analytics-event="curated_click"
        data-analytics-id="home-whats-new"
        data-analytics-label="See updates"
        className="inline-flex items-center gap-0.5 whitespace-nowrap font-semibold text-sun underline-offset-4 hover:underline"
      >
        See updates
        <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId} className="sm:max-w-lg">
        <div className="px-5 pb-4 pt-5 sm:px-7 sm:pb-6 sm:pt-7">
          <h2 id={titleId} className="pr-10 text-xl font-bold text-zinc-900">
            {digest.total === 1 ? "1 new update" : `${digest.total} new updates`}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-600">Since you last signed in on {sinceLabel(digest.since)}</p>

          <ul className="mt-4 divide-y divide-zinc-200 border-t border-zinc-200">
            {digest.sections.map((section) => (
              <li key={section.key} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="min-w-0 text-[15px] font-semibold leading-6 text-zinc-900">{section.title}</h3>
                  {section.more && (
                    <a
                      href={section.more.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-analytics-event="curated_click"
                      data-analytics-id={`whats-new-${section.key}`}
                      data-analytics-label={section.more.label}
                      className="inline-flex flex-none items-center gap-1 whitespace-nowrap text-sm font-semibold text-ipn hover:underline"
                    >
                      {section.more.label}
                      <ArrowUpRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
                <p className="text-sm leading-5 text-zinc-600">{section.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
    </>
  )
}
