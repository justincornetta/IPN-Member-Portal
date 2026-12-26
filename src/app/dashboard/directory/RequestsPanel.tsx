"use client"

import { useState, useTransition, type ReactNode } from "react"
import Link from "next/link"
import EmptyState from "@/components/ui/EmptyState"
import { acceptConnection, declineConnection, removeConnection } from "@/lib/connections/actions"
import MemberProfileModal, { getInitials, AvatarCircle } from "@/components/directory/MemberProfileModal"
import type { ConnectionEntry, DirectoryMember, DirectoryContact } from "@/lib/directory/types"

export type ConnectionRow = {
  id: string
  requester_id: string
  addressee_id: string
  status: string
  created_at: string
  requester: DirectoryMember
  addressee: DirectoryMember
}

function memberName(member: DirectoryMember) {
  return `${member.first_name ?? ""} ${member.last_name ?? ""}`.trim()
}

/** One person in a list: the photo and name open their profile, the actions sit at the end of the row. */
function PersonRow({
  member,
  onView,
  children,
  error,
}: {
  member: DirectoryMember
  onView: () => void
  children?: ReactNode
  error?: string | null
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <button type="button" onClick={onView} className="group flex min-w-0 flex-1 basis-56 items-center gap-3 rounded-xl text-left">
        <AvatarCircle avatarUrl={member.avatar_url} initials={getInitials(member.first_name, member.last_name)} />
        <span className="min-w-0">
          <span className="block text-base font-semibold text-zinc-900 group-hover:text-ipn">{memberName(member)}</span>
          {member.persona && <span className="block text-sm leading-5 text-zinc-600">{member.persona}</span>}
        </span>
      </button>
      {children && <div className="flex flex-none items-center gap-2">{children}</div>}
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
    </li>
  )
}

function OutgoingRow({
  row,
  onCancelled,
  onView,
}: {
  row: ConnectionRow
  onCancelled: (addresseeId: string) => void
  onView: (member: DirectoryMember, entry: ConnectionEntry) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  return (
    <PersonRow member={row.addressee} error={error} onView={() => onView(row.addressee, { status: "pending", amRequester: true })}>
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setError(null)
          startTransition(async () => {
            try {
              const result = await removeConnection(row.addressee_id)
              if (result.error) setError(result.error)
              else onCancelled(row.addressee_id)
            } catch { setError("Could not cancel the request. Please try again.") }
          })
        }}
        className="btn btn-secondary btn-sm min-h-11 sm:min-h-9"
      >
        {isPending ? "Cancelling…" : "Cancel request"}
      </button>
    </PersonRow>
  )
}

function ConnectionPersonRow({
  row,
  userId,
  onView,
}: {
  row: ConnectionRow
  userId: string
  onView: (member: DirectoryMember, entry: ConnectionEntry) => void
}) {
  const other = row.requester_id === userId ? row.addressee : row.requester

  return (
    <PersonRow member={other} onView={() => onView(other, { status: "accepted", amRequester: row.requester_id === userId })}>
      {other.contact?.email && (
        <a href={`mailto:${other.contact.email}`} className="btn btn-secondary btn-sm min-h-11 sm:min-h-9">
          Email
        </a>
      )}
    </PersonRow>
  )
}

function IncomingRow({
  row,
  onAccepted,
  onDeclined,
  onView,
}: {
  row: ConnectionRow
  onAccepted: (id: string, contact?: DirectoryContact | null) => void
  onDeclined: (id: string) => void
  onView: (member: DirectoryMember, entry: ConnectionEntry) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const requester = row.requester
  if (!requester) return null

  return (
    <PersonRow member={requester} error={error} onView={() => onView(requester, { status: "pending", amRequester: false })}>
      <button
        type="button"
        onClick={() => {
          setError(null)
          startTransition(async () => {
            try {
              const result = await declineConnection(row.requester_id)
              if (result.error) setError(result.error)
              else onDeclined(row.id)
            } catch { setError("Could not decline the request. Please try again.") }
          })
        }}
        disabled={isPending}
        className="btn btn-secondary btn-sm min-h-11 sm:min-h-9"
      >
        Decline
      </button>
      <button
        type="button"
        onClick={() => {
          setError(null)
          startTransition(async () => {
            try {
              const result = await acceptConnection(row.requester_id)
              if (result.error) setError(result.error)
              else onAccepted(row.requester_id, result.contact)
            } catch { setError("Could not accept the request. Please try again.") }
          })
        }}
        disabled={isPending}
        className="btn btn-primary btn-sm min-h-11 sm:min-h-9"
      >
        {isPending ? "Saving…" : "Accept"}
      </button>
    </PersonRow>
  )
}

function PeopleSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <ul className="mt-1 divide-y divide-zinc-200 border-y border-zinc-200">{children}</ul>
    </section>
  )
}

