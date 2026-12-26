"use client"

import { useEffect, useRef, useState, useTransition, type ReactNode, type RefObject } from "react"
import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline"
import type { ConnectionEntry, DirectoryMember, DirectoryContact } from "@/lib/directory/types"
import { sendConnectionRequest, acceptConnection, removeConnection, getConnectionDetails } from "@/lib/connections/actions"
import { memberAffiliation, memberLocation } from "@/lib/directory/presentation"
import type { ConnectionActionResult } from "@/lib/connections/types"
import { educationLevelLabel } from "@/lib/members/education"

export function getInitials(first: string | null, last: string | null) {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "?"
}

export function AvatarCircle({
  avatarUrl,
  initials,
}: {
  avatarUrl: string | null
  initials: string
}) {
  return (
    <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-full">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-ipn text-base font-semibold text-white">
          {initials}
        </div>
      )}
    </div>
  )
}

function useDialogFocus(ref: RefObject<HTMLDivElement | null>, onClose: () => void) {
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = ref.current
    dialog?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true })
    function onKey(event: KeyboardEvent) {
      const dialogs = document.querySelectorAll('[role="dialog"]')
      if (dialogs[dialogs.length - 1] !== dialog) return
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(); return }
      if (event.key !== "Tab" || !dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]',
      )).filter((element) => element.getClientRects().length > 0)
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [ref])
}

function ProfileDetail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-zinc-900">{label}</h3>
      <div className="mt-0.5 text-[15px] leading-6 text-zinc-700">{children}</div>
    </div>
  )
}

