"use client"

import { useId, useState, useTransition, type ComponentType, type ReactNode, type SVGProps } from "react"
import {
  BellAlertIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  CheckIcon,
  MapPinIcon,
  MicrophoneIcon,
  UserGroupIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline"
import Link from "next/link"
import EventArtwork from "@/components/events/EventArtwork"
import styles from "./EventArtworkCard.module.css"
import AddToCalendarButton, { CalendarLinks } from "@/components/events/AddToCalendarButton"
import EventDateTime from "@/components/events/EventDateTime"
import EventDateTile from "@/components/events/EventDateTile"
import ExternalRegistrationAction from "@/components/events/ExternalRegistrationAction"
import Dialog from "@/components/ui/Dialog"
import { registerForEvent, unregisterFromEvent } from "@/lib/events/actions"
import { canJoinEvent, registrationBand } from "@/lib/events/calendar"
import { externalRegistrationStatus } from "@/lib/events/external-registration"
import { getPortalAnalyticsContext } from "@/lib/portal-analytics/client"
import type { EventWithRegistration } from "@/lib/events/types"
import WhatsAppHandoffAction from "@/components/whatsapp/WhatsAppHandoffAction"
import { EVENT_CHAT_ACTION, PERMANENT_WHATSAPP_CHANNELS, eventWhatsAppChannel } from "@/lib/whatsapp/channels"

type Props = {
  event: EventWithRegistration
  /**
   * full: list card. compact: narrow list card. featured: Home spotlight.
   * detail: the event page, with the RSVP panel beside the story (children).
   */
  variant?: "compact" | "full" | "featured" | "detail"
  children?: ReactNode
}

function isOnlineEvent(event: EventWithRegistration) {
  return Boolean(event.join_url) || /online|zoom|virtual|google meet|teams/i.test(event.location_label ?? "")
}

function Fact({ icon: Icon, label, children }: { icon: ComponentType<SVGProps<SVGSVGElement>>; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-ipn-light text-ipn">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</dt>
        <dd className="mt-0.5 text-[15px] leading-6 text-zinc-800">{children}</dd>
      </div>
    </div>
  )
}

/** One sheet after RSVP: confirmation, calendar in one tap, reminders, and the IPN chat for this kind of event. */
function RsvpConfirmation({
  event,
  open,
  onClose,
}: {
  event: EventWithRegistration
  open: boolean
  onClose: () => void
}) {
  const titleId = useId()
  const chat = eventWhatsAppChannel(event)

  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId} hideClose>
      <div className="bg-plum px-6 pb-6 pt-7 text-white">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sun text-sun-ink">
          <CheckIcon className="h-7 w-7" strokeWidth={2.4} aria-hidden="true" />
        </span>
        <h2 id={titleId} className="mt-4 text-2xl font-semibold">
          You’re going!
        </h2>
        <p className="mt-1 text-base font-medium text-white">{event.title}</p>
        <p className="mt-0.5 text-sm text-white/75">
          <EventDateTime startsAt={event.starts_at} endsAt={event.ends_at} timezone={event.timezone} />
        </p>
      </div>

      <div className="flex flex-col gap-5 p-6">
        <section aria-label="Add to calendar">
          <h3 className="text-[15px] font-semibold text-zinc-900">Add it to your calendar</h3>
          <CalendarLinks event={event} className="mt-2.5" />
        </section>

        <p className="flex items-start gap-3 rounded-xl bg-zinc-50 p-3.5 text-sm leading-6 text-zinc-600">
          <BellAlertIcon className="mt-0.5 h-5 w-5 flex-none text-ipn" aria-hidden="true" />
          <span>
            We’ll email your confirmation now and remind you 24 hours and 1 hour before.
            {isOnlineEvent(event) && " The join button opens on the event page 24 hours before it starts."}
          </span>
        </p>

        <div className="flex flex-col gap-3 rounded-xl border border-ipn-rule p-3.5 sm:flex-row sm:items-center">
          <ChatBubbleLeftRightIcon className="hidden h-6 w-6 flex-none text-ipn sm:block" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-zinc-900">{PERMANENT_WHATSAPP_CHANNELS[chat].label} on WhatsApp</p>
            <p className="text-sm leading-5 text-zinc-600">Say hi to other members and ask questions before and after.</p>
          </div>
          <WhatsAppHandoffAction
            kind="permanent"
            slug={chat}
            source="event-rsvp-confirmation"
            label="Join chat"
            className="btn btn-secondary btn-sm w-full sm:w-auto"
          />
        </div>

        <button type="button" onClick={onClose} data-autofocus className="btn btn-primary btn-lg btn-block">
          Done
        </button>
      </div>
    </Dialog>
  )
}

