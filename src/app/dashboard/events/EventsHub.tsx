"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { PlayIcon } from "@heroicons/react/24/solid"
import type { ConferenceRecord } from "@/lib/conferences/types"
import type { EventRecord, EventWithRegistration } from "@/lib/events/types"
import EmptyState from "@/components/ui/EmptyState"
import SearchField from "@/components/ui/SearchField"
import { useUrlParam, useUrlSearch } from "@/lib/use-url-param"
import UpcomingAgenda from "./UpcomingAgenda"

type Props = {
  upcomingEvents: EventWithRegistration[]
  recordings: EventRecord[]
  conferences: ConferenceRecord[]
  registeredMeetupIds?: string[]
}

type EventTab = "upcoming" | "recordings"
type RecordingTab = "IPN Lab" | "PsychedelX"

/** Phones start with a few recordings; larger screens show the whole grid. */
const PHONE_PAGE = 6
const ALL_RECORDING_YEARS = "all"
const ALL_RECORDING_CATEGORIES = "all"
const PSYCHEDELX_CATEGORY_ORDER = [
  "Participant Talk",
  "Q&A",
  "Keynote Speech",
  "Panel",
  "Closing Ceremony",
]

function recordingYear(event: EventRecord) {
  const value = event.recording_published_at ?? event.starts_at
  return new Date(value).getUTCFullYear().toString()
}

/** Recordings are filed by day; the time of day means nothing once an event is over. */
function recordingDate(event: EventRecord) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: event.timezone,
  }).format(new Date(event.recording_published_at ?? event.starts_at))
}

function recordingsByType(recordings: EventRecord[], type: RecordingTab) {
  return recordings.filter((recording) => recording.event_type === type)
}

function eventTabFromParam(value: string | null): EventTab {
  return value === "recordings" ? "recordings" : "upcoming"
}

function RecordingCard({ recording }: { recording: EventRecord }) {
  return (
    <Link
      href={`/dashboard/events/${recording.slug}`}
      data-analytics-event="curated_click"
      data-analytics-id={`recording-detail-card-${recording.slug}`}
      data-analytics-label="Recording detail card"
      className="group block min-w-0"
    >
      <article>
        <div className="relative aspect-video overflow-hidden rounded-xl bg-zinc-900">
          {recording.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={recording.thumbnail_url}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-plum bg-[url(/brand/neural/quiet-synapses-full-width.webp)] bg-cover bg-center" />
          )}
          <span className="absolute bottom-2 left-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white">
            <PlayIcon className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <h2 className="mt-3 line-clamp-2 text-base font-semibold leading-snug text-zinc-900 group-hover:text-ipn">
          {recording.title}
        </h2>
        {recording.speakers && (
          <p className="mt-1 line-clamp-1 text-sm text-zinc-700">{recording.speakers}</p>
        )}
        <p className="mt-1 text-sm text-zinc-600">
          {recordingDate(recording)}
          {recording.recording_category && ` · ${recording.recording_category}`}
        </p>
      </article>
    </Link>
  )
}

