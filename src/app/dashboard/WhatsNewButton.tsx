"use client"

import { useId, useState, type ComponentType, type SVGProps } from "react"
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChevronRightIcon,
  SparklesIcon,
  TicketIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline"
import Dialog from "@/components/ui/Dialog"
import type { WhatsNewDigest, WhatsNewSectionKey } from "@/lib/whats-new/digest"

const ICONS: Record<WhatsNewSectionKey, ComponentType<SVGProps<SVGSVGElement>>> = {
  events: CalendarDaysIcon,
  conferences: TicketIcon,
  resources: BookOpenIcon,
  community: UserGroupIcon,
  portal: SparklesIcon,
}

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
          <p className="pr-10 text-sm font-semibold text-ipn">Since your last sign-in on {sinceLabel(digest.since)}</p>
          <h2 id={titleId} className="mt-1 text-2xl font-bold tracking-tight text-zinc-950">
            {digest.total === 1 ? "1 new update" : `${digest.total} new updates`}
          </h2>

          <ul className="mt-4 divide-y divide-zinc-100 border-t border-zinc-100 sm:mt-5">
            {digest.sections.map((section) => {
              const Icon = ICONS[section.key]
              return (
                <li key={section.key} className="flex items-center gap-3.5 py-3 sm:gap-4 sm:py-4">
                  <span className="flex h-12 w-12 flex-none flex-col items-center justify-center rounded-xl bg-ipn-light text-ipn">
                    <span className="text-lg font-bold leading-none tabular-nums">{section.count}</span>
                    <Icon className="mt-1 h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="min-w-0 text-[15px] font-semibold leading-6 text-zinc-950">{section.title}</h3>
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
                    <p className="text-sm leading-5 text-zinc-500">{section.summary}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </Dialog>
    </>
  )
}
