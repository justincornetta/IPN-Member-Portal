import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline"
import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import EventCard from "@/components/events/EventCard"
import { withTicketRegistrationState } from "@/lib/events/tickets"
import type {
  EventRecord,
  EventSpeakerLink,
  EventSpeakerLinkType,
  EventSpeakerPaper,
  EventSpeakerResource,
  EventSpeakerResources,
  EventWithRegistration,
} from "@/lib/events/types"

type Props = {
  params: Promise<{ slug: string }>
}

type NormalizedSpeakerResources = {
  papers: EventSpeakerPaper[]
  resources: EventSpeakerResource[]
  speakerLinks: EventSpeakerLink[]
}

const SPEAKER_LINK_TYPES = new Set<EventSpeakerLinkType>([
  "website",
  "email",
  "profile",
  "social",
  "other",
])


function cleanString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function asRecord(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function normalizeSpeakerResources(
  value: EventSpeakerResources | unknown,
): NormalizedSpeakerResources {
  const payload = asRecord(value)
  if (!payload) return { papers: [], resources: [], speakerLinks: [] }

  const papers = Array.isArray(payload.papers)
    ? payload.papers.flatMap((item) => {
        const record = asRecord(item)
        const title = cleanString(record?.title)
        if (!record || !title) return []

        return {
          title,
          url: cleanString(record.url),
          citation: cleanString(record.citation),
          note: cleanString(record.note),
        }
      })
    : []

  const resources = Array.isArray(payload.resources)
    ? payload.resources.flatMap((item) => {
        const record = asRecord(item)
        const title = cleanString(record?.title)
        if (!record || !title) return []

        return {
          title,
          url: cleanString(record.url),
          source: cleanString(record.source),
          note: cleanString(record.note),
        }
      })
    : []

  const rawSpeakerLinks = payload.speakerLinks ?? payload.speaker_links
  const speakerLinks = Array.isArray(rawSpeakerLinks)
    ? rawSpeakerLinks.flatMap((item) => {
        const record = asRecord(item)
        const label = cleanString(record?.label)
        if (!record || !label) return []

        const type = cleanString(record.type)

        return {
          label,
          url: cleanString(record.url),
          type:
            type && SPEAKER_LINK_TYPES.has(type as EventSpeakerLinkType)
              ? (type as EventSpeakerLinkType)
              : "other",
        }
      })
    : []

  return { papers, resources, speakerLinks }
}

function isIpnLabEvent(event: EventRecord) {
  const eventType = event.event_type.trim().toLowerCase()
  return eventType === "ipn lab" || eventType === "ipn labs"
}

function getYouTubeVideoId(event: EventRecord) {
  if (event.recording_source_id) return event.recording_source_id
  if (!event.recording_url) return null

  return (
    event.recording_url.match(/[?&]v=([^&]+)/)?.[1] ??
    event.recording_url.match(/youtu\.be\/([^?&]+)/)?.[1] ??
    event.recording_url.match(/youtube\.com\/embed\/([^?&]+)/)?.[1] ??
    null
  )
}

function analyticsSlug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80)
}

/** One linked material. Items without a link yet are plain text with "Coming soon". */
function MaterialItem({
  title,
  url,
  detail,
  note,
  analyticsId,
  analyticsLabel,
}: {
  title: string
  url?: string | null
  detail?: string | null
  note?: string | null
  analyticsId: string
  analyticsLabel: string
}) {
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-medium leading-6 ${url ? "text-ipn group-hover:underline" : "text-zinc-800"}`}>
          {title}
        </span>
        {detail && <span className="block text-sm leading-6 text-zinc-600">{detail}</span>}
        {note && <span className="block text-sm leading-6 text-zinc-600">{note}</span>}
      </span>
      {url ? (
        <ArrowTopRightOnSquareIcon className="mt-1 h-4 w-4 flex-none text-ipn" aria-hidden="true" />
      ) : (
        <span className="flex-none text-sm leading-6 text-zinc-600">Coming soon</span>
      )}
    </>
  )

  if (!url) return <li className="flex items-start gap-3 py-3">{content}</li>

  const isEmail = url.startsWith("mailto:")
  return (
    <li>
      <a
        href={url}
        target={isEmail ? undefined : "_blank"}
        rel={isEmail ? undefined : "noreferrer"}
        data-analytics-event="curated_click"
        data-analytics-id={analyticsId}
        data-analytics-label={analyticsLabel}
        className="group flex items-start gap-3 py-3"
      >
        {content}
      </a>
    </li>
  )
}

function MaterialList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200">{children}</ul>
    </section>
  )
}

function SpeakerResourcesSection({ resources }: { resources: NormalizedSpeakerResources }) {
  return (
    <>
      {resources.resources.length > 0 && (
        <MaterialList title="Resources">
          {resources.resources.map((resource) => (
            <MaterialItem
              key={resource.title}
              title={resource.title}
              url={resource.url}
              detail={resource.source}
              note={resource.note}
              analyticsId={`event-material-resource-${analyticsSlug(resource.title)}`}
              analyticsLabel="Event resource"
            />
          ))}
        </MaterialList>
      )}
      {resources.papers.length > 0 && (
        <MaterialList title="Suggested reading">
          {resources.papers.map((paper) => (
            <MaterialItem
              key={paper.title}
              title={paper.title}
              url={paper.url}
              detail={paper.citation}
              note={paper.note}
              analyticsId={`event-material-paper-${analyticsSlug(paper.title)}`}
              analyticsLabel="Event paper"
            />
          ))}
        </MaterialList>
      )}
      {resources.speakerLinks.length > 0 && (
        <MaterialList title="Speaker links">
          {resources.speakerLinks.map((link) => (
            <MaterialItem
              key={`${link.type}-${link.label}`}
              title={link.label}
              url={link.url}
              analyticsId={`speaker-link-${link.type}-${analyticsSlug(link.label)}`}
              analyticsLabel="Speaker link"
            />
          ))}
        </MaterialList>
      )}
    </>
  )
}

function RecordingDetail({ event }: { event: EventRecord }) {
  const youtubeVideoId = getYouTubeVideoId(event)

  return (
    <article>
      <div className="aspect-video overflow-hidden rounded-2xl bg-zinc-950">
        {youtubeVideoId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${youtubeVideoId}`}
            title={event.title}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : event.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={event.thumbnail_url}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-plum bg-[url(/brand/neural/quiet-synapses-full-width.webp)] bg-cover bg-center" />
        )}
      </div>

      <div className="mt-5">
        <h1 className="text-2xl font-bold leading-tight text-zinc-900">{event.title}</h1>
        {event.speakers && <p className="mt-2 text-[15px] text-zinc-800">{event.speakers}</p>}
        <p className="mt-1 text-sm text-zinc-600">
          {new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: event.timezone }).format(
            new Date(event.recording_published_at ?? event.starts_at),
          )}
          {` · ${event.recording_category ?? event.event_type}`}
        </p>

        {event.recording_url && !youtubeVideoId && (
          <a
            href={event.recording_url}
            target="_blank"
            rel="noreferrer"
            data-analytics-event="curated_click"
            data-analytics-id={`watch-recording-${event.slug}`}
            data-analytics-label="Watch recording"
            className="btn btn-primary mt-5"
          >
            Watch recording
            <ArrowTopRightOnSquareIcon aria-hidden="true" />
          </a>
        )}

        {(event.description || event.summary) && (
          <div className="mt-5 space-y-3 text-base leading-7 text-zinc-700">
            {(event.description ?? event.summary ?? "")
              .split("\n")
              .map((paragraph, index) => (
                <p key={`${index}-${paragraph}`}>{paragraph}</p>
              ))}
          </div>
        )}
      </div>
    </article>
  )
}

