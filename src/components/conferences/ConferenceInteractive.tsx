"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline"
import AttendeeAvatar from "./AttendeeAvatar"
import MemberProfileModal from "@/components/directory/MemberProfileModal"
import ExternalRegistrationAction from "@/components/events/ExternalRegistrationAction"
import {
  cancelConferenceRsvp,
  cancelMeetupRsvp,
  rsvpToConference,
  rsvpToMeetup,
  updateConferenceRsvpVisibility,
  updateMeetupRsvpVisibility,
} from "@/lib/conferences/actions"
import { formatMeetupDateTime } from "@/lib/conferences/format"
import { externalRegistrationStatus } from "@/lib/events/external-registration"
import type {
  ConferenceAttendee,
  ConferenceMeetup,
  ConferenceMeetupAttendanceState,
} from "@/lib/conferences/types"
import type { ConnectionEntry } from "@/lib/directory/types"

type MeetupAttendanceMap = Record<string, ConferenceMeetupAttendanceState>

type Props = {
  conferenceId: string
  conferenceSlug: string
  currentUserId: string
  currentMemberProfile: ConferenceAttendee
  initialIsGoing: boolean
  initialIsVisible: boolean
  initialAttendees: ConferenceAttendee[]
  totalCount: number
  connectionMap: Record<string, ConnectionEntry>
  meetups: ConferenceMeetup[]
  timezone: string
  initialMeetupAttendance: MeetupAttendanceMap
  preview?: boolean
  compact?: boolean
  /** Shown between the RSVP and the meetups (the member discounts). */
  children?: ReactNode
}

const STACK_LIMIT = 6

type ImagePreview = {
  src: string
  alt: string
}

