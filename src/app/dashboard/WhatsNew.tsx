"use client"

import { useEffect, useId, useRef, useState, useTransition, type ComponentType, type SVGProps } from "react"
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  EnvelopeOpenIcon,
  SparklesIcon,
  TicketIcon,
  UserGroupIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline"
import type { WhatsNewDigest, WhatsNewGroup, WhatsNewItem, WhatsNewKind, WhatsNewLink } from "@/lib/whats-new/digest"
import { beginWhatsNewVisit, markWhatsNewSeen } from "@/lib/whats-new/actions"

const ICONS: Record<WhatsNewKind, ComponentType<SVGProps<SVGSVGElement>>> = {
  requests: UserPlusIcon,
  events: CalendarDaysIcon,
  conferences: TicketIcon,
  newsletters: EnvelopeOpenIcon,
  resources: BookOpenIcon,
  members: UserGroupIcon,
  portal: SparklesIcon,
}

const sinceLabel = (since: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }).format(new Date(since))

/** Every action opens in a new tab, so Home stays where the member left it. */
function NewTabLink({ link, kind, className, children }: { link: WhatsNewLink; kind: WhatsNewKind; className: string; children?: React.ReactNode }) {
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      data-analytics-event="curated_click"
      data-analytics-id={`whats-new-${kind}`}
      data-analytics-label={link.label}
      className={className}
    >
      {children ?? link.label}
      <ArrowUpRightIcon className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

function Thumb({ item, round }: { item: WhatsNewItem; round: boolean }) {
  const shape = round ? "rounded-full" : "rounded-lg"
  if (item.image) {
    // eslint-disable-next-line @next/next/no-img-element -- member avatars and covers come from several hosts.
    return <img src={item.image} alt="" className={`h-10 w-10 flex-none object-cover ${shape}`} />
  }
  const initials = item.title
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
  return (
    <span aria-hidden="true" className={`flex h-10 w-10 flex-none items-center justify-center bg-ipn-light text-xs font-semibold text-ipn ${shape}`}>
      {round ? initials : <SparklesIcon className="h-4 w-4" />}
    </span>
  )
}

function Faces({ faces }: { faces: NonNullable<WhatsNewGroup["faces"]> }) {
  return (
    <span className="hidden -space-x-2 sm:flex" aria-hidden="true">
      {faces.map((face, index) =>
        face.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- member avatars come from several hosts.
          <img key={face.id} src={face.image} alt="" style={{ zIndex: faces.length - index }} className="relative h-7 w-7 rounded-full object-cover ring-2 ring-white" />
        ) : (
          <span
            key={face.id}
            style={{ zIndex: faces.length - index }}
            className="relative flex h-7 w-7 items-center justify-center rounded-full bg-ipn-light text-[10px] font-semibold text-ipn ring-2 ring-white"
          >
            {face.name
              .split(" ")
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </span>
        ),
      )}
    </span>
  )
}

function Row({ group, open, onToggle }: { group: WhatsNewGroup; open: boolean; onToggle: () => void }) {
  const Icon = ICONS[group.kind]
  const panelId = useId()
  const round = group.kind === "requests" || group.kind === "members"
  const expandable = group.items.length > 0 && !(group.kind === "portal" && group.count === 1)

  return (
    <li className={group.needsAction ? "bg-ipn-light/60" : undefined}>
      <div className="flex items-start gap-3 px-4 py-3.5 sm:items-center sm:gap-4 sm:px-5">
        <span className={`mt-0.5 flex h-10 w-10 flex-none items-center justify-center rounded-full sm:mt-0 ${group.needsAction ? "bg-white text-ipn shadow-sm" : "bg-ipn-light text-ipn"}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          {expandable ? (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              aria-controls={panelId}
              className="group block w-full min-w-0 text-left"
            >
              <RowText group={group} />
            </button>
          ) : (
            <RowText group={group} />
          )}
          {group.cta && (
            <NewTabLink link={group.cta} kind={group.kind} className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-ipn hover:underline sm:hidden" />
          )}
        </div>
        {group.faces && <Faces faces={group.faces} />}
        {group.cta && (
          <NewTabLink
            link={group.cta}
            kind={group.kind}
            className="hidden flex-none items-center gap-1 whitespace-nowrap text-sm font-semibold text-ipn hover:underline sm:inline-flex"
          />
        )}
        {expandable && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={panelId}
            className="-mr-2 flex h-11 w-11 flex-none items-center justify-center rounded-full text-zinc-500 transition hover:bg-ipn-light hover:text-ipn"
          >
            <ChevronDownIcon className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            <span className="sr-only">{open ? "Hide" : "Show"} {group.headline.toLowerCase()}</span>
          </button>
        )}
      </div>
      {expandable && open && (
        <ul id={panelId} className="grid grid-cols-1 gap-2 px-4 pb-4 sm:grid-cols-2 sm:px-5 sm:pl-[4.75rem]">
          {group.items.map((item) => (
            <li key={item.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-zinc-200 bg-white p-2.5 pr-3">
              <Thumb item={item} round={round} />
              <div className="min-w-0 flex-1">
                {item.tag && <p className="text-[11px] font-semibold uppercase tracking-wide text-ipn">{item.tag}</p>}
                <p className="text-sm font-semibold leading-5 text-zinc-900 max-sm:line-clamp-2 sm:truncate">{item.title}</p>
                {item.meta && <p className="text-xs leading-5 text-zinc-500 max-sm:line-clamp-2 sm:truncate">{item.meta}</p>}
              </div>
              {item.cta && (
                <NewTabLink link={item.cta} kind={group.kind} className="btn btn-secondary btn-sm flex-none [&_svg]:h-3.5 [&_svg]:w-3.5" />
              )}
            </li>
          ))}
          {group.count > group.items.length && group.cta && (
            <li className="flex items-center sm:col-span-2">
              <NewTabLink link={group.cta} kind={group.kind} className="inline-flex items-center gap-1 text-sm font-semibold text-ipn hover:underline">
                {`See all ${group.count}`}
              </NewTabLink>
            </li>
          )}
        </ul>
      )}
    </li>
  )
}

function RowText({ group }: { group: WhatsNewGroup }) {
  return (
    <span className="block min-w-0 text-[15px] leading-6 text-zinc-800 max-sm:line-clamp-2 sm:truncate">
      <span className="font-semibold group-hover:text-ipn">{group.headline}</span>{" "}
      <span className="text-zinc-600">{group.detail}</span>
    </span>
  )
}

/**
 * "What's new since your last visit": one tidy line per kind of update, each
 * with its own action, opening to the individual items on demand.
 */
export default function WhatsNew({ digest, visitOpen }: { digest: WhatsNewDigest; visitOpen: boolean }) {
  const updates = digest.groups.filter((group) => group.kind !== "requests")
  const requests = digest.groups.find((group) => group.kind === "requests")
  const [cleared, setCleared] = useState(false)
  const [open, setOpen] = useState<WhatsNewKind | null>(updates[0]?.kind ?? null)
  const [pending, startTransition] = useTransition()
  const began = useRef(false)

  useEffect(() => {
    if (visitOpen || began.current) return
    began.current = true
    void beginWhatsNewVisit(digest.since)
  }, [digest.since, visitOpen])

  const visible = cleared ? [] : updates
  if (!visible.length && !requests) return null

  // Only requests waiting: the single banner members already know.
  if (!visible.length && requests) {
    return (
      <ul aria-label="Waiting on you" className="overflow-hidden rounded-2xl border border-ipn-rule">
        <Row group={requests} open={open === "requests"} onToggle={() => setOpen(open === "requests" ? null : "requests")} />
      </ul>
    )
  }

  const total = digest.total
  return (
    <section aria-labelledby="whats-new-title" className="overflow-hidden rounded-2xl border border-ipn-rule bg-white">
      <header className="flex items-center justify-between gap-4 border-b border-ipn-rule px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 id="whats-new-title" className="text-base font-semibold text-zinc-950 sm:text-lg">
            What&apos;s new
          </h2>
          <p className="text-sm text-zinc-500">
            Since your last visit on {sinceLabel(digest.since)} · {total === 1 ? "1 update" : `${total} updates`}
          </p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await markWhatsNewSeen()
              if (!result.error) setCleared(true)
            })
          }
          className="btn btn-quiet btn-sm -mr-2 flex-none"
        >
          {pending ? "Clearing…" : "Mark all as seen"}
        </button>
      </header>
      <ul className="divide-y divide-ipn-rule">
        {[...(requests ? [requests] : []), ...visible].map((group) => (
          <Row key={group.kind} group={group} open={open === group.kind} onToggle={() => setOpen(open === group.kind ? null : group.kind)} />
        ))}
      </ul>
    </section>
  )
}