export default async function EventDetailPage({ params }: Props) {
  const { slug } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .single()

  if (!event) notFound()

  const eventRecord = event as EventRecord
  const speakerResources = normalizeSpeakerResources(eventRecord.speaker_resources)

  if (eventRecord.is_recording) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-8">
        <Link
          href="/dashboard/events?tab=recordings"
          className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-ipn hover:underline"
        >
          <span aria-hidden="true">←</span> All recordings
        </Link>

        <RecordingDetail event={eventRecord} />

        {isIpnLabEvent(eventRecord) &&
          (speakerResources.papers.length > 0 ||
            speakerResources.resources.length > 0 ||
            speakerResources.speakerLinks.length > 0) && (
          <div className="mt-2 flex flex-col gap-6"><SpeakerResourcesSection resources={speakerResources} /></div>
        )}
      </div>
    )
  }

  const { data: registration } = await supabase
    .from("event_registrations")
    .select("event_id")
    .eq("event_id", eventRecord.id)
    .eq("user_id", user.id)
    .maybeSingle()

  let hasVerifiedTicket = false
  if (eventRecord.requires_verified_ticket && user.email) {
    const { data: ticket } = await supabase
      .from("event_ticket_access")
      .select("event_id")
      .eq("event_id", eventRecord.id)
      .eq("attendee_email_normalized", user.email.trim().toLowerCase())
      .maybeSingle()
    hasVerifiedTicket = Boolean(ticket)
  }

  const eventWithRegistration: EventWithRegistration = withTicketRegistrationState(
    eventRecord,
    Boolean(registration),
    hasVerifiedTicket,
  )
  const eventChatAvailable =
    eventWithRegistration.chat_status === "active" && eventWithRegistration.is_registered
      && eventWithRegistration.chat_platform === "whatsapp"
      && Boolean(eventWithRegistration.chat_external_url)
  const clientEvent = {
    ...eventWithRegistration,
    chat_external_url: eventChatAvailable ? "available" : null,
  }

  const hasSpeakerResources = isIpnLabEvent(eventRecord) &&
    (speakerResources.papers.length > 0 ||
      speakerResources.resources.length > 0 ||
      speakerResources.speakerLinks.length > 0)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6">
      <Link
        href="/dashboard/events"
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-ipn hover:underline"
      >
        <span aria-hidden="true">←</span> All events
      </Link>

      <EventCard event={clientEvent} variant="detail">
        {(eventRecord.description || eventRecord.location_details) && (
          <section className="max-w-3xl">
            {eventRecord.description && (
              <>
                <h2 className="text-lg font-semibold text-zinc-900">
                  About this event
                </h2>
                <div className="mt-2 space-y-3 text-base leading-7 text-zinc-700">
                  {eventRecord.description.split("\n").filter(Boolean).map((paragraph, index) => (
                    <p key={`${index}-${paragraph}`}>{paragraph}</p>
                  ))}
                </div>
              </>
            )}

            {eventRecord.location_details && (
              <div className={eventRecord.description ? "mt-6" : ""}>
                <h2 className="text-lg font-semibold text-zinc-900">
                  Getting there
                </h2>
                <p className="mt-2 text-base leading-7 text-zinc-700">
                  {eventRecord.location_details}
                </p>
              </div>
            )}
          </section>
        )}

        {hasSpeakerResources && <SpeakerResourcesSection resources={speakerResources} />}
      </EventCard>
    </div>
  )
}