type Props = {
  userId: string
  accepted: ConnectionRow[]
  incoming: ConnectionRow[]
  outgoing: ConnectionRow[]
}

export default function RequestsPanel({ userId, accepted: initialAccepted, incoming: initialIncoming, outgoing: initialOutgoing }: Props) {
  const [accepted, setAccepted] = useState(initialAccepted)
  const [incoming, setIncoming] = useState(initialIncoming)
  const [outgoing, setOutgoing] = useState(initialOutgoing)
  const [selectedMember, setSelectedMember] = useState<DirectoryMember | null>(null)
  const [selectedEntry, setSelectedEntry] = useState<ConnectionEntry | undefined>(undefined)

  function openMember(member: DirectoryMember, entry: ConnectionEntry) {
    setSelectedMember(member)
    setSelectedEntry(entry)
  }

  function handleRemoved(otherUserId: string) {
    setAccepted((prev) => prev.filter((c) =>
      c.requester_id !== otherUserId && c.addressee_id !== otherUserId,
    ))
  }

  function handleAccepted(requesterId: string, contact?: DirectoryContact | null) {
    const row = incoming.find((c) => c.requester_id === requesterId)
    if (row) {
      setIncoming((prev) => prev.filter((c) => c.requester_id !== requesterId))
      setAccepted((prev) => [{ ...row, status: "accepted", requester: { ...row.requester, contact: contact ?? null } }, ...prev.filter(c => c.id !== row.id)])
    }
  }

  function handleDeclined(rowId: string) {
    setIncoming((prev) => prev.filter((c) => c.id !== rowId))
  }

  function handleCancelledOutgoing(addresseeId: string) {
    setOutgoing((prev) => prev.filter((c) => c.addressee_id !== addresseeId))
  }

  function handleModalConnectionChange(member: DirectoryMember, prevEntry: ConnectionEntry | undefined, nextEntry: ConnectionEntry, contact?: DirectoryContact | null) {
    if (prevEntry?.status === "accepted" && nextEntry.status === "declined") {
      handleRemoved(member.id)
    } else if (prevEntry?.status === "pending" && !prevEntry.amRequester && nextEntry.status === "accepted") {
      handleAccepted(member.id, contact)
    } else if (prevEntry?.status === "pending" && prevEntry.amRequester && nextEntry.status === "declined") {
      handleCancelledOutgoing(member.id)
    }
    setSelectedMember({ ...member, contact: nextEntry.status === "accepted" ? contact ?? null : null })
    setSelectedEntry(nextEntry)
  }

  if (!accepted.length && !incoming.length && !outgoing.length && !selectedMember) {
    return (
      <EmptyState title="No connections yet.">
        <Link href="/dashboard/directory" className="btn btn-secondary btn-sm">
          Find members
        </Link>
      </EmptyState>
    )
  }

  // Requests waiting on this member come first; they are the only rows that need a decision.
  return (
    <div className="flex max-w-4xl flex-col gap-7">
      {incoming.length > 0 && (
        <PeopleSection title="Requests for you">
          {incoming.map((row) => (
            <IncomingRow key={row.id} row={row} onAccepted={handleAccepted} onDeclined={handleDeclined} onView={openMember} />
          ))}
        </PeopleSection>
      )}
      {accepted.length > 0 && (
        <PeopleSection title="Connected">
          {accepted.map((row) => (
            <ConnectionPersonRow key={row.id} row={row} userId={userId} onView={openMember} />
          ))}
        </PeopleSection>
      )}
      {outgoing.length > 0 && (
        <PeopleSection title="Requests you sent">
          {outgoing.map((row) => (
            <OutgoingRow key={row.id} row={row} onCancelled={handleCancelledOutgoing} onView={openMember} />
          ))}
        </PeopleSection>
      )}

      {selectedMember && (
        <MemberProfileModal
          member={selectedMember}
          connectionEntry={selectedEntry}
          isSelf={selectedMember.id === userId}
          onConnectionChange={(entry, contact) => handleModalConnectionChange(selectedMember, selectedEntry, entry, contact)}
          onClose={() => {
            setSelectedMember(null)
            setSelectedEntry(undefined)
          }}
        />
      )}
    </div>
  )
}