export default function EventCard({ event, variant = "full", children }: Props) {
  const [registered, setRegistered] = useState(event.is_registered)
  const [count, setCount] = useState(event.registration_count)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [unrsvpConfirming, setUnrsvpConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const countLabel = registrationBand(count)
  const isCompact = variant === "compact"
  const isFeatured = variant === "featured"
  const isDetail = variant === "detail"
  const chat = eventWhatsAppChannel(event)
  const isExternalRegistration = Boolean(event.registration_url)
  const isLockedTicketedEvent =
    event.requires_verified_ticket && !event.has_verified_ticket
  const usesExternalRegistration =
    isExternalRegistration
    && !(event.requires_verified_ticket && event.has_verified_ticket)
  const canJoin = canJoinEvent(event.starts_at, event.timezone)
  const joinNoteId = useId()
  const joinNote = !canJoin ? "Opens 24 hours before start." : "Join link not available yet."
  const eventHref = `/dashboard/events/${event.slug}`

  function handleRegister() {
    setError(null)
    startTransition(async () => {
      const result = await registerForEvent(event.id, event.slug, getPortalAnalyticsContext())
      if (result.error) {
        setError(result.error)
        return
      }

      if (!registered) setCount((current) => current + 1)
      setRegistered(true)
      setConfirmOpen(true)
    })
  }

  function handleJoin() {
    if (event.join_url) {
      window.open(event.join_url, "_blank", "noopener,noreferrer")
    }
  }

  function handleUnrsvp() {
    startTransition(async () => {
      const result = await unregisterFromEvent(event.id, event.slug, getPortalAnalyticsContext())
      if (result.error) {
        setError(result.error)
      } else {
        setRegistered(false)
        setCount((c) => Math.max(0, c - 1))
        setUnrsvpConfirming(false)
      }
    })
  }

  const actions = (
    <>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {usesExternalRegistration ? (
        <>
          {isLockedTicketedEvent ? (
            <p className="text-sm leading-6 text-zinc-600">
              Register on Eventbrite with the same email you use for this
              portal. If the email does not match, use the Zoom link from
              your Eventbrite confirmation email.
            </p>
          ) : <p className={styles.actionStatus}>{externalRegistrationStatus(event.registration_provider)}</p>}
          <div className={styles.actionControls}>
            {event.registration_url && (
              <ExternalRegistrationAction
                url={event.registration_url}
                provider={event.registration_provider}
                analyticsId={`external-registration-${event.slug}`}
                className={styles.primaryButton}
              />
            )}
            <AddToCalendarButton event={event} compact className={styles.calendarButton} />
          </div>
        </>
      ) : !registered ? (
        <>
          <div className={styles.statusLine}>
            <p className={styles.actionStatus}>
              {isOnlineEvent(event) ? "RSVP to get reminders and the join link." : "RSVP to save your spot and get reminders."}
            </p>
            {countLabel && (
              <span className={styles.attendanceCount}>
                <UserGroupIcon className="h-4 w-4" aria-hidden="true" />
                {countLabel}
              </span>
            )}
          </div>
          <div className={styles.actionControls}>
            <button
              type="button"
              onClick={handleRegister}
              disabled={pending}
              data-analytics-event="curated_click"
              data-analytics-id={`event-rsvp-${event.slug}`}
              data-analytics-label="RSVP"
              className={styles.primaryButton}
            >
              {pending ? "Saving..." : "RSVP"}
            </button>
            <AddToCalendarButton event={event} compact className={styles.calendarButton} />
          </div>
        </>
      ) : (
        <>
          <div className={styles.statusLine}>
            <p className={styles.registeredStatus}>
              <CheckIcon className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              You’re registered
            </p>
            {countLabel && (
              <span className={styles.attendanceCount}>
                <UserGroupIcon className="h-4 w-4" aria-hidden="true" />
                {countLabel}
              </span>
            )}
          </div>
          <div className={styles.actionControls}>
            {isOnlineEvent(event) && (
              <div className={styles.joinAction}>
                {canJoin && event.join_url ? (
                  <button
                    type="button"
                    onClick={handleJoin}
                    data-analytics-event="curated_click"
                    data-analytics-id={`event-join-${event.slug}`}
                    data-analytics-label="Join event"
                    className={styles.primaryButton}
                  >
                    Join event
                  </button>
                ) : (
                  // Not yet joinable. The reason shows as a tip on hover, keyboard
                  // focus or a tap, instead of a caption under the button.
                  // aria-disabled (not disabled) keeps it focusable so the tip is reachable.
                  <button
                    type="button"
                    aria-disabled="true"
                    aria-describedby={joinNoteId}
                    data-tip={joinNote}
                    className={styles.primaryButton}
                  >
                    Join event
                    <span id={joinNoteId} className="sr-only">{joinNote}</span>
                  </button>
                )}
              </div>
            )}
            <AddToCalendarButton event={event} compact className={styles.calendarButton} />
          </div>
          {/* Chat and cancel share one row of icons; hovering or focusing one names it. */}
          <div className={styles.secondaryActions}>
            <WhatsAppHandoffAction
              kind="permanent"
              slug={chat}
              source={isDetail ? "event-detail" : "event-card"}
              label={EVENT_CHAT_ACTION[chat]}
              className={styles.iconAction}
              icon={<ChatBubbleLeftRightIcon className="h-5 w-5" aria-hidden="true" />}
            />
            {!unrsvpConfirming && (
              <button
                type="button"
                onClick={() => setUnrsvpConfirming(true)}
                aria-label="Cancel RSVP"
                data-tip="Cancel RSVP"
                data-analytics-event="curated_click"
                data-analytics-id={`event-cancel-rsvp-start-${event.slug}`}
                data-analytics-label="Cancel RSVP"
                className={`${styles.iconAction} ${styles.cancelAction}`}
              >
                <XCircleIcon className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>
          {unrsvpConfirming && (
            <div className={styles.cancelConfirmation}>
              <p className="text-sm text-zinc-700">Cancel your RSVP?</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleUnrsvp}
                  disabled={pending}
                  data-analytics-event="curated_click"
                  data-analytics-id={`event-cancel-rsvp-confirm-${event.slug}`}
                  data-analytics-label="Confirm cancel RSVP"
                  className="btn btn-sm border-red-200 bg-white text-red-700 hover:bg-red-50"
                >
                  Yes, cancel
                </button>
                <button type="button" onClick={() => setUnrsvpConfirming(false)} className="btn btn-secondary btn-sm">
                  Keep RSVP
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )

  const confirmation = (
    <RsvpConfirmation
      event={event}
      open={confirmOpen}
      onClose={() => setConfirmOpen(false)}
    />
  )

  if (isDetail) {
    return (
      <div className={styles.detail}>
        <header className={styles.detailHero}>
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <EventArtwork src={event.thumbnail_url} />
          </div>
          <div className="mt-6">
            <span className="inline-flex rounded-md bg-ipn-light px-2.5 py-1 text-xs font-semibold text-ipn">
              {event.event_type}
            </span>
            <h1 className="mt-3 text-[1.875rem] font-bold leading-[1.15] text-zinc-900 sm:text-4xl">
              {event.title}
            </h1>
            {event.summary && (
              <p className="mt-3 max-w-3xl text-[17px] leading-7 text-zinc-600">{event.summary}</p>
            )}
          </div>
        </header>

        <aside className={styles.detailActions} aria-label="Your RSVP">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <EventDateTile startsAt={event.starts_at} timezone={event.timezone} />
              <p className="min-w-0 text-sm font-medium leading-6 text-zinc-700">
                <EventDateTime startsAt={event.starts_at} endsAt={event.ends_at} timezone={event.timezone} />
              </p>
            </div>
            <div className={`${styles.eventActions} mt-5 border-t border-zinc-100 pt-5`}>{actions}</div>
          </div>
        </aside>

        <dl className={`${styles.detailFacts} grid gap-4 sm:grid-cols-2`}>
          <Fact icon={CalendarDaysIcon} label="When">
            <EventDateTime
              startsAt={event.starts_at}
              endsAt={event.ends_at}
              timezone={event.timezone}
              showEventTimezone
              secondaryClassName="text-sm text-zinc-500"
            />
          </Fact>
          {event.location_label && <Fact icon={MapPinIcon} label="Where">{event.location_label}</Fact>}
          {event.speakers && <Fact icon={MicrophoneIcon} label="With">{event.speakers}</Fact>}
          {countLabel && <Fact icon={UserGroupIcon} label="Attending">{countLabel}</Fact>}
        </dl>

        {children && <div className={styles.detailContent}>{children}</div>}
        {confirmation}
      </div>
    )
  }

  return (
    <article className={`${styles.card} ${!isCompact && !isLockedTicketedEvent && !error && !unrsvpConfirming ? styles.flush : ""} ${isFeatured ? styles.featured : ""} overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:border-ipn/25 hover:shadow-md`}>
      <div className={styles.layout}>
        <Link
          href={eventHref}
          data-analytics-event="curated_click"
          data-analytics-id={`event-detail-artwork-${event.slug}`}
          data-analytics-label="Event detail artwork"
          aria-label={`View ${event.title}`}
          className={styles.artwork}
        >
          <EventArtwork src={event.thumbnail_url} />
        </Link>

        <div className={styles.body}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="rounded-md bg-ipn-light px-2 py-0.5 text-xs font-semibold text-ipn">
              {event.event_type}
            </span>
            <span className="text-sm font-semibold text-zinc-800">
              <EventDateTime
                startsAt={event.starts_at}
                endsAt={event.ends_at}
                timezone={event.timezone}
              />
            </span>
          </div>

          <Link
            href={eventHref}
            data-analytics-event="curated_click"
            data-analytics-id={`event-detail-title-${event.slug}`}
            data-analytics-label="Event detail title"
            className="mt-2 block group"
          >
            <h3 title={event.title} className={`${isFeatured ? "text-2xl" : "text-lg sm:text-xl"} font-semibold leading-snug text-zinc-900 group-hover:text-ipn`}>
              {event.title}
            </h3>
          </Link>

          {event.summary && (
            <p className={`${styles.summary} mt-2 text-[15px] leading-6 text-zinc-600 ${isCompact ? "line-clamp-2" : "line-clamp-3"}`}>
              {event.summary}
            </p>
          )}

          <div className={`${styles.metadata} mt-3 flex flex-col gap-1.5 text-sm leading-5 text-zinc-600`}>
            {event.speakers && (
              <p className="flex min-w-0 items-center gap-2">
                <MicrophoneIcon className="h-4 w-4 flex-none text-zinc-400" aria-hidden="true" />
                <span className="sr-only">Speakers:</span>
                <span className="truncate">{event.speakers}</span>
              </p>
            )}
            {event.location_label && (
              <p className="flex min-w-0 items-center gap-2">
                <MapPinIcon className="h-4 w-4 flex-none text-zinc-400" aria-hidden="true" />
                <span className="sr-only">Location:</span>
                <span className="truncate">{event.location_label}</span>
              </p>
            )}
          </div>
        </div>

        <div className={`${styles.actions} ${styles.eventActions}`}>
          {actions}
        </div>
      </div>

      {confirmation}
    </article>
  )
}