export default function MemberProfileModal({
  member,
  connectionEntry,
  isSelf,
  onConnectionChange,
  onClose,
}: {
  member: DirectoryMember
  connectionEntry: ConnectionEntry | undefined
  isSelf: boolean
  onConnectionChange: (entry: ConnectionEntry, contact?: DirectoryContact | null) => void
  onClose: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const busyRef = useRef(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionContact, setActionContact] = useState<DirectoryContact | null | undefined>(undefined)
  const connectionChangeRef = useRef(onConnectionChange)
  useEffect(() => { connectionChangeRef.current = onConnectionChange }, [onConnectionChange])
  const [contactWarning, setContactWarning] = useState<string | null>(null)
  useDialogFocus(dialogRef, onClose)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const initials = getInitials(member.first_name, member.last_name)
  const location = memberLocation(member)
  const institution = memberAffiliation(member)
  const contact = actionContact
  const isConnected = connectionEntry?.status === "accepted"
  const isPendingOutgoing = connectionEntry?.status === "pending" && connectionEntry.amRequester
  const isIncoming = connectionEntry?.status === "pending" && !connectionEntry.amRequester
  const confirmRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (confirmRemove) confirmRef.current?.focus()
  }, [confirmRemove])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = previous }
  }, [])

  useEffect(() => {
    if (!isConnected) return
    let cancelled = false
    // Reopening a later-page profile must not rely on a retained contact snapshot.
    getConnectionDetails(member.id).then((result) => {
      if (cancelled) return
      if (result.error || !result.entry) {
        setActionContact(null)
        setContactWarning(result.error ?? "Contact details could not load.")
        return
      }
      setActionContact(result.contact)
      setContactWarning(result.contactWarning ?? null)
      connectionChangeRef.current(result.entry, result.contact)
    }).catch(() => {
      if (!cancelled) {
        setActionContact(null)
        setContactWarning("Contact details could not load. Reopen this profile to try again.")
      }
    })
    return () => { cancelled = true }
  }, [isConnected, member.id])

  function runConnectionAction(action: () => Promise<ConnectionActionResult>) {
    if (busyRef.current) return
    busyRef.current = true
    setActionError(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (result.error) { setActionError(result.error); return }
        if (!result.entry) { setActionError("Could not confirm the connection. Please try again."); return }
        setActionContact(result.contact)
        setContactWarning(result.contactWarning ?? null)
        onConnectionChange(result.entry, result.contact)
        setConfirmRemove(false)
      } catch {
        setActionError("The connection could not be updated. Please try again.")
      } finally {
        busyRef.current = false
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/40 px-0 sm:items-center sm:px-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-profile-title"
        aria-busy={isPending}
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-ipn"
          aria-label="Close"
        >
          <XMarkIcon className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-4 px-5 pb-4 pt-6 pr-14 sm:px-6 sm:pr-14">
          <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-full">
            {member.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={member.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-ipn text-2xl font-semibold text-white">
                {initials}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h2 id="member-profile-title" className="text-xl font-semibold leading-tight text-zinc-900">
              {member.first_name} {member.last_name}
              {isSelf && <span className="font-normal text-zinc-600"> (you)</span>}
            </h2>
            {institution && <p className="mt-1 text-[15px] leading-5 text-zinc-800">{institution}</p>}
            {(member.persona || location) && (
              <p className="mt-0.5 text-sm leading-5 text-zinc-600">
                {[member.persona, location].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 px-5 pb-5 sm:px-6">
          {member.bio && <ProfileDetail label="About">{member.bio}</ProfileDetail>}
          {member.interest_tags && member.interest_tags.length > 0 && (
            <ProfileDetail label="Interests">{member.interest_tags.join(", ")}</ProfileDetail>
          )}
          {member.field && <ProfileDetail label="Field">{member.field}</ProfileDetail>}
          {member.education && member.education.length > 0 && (
            <ProfileDetail label="Education">
              <ul className="flex flex-col gap-2">
                {member.education.map((entry) => (
                  <li key={entry.id}>
                    <span className="block text-zinc-800">{entry.institution}</span>
                    <span className="block text-sm leading-5 text-zinc-600">
                      {[
                        educationLevelLabel(entry.education_level),
                        entry.degree_credential,
                        entry.area_of_study,
                        entry.status === "currently_enrolled"
                          ? "Currently enrolled"
                          : entry.status === "completed"
                            ? "Completed / alumni"
                            : null,
                        entry.graduation_year ? `Class of ${entry.graduation_year}` : null,
                      ].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            </ProfileDetail>
          )}
          {(isConnected || member.linkedin_url) && (
            <ProfileDetail label="Contact">
              <div className="mt-1.5 flex flex-wrap gap-2">
                {contact?.email && (
                  <a href={`mailto:${contact.email}`} className="btn btn-secondary btn-sm min-h-11 sm:min-h-9">
                    Email
                  </a>
                )}
                {contact?.whatsapp_url && (
                  <a href={contact.whatsapp_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm min-h-11 sm:min-h-9">
                    WhatsApp
                  </a>
                )}
                {member.linkedin_url && (
                  <a href={member.linkedin_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm min-h-11 sm:min-h-9">
                    LinkedIn
                  </a>
                )}
              </div>
              {isConnected && !contact?.email && !contact?.whatsapp_url && (
                <p className="mt-1.5 text-sm text-zinc-600">
                  {actionContact === undefined ? "Loading contact details…" : contactWarning ?? "No email or WhatsApp added yet."}
                </p>
              )}
            </ProfileDetail>
          )}
        </div>

        <div role="status" aria-live="polite" className="px-5 sm:px-6">
          {isPending && <p className="pb-3 text-sm text-zinc-600">Updating connection…</p>}
          {actionError && <p role="alert" className="pb-3 text-sm text-red-700">{actionError}</p>}
        </div>

        {!isSelf && (
          <div className="sticky bottom-0 border-t border-zinc-200 bg-white px-5 py-3 sm:px-6">
            {confirmRemove ? (
              // Confirmed in place, so one dialog never opens on top of another.
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p ref={confirmRef} tabIndex={-1} className="text-[15px] font-medium text-zinc-900 outline-none">
                  {isPendingOutgoing ? "Cancel this request?" : "Remove this connection?"}
                </p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setConfirmRemove(false)} className="btn btn-secondary btn-sm min-h-11">
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRemove(false)
                      runConnectionAction(() => removeConnection(member.id))
                    }}
                    data-analytics-event="curated_click"
                    data-analytics-id="connection-remove-confirm"
                    data-analytics-label="Confirm remove connection"
                    className="btn btn-sm min-h-11 border-red-200 bg-white text-red-700 hover:bg-red-50"
                  >
                    {isPendingOutgoing ? "Cancel request" : "Remove"}
                  </button>
                </div>
              </div>
            ) : isConnected || isPendingOutgoing ? (
              <div className="flex items-center justify-between gap-3">
                <span className={`inline-flex items-center gap-1.5 text-[15px] font-medium ${isConnected ? "text-[#17633a]" : "text-zinc-700"}`}>
                  {isConnected && <CheckIcon className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />}
                  {isConnected ? "Connected" : "Request sent"}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  disabled={isPending}
                  data-analytics-event="curated_click"
                  data-analytics-id={`connection-${isConnected ? "remove" : "cancel"}-start-${member.id}`}
                  data-analytics-label={isConnected ? "Remove connection" : "Cancel connection request"}
                  className="btn btn-quiet btn-sm min-h-11 text-zinc-600 hover:text-red-700"
                >
                  {isConnected ? "Remove connection" : "Cancel request"}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 basis-48 text-sm leading-5 text-zinc-600">
                  Connecting shares your email and WhatsApp with each other.
                </p>
                {isIncoming ? (
                  <button
                    type="button"
                    onClick={() => runConnectionAction(() => acceptConnection(member.id))}
                    disabled={isPending}
                    data-analytics-event="curated_click"
                    data-analytics-id={`connection-accept-${member.id}`}
                    data-analytics-label="Accept connection request"
                    className="btn btn-primary max-sm:w-full"
                  >
                    Accept request
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => runConnectionAction(() => sendConnectionRequest(member.id))}
                    disabled={isPending}
                    data-analytics-event="curated_click"
                    data-analytics-id={`connection-request-${member.id}`}
                    data-analytics-label="Send connection request"
                    className="btn btn-primary max-sm:w-full"
                  >
                    Connect
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
