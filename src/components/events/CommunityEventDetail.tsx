"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ChatBubbleLeftRightIcon, CheckIcon, MapPinIcon, XCircleIcon } from "@heroicons/react/24/outline"
import AddToCalendarButton from "@/components/events/AddToCalendarButton"
import EventArtwork from "@/components/events/EventArtwork"
import EventDateTime from "@/components/events/EventDateTime"
import ExternalRegistrationAction from "@/components/events/ExternalRegistrationAction"
import WhatsAppHandoffAction from "@/components/whatsapp/WhatsAppHandoffAction"
import styles from "./EventArtworkCard.module.css"
import {
  cancelMeetupRsvp,
  rsvpToMeetup,
} from "@/lib/conferences/actions"
import { meetupDisplayDetails } from "@/lib/conferences/meetup-display"
import { externalRegistrationStatus } from "@/lib/events/external-registration"
import { EVENT_CHAT_ACTION } from "@/lib/whatsapp/channels"
import type {
  ConferenceMeetup,
  ConferenceRecord,
} from "@/lib/conferences/types"

export type CommunityActivity = {
  meetup: ConferenceMeetup
  conference: ConferenceRecord
}

/**
 * An IPN meetup at a conference, shown in the events list and on Home. It is
 * labelled with its conference and shows the conference photo, so members
 * can tell at a glance where and why it is happening.
 */
export default function CommunityEventDetail({
  item,
  compact = false,
  featured = false,
  isRegistered = false,
}: {
  item: CommunityActivity
  compact?: boolean
  featured?: boolean
  isRegistered?: boolean
}) {
  const { meetup, conference } = item
  const isExternalRegistration = Boolean(meetup.registrationUrl)
  const router = useRouter()
  const [registered, setRegistered] = useState(isRegistered)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const conferenceHref = `/dashboard/conferences/${conference.slug}`
  const location =
    meetup.location ||
    conference.venue ||
    [conference.city, conference.state ?? conference.country]
      .filter(Boolean)
      .join(", ") ||
    "Location to be announced"
  const isHorizons = conference.name.toLowerCase().includes("horizons")
  const imageUrl =
    meetup.imageUrl ||
    conference.cover_image_url ||
    (isHorizons ? "/events/horizons-community-meetup.png" : null)
  const display = meetupDisplayDetails(meetup, conference)
  const calendarEvent = {
    id: `community-${conference.id}-${meetup.id}`,
    title: meetup.title,
    starts_at: display.startsAt,
    ends_at: display.endsAt,
    timezone: display.timezone,
    summary: display.description,
    description: display.description,
    join_url: null,
    location_label: location,
    location_details: null,
  }

  function updateRsvp(nextRegistered: boolean) {
    setError(null)
    setRegistered(nextRegistered)
    startTransition(async () => {
      const result = nextRegistered
        ? await rsvpToMeetup(conference.id, meetup.id, conference.slug)
        : await cancelMeetupRsvp(conference.id, meetup.id, conference.slug)

      if (result.error) {
        setRegistered(!nextRegistered)
        setError(result.error)
        return
      }

      router.refresh()
    })
  }

  return (
    <article className={`${styles.card} ${compact ? "" : styles.flush} ${featured ? styles.featured : ""} overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300`}>
      <div className={styles.layout}>
        <Link href={conferenceHref} className={styles.artwork} aria-label={`View ${conference.name}`}>
          <EventArtwork src={imageUrl} fit={meetup.imageUrl || isHorizons ? "contain" : "cover"} />
        </Link>

        <div className={styles.body}>
          <p className="text-sm font-medium text-zinc-700">
            <EventDateTime startsAt={display.startsAt} endsAt={display.endsAt} timezone={display.timezone} />
            <span className="font-normal text-zinc-500"> · IPN meetup</span>
          </p>

          <Link
            href={conferenceHref}
            data-analytics-event="curated_click"
            data-analytics-id={`community-event-title-${meetup.id}`}
            data-analytics-label="View parent conference"
            className="group mt-1 block"
          >
            <h3 className={`${featured ? "text-xl sm:text-2xl" : "text-lg"} font-semibold leading-snug text-zinc-900 transition group-hover:text-ipn`}>
              {meetup.title}
            </h3>
            <span className="mt-0.5 block text-sm font-medium text-zinc-700">
              At {conference.name}
            </span>
          </Link>

          {display.description && (
            <p className={`${styles.summary} line-clamp-3 mt-2 text-[15px] leading-6 text-zinc-600`}>
              {display.description}
            </p>
          )}

          <div className={`${styles.metadata} mt-3 flex text-sm leading-5 text-zinc-600`}>
            <p className="flex min-w-0 items-center gap-2">
              <MapPinIcon className="h-4 w-4 flex-none text-zinc-500" aria-hidden="true" />
              <span className="sr-only">Location:</span>
              <span className="truncate">{location}</span>
            </p>
          </div>
        </div>

        <div className={`${styles.actions} ${styles.eventActions}`}>
          {isExternalRegistration ? (
            <>
              <p className={styles.actionStatus}>{externalRegistrationStatus(meetup.registrationProvider)}</p>
              <div className={styles.actionControls}>
                {meetup.registrationUrl && (
                  <ExternalRegistrationAction
                    url={meetup.registrationUrl}
                    provider={meetup.registrationProvider}
                    analyticsId={`community-event-external-registration-${meetup.id}`}
                    className="btn btn-primary"
                  />
                )}
                <AddToCalendarButton event={calendarEvent} />
              </div>
            </>
          ) : registered ? (
            <>
              <p className={styles.registeredStatus}>
                <CheckIcon className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
                You’re registered
              </p>
              <div className={styles.actionControls}>
                <AddToCalendarButton event={calendarEvent} />
              </div>
              <div className={styles.secondaryActions}>
                <WhatsAppHandoffAction
                  kind="permanent"
                  slug="conferences"
                  source="community-event-card"
                  label={EVENT_CHAT_ACTION.conferences}
                  className={styles.iconAction}
                  icon={<ChatBubbleLeftRightIcon className="h-5 w-5" aria-hidden="true" />}
                />
                <button
                  type="button"
                  onClick={() => updateRsvp(false)}
                  disabled={pending}
                  aria-label="Cancel RSVP"
                  data-tip="Cancel RSVP"
                  data-analytics-event="curated_click"
                  data-analytics-id={`community-event-cancel-rsvp-${meetup.id}`}
                  data-analytics-label="Cancel RSVP"
                  className={`${styles.iconAction} ${styles.cancelAction}`}
                >
                  <XCircleIcon className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.actionControls}>
                <button
                  type="button"
                  onClick={() => updateRsvp(true)}
                  disabled={pending}
                  data-analytics-event="curated_click"
                  data-analytics-id={`community-event-rsvp-${meetup.id}`}
                  data-analytics-label="RSVP"
                  className="btn btn-primary"
                >
                  {pending ? "Saving…" : "RSVP"}
                </button>
                <AddToCalendarButton event={calendarEvent} />
              </div>
            </>
          )}
          {!isExternalRegistration && error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      </div>
    </article>
  )
}