function ImageLightbox({ image, onClose }: { image: ImagePreview; onClose: () => void }) {
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    closeButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
      if (event.key === "Tab") {
        event.preventDefault()
        closeButtonRef.current?.focus()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener("keydown", handleKeyDown)
      previouslyFocused?.focus()
    }
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Event image preview"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/85 p-4 sm:p-8"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="relative flex max-h-full max-w-6xl items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.src}
          alt={image.alt}
          className="max-h-[calc(100vh-4rem)] max-w-full rounded-lg object-contain shadow-2xl sm:max-h-[calc(100vh-6rem)]"
        />
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close image preview"
          className="absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center rounded-full bg-zinc-950/75 text-white transition hover:bg-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:-right-4 sm:-top-4"
        >
          <XMarkIcon className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

function attendeeName(attendee: ConferenceAttendee) {
  return `${attendee.first_name ?? ""} ${attendee.last_name ?? ""}`.trim() || "IPN member"
}

function withCurrentMember(
  attendees: ConferenceAttendee[],
  currentMember: ConferenceAttendee,
  shouldInclude: boolean,
) {
  const withoutCurrent = attendees.filter((attendee) => attendee.id !== currentMember.id)
  return shouldInclude ? [currentMember, ...withoutCurrent] : withoutCurrent
}

function AttendeeStack({ attendees, totalCount }: { attendees: ConferenceAttendee[]; totalCount: number }) {
  const stacked = attendees.slice(0, STACK_LIMIT)
  const overflow = Math.max(totalCount - stacked.length, 0)

  return (
    <span className="flex -space-x-2">
      {stacked.map((attendee) => (
        <AttendeeAvatar
          key={attendee.id}
          name={attendeeName(attendee)}
          avatarUrl={attendee.avatar_url}
          size="sm"
          ringed
        />
      ))}
      {overflow > 0 && (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ipn text-[11px] font-semibold text-white ring-2 ring-white">
          +{overflow}
        </span>
      )}
    </span>
  )
}

function AttendeeList({
  attendees,
  totalCount,
  currentUserId,
  onSelect,
}: {
  attendees: ConferenceAttendee[]
  totalCount: number
  currentUserId: string
  onSelect: (id: string) => void
}) {
  const hiddenCount = Math.max(totalCount - attendees.length, 0)

  return (
    <div className="mt-3">
      {attendees.length > 0 ? (
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {attendees.map((attendee) => (
            <li key={attendee.id}>
              <button
                type="button"
                onClick={() => onSelect(attendee.id)}
                className="group flex min-h-11 w-full items-center gap-3 rounded-lg py-1.5 text-left"
              >
                <AttendeeAvatar name={attendeeName(attendee)} avatarUrl={attendee.avatar_url} size="xs" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium text-zinc-900 group-hover:text-ipn">
                    {attendeeName(attendee)}
                    {attendee.id === currentUserId && (
                      <span className="ml-1.5 font-normal text-zinc-600">(You)</span>
                    )}
                  </span>
                  {(attendee.school ?? attendee.affiliation) && (
                    <span className="block truncate text-sm text-zinc-600">
                      {attendee.school ?? attendee.affiliation}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-500">No one on this list yet.</p>
      )}
      {hiddenCount > 0 && (
        <p className="mt-2 text-sm text-zinc-600">
          {hiddenCount} {hiddenCount === 1 ? "member is" : "members are"} going but not shown.
        </p>
      )}
    </div>
  )
}

/** Who is going and the RSVP for one conference or meetup. Both use the same row. */
function AttendancePanel({
  attendees,
  totalCount,
  currentUserId,
  isGoing,
  isVisible,
  disabled,
  preview,
  rsvpLabel,
  visibilityLabel,
  listOpen,
  onToggleList,
  onToggleRsvp,
  onToggleVisibility,
  onSelect,
}: {
  attendees: ConferenceAttendee[]
  totalCount: number
  currentUserId: string
  isGoing: boolean
  isVisible: boolean
  disabled: boolean
  preview: boolean
  rsvpLabel: string
  visibilityLabel: string
  listOpen: boolean
  onToggleList: () => void
  onToggleRsvp: () => void
  onToggleVisibility: (visible: boolean) => void
  onSelect: (id: string) => void
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          {totalCount > 0 && <AttendeeStack attendees={attendees} totalCount={totalCount} />}
          <p className="text-[15px] text-zinc-800">
            {totalCount === 0
              ? "No members going yet"
              : `${totalCount} ${totalCount === 1 ? "member" : "members"} going`}
          </p>
          {totalCount > 0 && (
            <button
              type="button"
              onClick={onToggleList}
              disabled={preview}
              aria-expanded={listOpen}
              className="min-h-11 text-sm font-semibold text-ipn hover:underline"
            >
              {listOpen ? "Hide list" : "See who’s going"}
            </button>
          )}
        </div>

        {isGoing ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#17633a]">
              <CheckIcon className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" /> You’re going
            </span>
            <button
              type="button"
              onClick={onToggleRsvp}
              disabled={preview || disabled}
              className="btn btn-quiet btn-sm text-zinc-600 hover:text-red-700"
            >
              Cancel RSVP
            </button>
          </div>
        ) : (
          <button type="button" onClick={onToggleRsvp} disabled={preview || disabled} className="btn btn-primary max-sm:w-full">
            {rsvpLabel}
          </button>
        )}
      </div>

      {/* Visibility only matters once you're going, so it appears after RSVP. */}
      {isGoing && (
        <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-zinc-800">
          <input
            type="checkbox"
            checked={isVisible}
            onChange={(event) => onToggleVisibility(event.target.checked)}
            disabled={preview || disabled}
            className="h-5 w-5 shrink-0 accent-ipn"
          />
          {visibilityLabel}
        </label>
      )}
      {listOpen && (
        <AttendeeList
          attendees={attendees}
          totalCount={totalCount}
          currentUserId={currentUserId}
          onSelect={onSelect}
        />
      )}
    </>
  )
}

export default function ConferenceInteractive({
  conferenceId,
  conferenceSlug,
  currentUserId,
  currentMemberProfile,
  initialIsGoing,
  initialIsVisible,
  initialAttendees,
  totalCount,
  connectionMap: initialConnectionMap,
  meetups,
  timezone,
  initialMeetupAttendance,
  preview = false,
  compact = false,
  children,
}: Props) {
  const router = useRouter()
  const [isGoing, setIsGoing] = useState(initialIsGoing)
  const [isVisible, setIsVisible] = useState(initialIsVisible)
  const [openListId, setOpenListId] = useState<string | null>(null)
  const [selectedAttendeeId, setSelectedAttendeeId] = useState<string | null>(null)
  const [selectedMeetupImage, setSelectedMeetupImage] = useState<ImagePreview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [meetupPendingId, setMeetupPendingId] = useState<string | null>(null)
  const [meetupError, setMeetupError] = useState<string | null>(null)
  const [, startMeetupTransition] = useTransition()
  const [connectionState, setConnectionState] = useState(() => ({
    source: initialConnectionMap,
    value: initialConnectionMap,
  }))
  const [meetupState, setMeetupState] = useState(() => ({
    source: initialMeetupAttendance,
    value: initialMeetupAttendance,
  }))

  const connMap = connectionState.source === initialConnectionMap
    ? connectionState.value
    : initialConnectionMap
  const meetupAttendance = meetupState.source === initialMeetupAttendance
    ? meetupState.value
    : initialMeetupAttendance

  const updateConnectionMap = useCallback((memberId: string, entry: ConnectionEntry) => {
    setConnectionState((current) => {
      const base = current.source === initialConnectionMap ? current.value : initialConnectionMap
      return { source: initialConnectionMap, value: { ...base, [memberId]: entry } }
    })
  }, [initialConnectionMap])

  const updateMeetupState = useCallback((
    meetupId: string,
    updater: (current: ConferenceMeetupAttendanceState) => ConferenceMeetupAttendanceState,
  ) => {
    setMeetupState((current) => {
      const base = current.source === initialMeetupAttendance ? current.value : initialMeetupAttendance
      const existing = base[meetupId] ?? {
        isGoing: false,
        isVisible: true,
        totalCount: 0,
        visibleAttendees: [],
      }
      return {
        source: initialMeetupAttendance,
        value: { ...base, [meetupId]: updater(existing) },
      }
    })
  }, [initialMeetupAttendance])

  const conferenceAttendees = useMemo(() => withCurrentMember(
    initialAttendees,
    currentMemberProfile,
    isGoing && isVisible,
  ), [initialAttendees, currentMemberProfile, isGoing, isVisible])
  const conferenceTotal = Math.max(totalCount + Number(isGoing) - Number(initialIsGoing), 0)

  const attendeePool = useMemo(() => {
    const all = [
      ...conferenceAttendees,
      ...Object.values(meetupAttendance).flatMap((state) => state.visibleAttendees),
    ]
    return new Map(all.map((attendee) => [attendee.id, attendee]))
  }, [conferenceAttendees, meetupAttendance])
  const selectedAttendee = selectedAttendeeId ? attendeePool.get(selectedAttendeeId) ?? null : null
  const closeMeetupImagePreview = useCallback(() => setSelectedMeetupImage(null), [])

  function toggleConferenceRsvp() {
    if (preview) return
    setError(null)
    const goingNext = !isGoing
    setIsGoing(goingNext)
    startTransition(async () => {
      const result = goingNext
        ? await rsvpToConference(conferenceId, conferenceSlug, isVisible)
        : await cancelConferenceRsvp(conferenceId, conferenceSlug)
      if (result.error) {
        setIsGoing(!goingNext)
        setError(result.error)
      } else {
        router.refresh()
      }
    })
  }

  function toggleConferenceVisibility(nextVisible: boolean) {
    if (preview) return
    setError(null)
    setIsVisible(nextVisible)
    if (!isGoing) return

    startTransition(async () => {
      const result = await updateConferenceRsvpVisibility(conferenceId, conferenceSlug, nextVisible)
      if (result.error) {
        setIsVisible(!nextVisible)
        setError(result.error)
      } else {
        router.refresh()
      }
    })
  }

  function toggleMeetupRsvp(meetupId: string) {
    if (preview) return
    setMeetupError(null)
    const previous = meetupAttendance[meetupId] ?? {
      isGoing: false,
      isVisible: true,
      totalCount: 0,
      visibleAttendees: [],
    }
    const goingNext = !previous.isGoing

    updateMeetupState(meetupId, (current) => ({
      ...current,
      isGoing: goingNext,
      totalCount: Math.max(current.totalCount + (goingNext ? 1 : -1), 0),
      visibleAttendees: withCurrentMember(
        current.visibleAttendees,
        currentMemberProfile,
        goingNext && current.isVisible,
      ),
    }))
    setMeetupPendingId(meetupId)
    startMeetupTransition(async () => {
      const result = goingNext
        ? await rsvpToMeetup(conferenceId, meetupId, conferenceSlug, previous.isVisible)
        : await cancelMeetupRsvp(conferenceId, meetupId, conferenceSlug)
      setMeetupPendingId(null)
      if (result.error) {
        updateMeetupState(meetupId, () => previous)
        setMeetupError(result.error)
      } else {
        router.refresh()
      }
    })
  }

  function toggleMeetupVisibility(meetupId: string, nextVisible: boolean) {
    if (preview) return
    setMeetupError(null)
    const previous = meetupAttendance[meetupId] ?? {
      isGoing: false,
      isVisible: true,
      totalCount: 0,
      visibleAttendees: [],
    }

    updateMeetupState(meetupId, (current) => ({
      ...current,
      isVisible: nextVisible,
      visibleAttendees: withCurrentMember(
        current.visibleAttendees,
        currentMemberProfile,
        current.isGoing && nextVisible,
      ),
    }))
    if (!previous.isGoing) return

    setMeetupPendingId(meetupId)
    startMeetupTransition(async () => {
      const result = await updateMeetupRsvpVisibility(
        conferenceId,
        meetupId,
        conferenceSlug,
        nextVisible,
      )
      setMeetupPendingId(null)
      if (result.error) {
        updateMeetupState(meetupId, () => previous)
        setMeetupError(result.error)
      } else {
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col gap-8">
      <section aria-label="IPN members attending this conference" className="rounded-2xl border border-zinc-200 bg-white p-4 sm:px-5">
        <AttendancePanel
          attendees={conferenceAttendees}
          totalCount={conferenceTotal}
          currentUserId={currentUserId}
          isGoing={isGoing}
          isVisible={isVisible}
          disabled={pending}
          preview={preview}
          rsvpLabel="RSVP to conference"
          visibilityLabel="Show me in the conference attendee list"
          listOpen={openListId === "conference"}
          onToggleList={() => setOpenListId((current) => current === "conference" ? null : "conference")}
          onToggleRsvp={toggleConferenceRsvp}
          onToggleVisibility={toggleConferenceVisibility}
          onSelect={setSelectedAttendeeId}
        />
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      </section>

      {children}

      {meetups.length > 0 && (
        <section id="ipn-meetups" className="scroll-mt-24">
          <h2 className="mb-3 text-lg font-semibold text-zinc-900 sm:text-xl">{meetups.length === 1 ? "IPN meetup" : "IPN meetups"}</h2>
          {meetupError && <p role="alert" className="mb-3 text-sm text-red-700">{meetupError}</p>}
          <div className="flex flex-col gap-6">
            {meetups.map((meetup, index) => {
              const attendance = meetupAttendance[meetup.id] ?? {
                isGoing: false,
                isVisible: true,
                totalCount: 0,
                visibleAttendees: [],
              }
              const listId = `meetup:${meetup.id}`
              const isPending = meetupPendingId === meetup.id

              return (
                <article key={meetup.id} className={index > 0 ? "border-t border-zinc-200 pt-6" : ""}>
                  <div className={`grid gap-5 ${compact ? "" : "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-start"}`}>
                    <button
                      type="button"
                      onClick={() => setSelectedMeetupImage({
                        src: meetup.imageUrl || "/events/horizons-community-meetup.png",
                        alt: `${meetup.title} cover`,
                      })}
                      aria-label={`Enlarge ${meetup.title} image`}
                      className="relative aspect-video overflow-hidden rounded-xl bg-ipn-light text-left"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={meetup.imageUrl || "/events/horizons-community-meetup.png"}
                        alt={`${meetup.title} cover`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold leading-snug text-zinc-900">{meetup.title}</h3>
                      <p className="mt-1 text-[15px] font-medium text-zinc-800">
                        {formatMeetupDateTime(meetup.startsAt, timezone, meetup.endsAt)}
                      </p>
                      {meetup.location && <p className="text-[15px] leading-6 text-zinc-600">{meetup.location}</p>}
                      {meetup.description && (
                        <p className="mt-2 text-[15px] leading-6 text-zinc-600">{meetup.description}</p>
                      )}
                      <div className="mt-4">
                        {meetup.registrationUrl ? (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-zinc-600">{externalRegistrationStatus(meetup.registrationProvider)}</p>
                            <ExternalRegistrationAction
                              url={meetup.registrationUrl}
                              provider={meetup.registrationProvider}
                              analyticsId={`conference-meetup-external-registration-${meetup.id}`}
                              preview={preview}
                              className="btn btn-secondary"
                            />
                          </div>
                        ) : (
                          <AttendancePanel
                            attendees={attendance.visibleAttendees}
                            totalCount={attendance.totalCount}
                            currentUserId={currentUserId}
                            isGoing={attendance.isGoing}
                            isVisible={attendance.isVisible}
                            disabled={isPending}
                            preview={preview}
                            rsvpLabel="RSVP to meetup"
                            visibilityLabel="Show me in the meetup attendee list"
                            listOpen={openListId === listId}
                            onToggleList={() => setOpenListId((current) => current === listId ? null : listId)}
                            onToggleRsvp={() => toggleMeetupRsvp(meetup.id)}
                            onToggleVisibility={(visible) => toggleMeetupVisibility(meetup.id, visible)}
                            onSelect={setSelectedAttendeeId}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {selectedAttendee && (
        <MemberProfileModal
          member={selectedAttendee}
          connectionEntry={connMap[selectedAttendee.id]}
          isSelf={selectedAttendee.id === currentUserId}
          onConnectionChange={(entry) => updateConnectionMap(selectedAttendee.id, entry)}
          onClose={() => setSelectedAttendeeId(null)}
        />
      )}

      {selectedMeetupImage && (
        <ImageLightbox
          image={selectedMeetupImage}
          onClose={closeMeetupImagePreview}
        />
      )}
    </div>
  )
}

const PREVIEW_MEMBER: ConferenceAttendee = {
  id: "preview-member",
  first_name: "IPN",
  last_name: "Member",
  avatar_url: null,
  school: null,
  affiliation: null,
  field: null,
  city: null,
  state: null,
  country: null,
  bio: null,
  interest_tags: null,
  linkedin_url: null,
  persona: null,
  admin_role: null,
  team: null,
}

export function ConferenceInteractivePreview({
  meetups,
  timezone,
  compact = false,
}: {
  meetups: ConferenceMeetup[]
  timezone: string
  compact?: boolean
}) {
  return (
    <ConferenceInteractive
      conferenceId="preview"
      conferenceSlug="conference-preview"
      currentUserId={PREVIEW_MEMBER.id}
      currentMemberProfile={PREVIEW_MEMBER}
      initialIsGoing={false}
      initialIsVisible={true}
      initialAttendees={[]}
      totalCount={0}
      connectionMap={{}}
      meetups={meetups}
      timezone={timezone}
      initialMeetupAttendance={{}}
      preview
      compact={compact}
    />
  )
}
