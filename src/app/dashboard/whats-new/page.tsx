import type { Metadata } from "next"
import type { ComponentType, ReactNode, SVGProps } from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  SparklesIcon,
  TicketIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline"
import { createClient } from "@/lib/supabase/server"
import type { WhatsNewItem, WhatsNewLink, WhatsNewSection, WhatsNewSectionKey } from "@/lib/whats-new/digest"
import { loadWhatsNew } from "@/lib/whats-new/load"
import { whatsNewWindow } from "@/lib/whats-new/window"
import WhatsNewVisit from "../WhatsNewVisit"

export const metadata: Metadata = {
  title: "What's new | IPN Member Portal",
  description: "Everything new at IPN since your last sign-in.",
}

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

/** Every action opens in a new tab, so this page stays a checklist to come back to. */
function NewTabLink({ link, section, className, children }: { link: WhatsNewLink; section: WhatsNewSectionKey; className: string; children?: ReactNode }) {
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      data-analytics-event="curated_click"
      data-analytics-id={`whats-new-${section}`}
      data-analytics-label={link.label}
      className={className}
    >
      {children ?? link.label}
      <ArrowUpRightIcon className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

function Thumb({ item, Icon }: { item: WhatsNewItem; Icon: ComponentType<SVGProps<SVGSVGElement>> }) {
  const shape = item.person ? "h-11 w-11 rounded-full" : "h-11 w-[4.25rem] rounded-lg sm:h-12 sm:w-[5.25rem]"
  if (item.image) {
    // eslint-disable-next-line @next/next/no-img-element -- covers and avatars come from several hosts.
    return <img src={item.image} alt="" className={`flex-none bg-ipn-light object-cover ${shape}`} />
  }
  const initials = item.title
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center bg-ipn-light text-xs font-semibold text-ipn ${shape}`}>
      {item.person ? initials : <Icon className="h-5 w-5" />}
    </span>
  )
}

function Section({ section }: { section: WhatsNewSection }) {
  const Icon = ICONS[section.key]
  const wrapMeta = section.key === "portal"
  return (
    <section id={section.key} aria-labelledby={`${section.key}-title`} className="scroll-mt-6">
      <div className="flex items-center justify-between gap-4 border-b border-ipn-rule pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-ipn-light text-ipn">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id={`${section.key}-title`} className="text-lg font-semibold leading-6 text-zinc-950">
              {section.title}
            </h2>
            <p className="text-sm leading-5 text-zinc-500 max-sm:line-clamp-2 sm:truncate">{section.summary}</p>
          </div>
        </div>
        {section.more && (
          <NewTabLink
            link={section.more}
            section={section.key}
            className="hidden flex-none items-center gap-1 whitespace-nowrap text-sm font-semibold text-ipn hover:underline sm:inline-flex"
          />
        )}
      </div>
      <ul className="mt-1">
        {section.items.map((item) => (
          <li
            key={item.id}
            className={`flex items-start gap-3 border-b border-zinc-100 py-3 last:border-b-0 sm:items-center sm:gap-4 ${
              item.waiting ? "-mx-3 my-1 rounded-xl border-b-0 bg-ipn-light/60 px-3" : ""
            }`}
          >
            <Thumb item={item} Icon={Icon} />
            <div className="min-w-0 flex-1">
              {item.tag && <p className="text-[11px] font-semibold uppercase leading-4 tracking-wide text-ipn">{item.tag}</p>}
              <p className="text-[15px] font-semibold leading-6 text-zinc-900 max-sm:line-clamp-2 sm:truncate">{item.title}</p>
              {item.meta && (
                <p className={`text-sm leading-5 text-zinc-500 ${wrapMeta ? "" : "max-sm:line-clamp-2 sm:truncate"}`}>{item.meta}</p>
              )}
              {/* On phones the action sits under the text, so titles keep the full width. */}
              {item.cta && (
                <NewTabLink
                  link={item.cta}
                  section={section.key}
                  className="mt-1 inline-flex items-center gap-1 text-sm font-semibold leading-6 text-ipn hover:underline sm:hidden"
                />
              )}
            </div>
            {item.cta && (
              <NewTabLink
                link={item.cta}
                section={section.key}
                className={`btn ${item.waiting ? "btn-primary" : "btn-secondary"} btn-sm hidden flex-none sm:inline-flex [&_svg]:h-3.5 [&_svg]:w-3.5`}
              />
            )}
          </li>
        ))}
      </ul>
      {section.more && (
        <NewTabLink
          link={section.more}
          section={section.key}
          className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-ipn hover:underline sm:hidden"
        />
      )}
    </section>
  )
}

export default async function WhatsNewPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { since, visitOpen } = await whatsNewWindow(user, new Date().toISOString())
  const digest = await loadWhatsNew(supabase, user, since)

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <WhatsNewVisit since={digest.since} visitOpen={visitOpen} />
      <header>
        <p className="text-sm font-semibold text-ipn">Since your last sign-in on {sinceLabel(digest.since)}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">What&apos;s new at IPN</h1>
        {digest.sections.length > 1 && (
          <nav aria-label="Jump to a section" className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {digest.sections.map((section) => {
              const Icon = ICONS[section.key]
              return (
                <a
                  key={section.key}
                  href={`#${section.key}`}
                  className="inline-flex flex-none items-center gap-2 rounded-full border border-ipn-rule bg-white py-1.5 pl-3 pr-1.5 text-sm font-medium text-zinc-700 transition hover:border-ipn/40 hover:text-ipn"
                >
                  <Icon className="h-4 w-4 text-ipn" aria-hidden="true" />
                  {section.title}
                  <span className="min-w-6 rounded-full bg-ipn-light px-1.5 text-center text-xs font-semibold leading-5 text-ipn">
                    {section.count || section.items.length}
                  </span>
                </a>
              )
            })}
          </nav>
        )}
      </header>

      {digest.sections.length ? (
        <div className="mt-8 space-y-10 sm:mt-10">
          {digest.sections.map((section) => (
            <Section key={section.key} section={section} />
          ))}
          {digest.total === 0 && (
            <p className="flex items-center gap-2 text-sm text-zinc-500">
              <CheckCircleIcon className="h-5 w-5 text-ipn" aria-hidden="true" />
              Nothing else is new since your last sign-in.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-ipn-rule bg-white px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ipn-light text-ipn">
            <CheckCircleIcon className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-zinc-950">You&apos;re all caught up</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-zinc-600">
            Nothing new since your last sign-in. New events, conferences and resources will show up here.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/dashboard/events" className="btn btn-secondary btn-sm">
              Browse events
            </Link>
            <Link href="/dashboard" className="btn btn-quiet btn-sm">
              Back to Home
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