export default function EventsHub({
  upcomingEvents,
  recordings,
  conferences,
  registeredMeetupIds = [],
}: Props) {
  const searchParams = useSearchParams()
  const activeTab = eventTabFromParam(searchParams.get("tab"))
  const [series, setSeries] = useUrlParam("series", "psychedelx")
  const recordingTab: RecordingTab = series === "labs" ? "IPN Lab" : "PsychedelX"
  const [recordingQuery, setRecordingQuery] = useUrlSearch()
  const [psychedelXYear, setPsychedelXYear] = useUrlParam("year", ALL_RECORDING_YEARS)
  const [psychedelXCategory, setPsychedelXCategory] = useUrlParam("type", ALL_RECORDING_CATEGORIES)
  const [visibleRecordingCount, setVisibleRecordingCount] = useState(PHONE_PAGE)

  const ipnLabsRecordings = useMemo(
    () => recordingsByType(recordings, "IPN Lab"),
    [recordings],
  )
  const psychedelXRecordings = useMemo(
    () => recordingsByType(recordings, "PsychedelX"),
    [recordings],
  )
  const psychedelXYears = useMemo(
    () =>
      Array.from(new Set(psychedelXRecordings.map(recordingYear))).sort(
        (a, b) => Number(b) - Number(a),
      ),
    [psychedelXRecordings],
  )
  const psychedelXCategories = useMemo(
    () =>
      Array.from(
        new Set(
          psychedelXRecordings
            .map((recording) => recording.recording_category)
            .filter(Boolean) as string[],
        ),
      ).sort((a, b) => {
        const aIndex = PSYCHEDELX_CATEGORY_ORDER.indexOf(a)
        const bIndex = PSYCHEDELX_CATEGORY_ORDER.indexOf(b)

        if (aIndex === -1 && bIndex === -1) return a.localeCompare(b)
        if (aIndex === -1) return 1
        if (bIndex === -1) return -1

        return aIndex - bIndex
      }),
    [psychedelXRecordings],
  )
  const activeRecordings = useMemo(() => {
    const query = recordingQuery.trim().toLowerCase()
    const baseRecordings =
      recordingTab === "IPN Lab" ? ipnLabsRecordings : psychedelXRecordings

    return baseRecordings.filter((recording) => {
      const matchesTitle = query
        ? recording.title.toLowerCase().includes(query)
        : true
      const matchesYear =
        recordingTab !== "PsychedelX" ||
        psychedelXYear === ALL_RECORDING_YEARS ||
        recordingYear(recording) === psychedelXYear
      const matchesCategory =
        recordingTab !== "PsychedelX" ||
        psychedelXCategory === ALL_RECORDING_CATEGORIES ||
        recording.recording_category === psychedelXCategory

      return matchesTitle && matchesYear && matchesCategory
    })
  }, [
    ipnLabsRecordings,
    psychedelXCategory,
    psychedelXRecordings,
    psychedelXYear,
    recordingQuery,
    recordingTab,
  ])
  return activeTab === "upcoming" ? (
    upcomingEvents.length || conferences.some((conference) => conference.meetups.length) ? (
      <UpcomingAgenda
        events={upcomingEvents}
        conferences={conferences}
        registeredMeetupIds={registeredMeetupIds}
      />
    ) : (
      <EmptyState title="No upcoming events right now.">
        <Link href="/dashboard/events?tab=recordings" className="btn btn-secondary btn-sm">
          Watch recordings
        </Link>
      </EmptyState>
    )
  ) : (
    <section aria-label="Recordings" className="flex flex-col gap-4">
      <div role="group" aria-label="Series" className="tab-row">
        {([["psychedelx", "PsychedelX"], ["labs", "IPN Labs"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={(recordingTab === "IPN Lab" ? "labs" : "psychedelx") === id}
            onClick={() => setSeries(id)}
            className="tab"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          label="Search recordings by title"
          placeholder="Search titles"
          value={recordingQuery}
          onChange={setRecordingQuery}
          className="min-w-0 flex-1 sm:max-w-72"
        />
        {recordingTab === "PsychedelX" && (
          <>
            <select
              value={psychedelXYear}
              onChange={(event) => setPsychedelXYear(event.target.value)}
              className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-800"
              aria-label="Year"
            >
              <option value={ALL_RECORDING_YEARS}>All years</option>
              {psychedelXYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            <div
              role="group"
              aria-label="Type of recording"
              className="-mx-4 flex min-w-0 basis-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:basis-auto sm:flex-wrap sm:px-0"
            >
              {[ALL_RECORDING_CATEGORIES, ...psychedelXCategories].map((category) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={psychedelXCategory === category}
                  onClick={() => setPsychedelXCategory(category)}
                  className="chip"
                >
                  {category === ALL_RECORDING_CATEGORIES ? "All types" : category}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {activeRecordings.length ? (
        <>
          <div className="mt-2 grid min-w-0 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {activeRecordings.map((recording, index) => (
              <div key={recording.id} className={index >= visibleRecordingCount ? "min-w-0 max-sm:hidden" : "min-w-0"}>
                <RecordingCard recording={recording} />
              </div>
            ))}
          </div>
          {visibleRecordingCount < activeRecordings.length && (
            <button
              type="button"
              onClick={() => setVisibleRecordingCount((count) => count + PHONE_PAGE)}
              className="btn btn-secondary sm:hidden"
            >
              Show more recordings
            </button>
          )}
        </>
      ) : (
        <EmptyState title="No recordings match.">
          <button
            type="button"
            onClick={() => {
              setRecordingQuery("")
              setPsychedelXYear(ALL_RECORDING_YEARS)
              setPsychedelXCategory(ALL_RECORDING_CATEGORIES)
            }}
            className="btn btn-secondary btn-sm"
          >
            Clear filters
          </button>
        </EmptyState>
      )}
    </section>
  )
}
