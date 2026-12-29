"use client"
import {
  STATUS_LABELS,
  type Person,
  type WorkflowRequest
} from "@/lib/leadership-workflows/domain"

export const MEDIA_COLUMNS = [
  { key: "title", label: "Idea" },
  { key: "type", label: "Type" },
  { key: "submitter", label: "Submitter" },
  { key: "submitted", label: "Submitted" },
  { key: "status", label: "Status" },
  { key: "owner", label: "Media owner" },
  { key: "deadline", label: "Post by" }
] as const
export type MediaSortKey = (typeof MEDIA_COLUMNS)[number]["key"]
// Narrow screens keep the idea, status and date; the rest is in the request.
const DETAIL_COLUMNS = new Set<MediaSortKey>(["type", "submitter", "submitted", "owner"])
export type SortDirection = "asc" | "desc"
const TYPES = {
  event: "Event",
  announcement: "Announcement",
  campaign: "Campaign",
  educational: "Educational content"
}
export function mediaListValue(
  record: WorkflowRequest,
  key: MediaSortKey,
  people: Person[]
): string {
  const media = record.media!
  switch (key) {
    case "title":
      return record.title
    case "type":
      return TYPES[media.type]
    case "submitter":
      return record.requesterName
    case "submitted":
      return record.submittedAt
    case "status":
      return STATUS_LABELS[record.status]
    case "owner":
      return (
        people.find((person) => person.id === media.productionOwnerId)?.name ||
        "Unassigned"
      )
    case "deadline":
      return media.postedBy
  }
}
export function sortMediaRequests(
  records: WorkflowRequest[],
  people: Person[],
  key: MediaSortKey,
  direction: SortDirection
): WorkflowRequest[] {
  return [...records].sort((a, b) => {
    const left = mediaListValue(a, key, people),
      right = mediaListValue(b, key, people)
    // Missing dates stay last in either direction.
    if (!left && right) return 1
    if (left && !right) return -1
    const result = left.localeCompare(right, "en", {
      sensitivity: "base",
      numeric: true
    })
    return (
      (direction === "asc" ? result : -result) ||
      b.submittedAt.localeCompare(a.submittedAt) ||
      a.id.localeCompare(b.id)
    )
  })
}
export default function MediaList({
  records,
  people,
  sortKey,
  direction,
  sort,
  open
}: {
  records: WorkflowRequest[]
  people: Person[]
  sortKey: MediaSortKey
  direction: SortDirection
  sort: (key: MediaSortKey) => void
  open: (id: string) => void
}) {
  function deadline(date: string) {
    return date
      ? new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC"
        })
      : "Not set"
  }
  return (
    <div>
      <div
        role="region"
        aria-label="Media request list"
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-zinc-200 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ipn"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Media requests. Select an idea to open its details. Column headers
            change the sort order.
          </caption>
          <thead className="border-b border-zinc-200 text-xs font-semibold text-zinc-500">
            <tr>
              {MEDIA_COLUMNS.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    sortKey === column.key
                      ? direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  className={`px-4 py-3 ${DETAIL_COLUMNS.has(column.key) ? "hidden lg:table-cell" : ""}`}
                >
                  <button
                    onClick={() => sort(column.key)}
                    className="flex items-center gap-1 text-left hover:text-ipn focus:outline-none focus-visible:underline"
                    aria-label={`Sort by ${column.label}`}
                  >
                    {column.label}
                    <span aria-hidden="true">
                      {sortKey === column.key
                        ? direction === "asc"
                          ? "↑"
                          : "↓"
                        : "↕"}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {records.map((r) => (
              <tr
                key={r.id}
                onClick={() => open(r.id)}
                className="cursor-pointer hover:bg-ipn-light/40 focus-within:bg-ipn-light/40"
              >
                <th
                  scope="row"
                  className="max-w-72 px-4 py-4 font-medium"
                >
                  <button
                    aria-label={`Open media request: ${r.title}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      open(r.id)
                    }}
                    className="w-full break-words text-left text-ipn hover:underline focus:outline-none focus-visible:underline"
                  >
                    {r.title}
                  </button>
                  {r.media!.urgent && (
                    <span className="mt-1 block text-xs font-semibold text-amber-700">
                      Urgent
                    </span>
                  )}
                  {r.media!.assetOnly && (
                    <span className="mt-1 block text-xs font-medium text-zinc-500">
                      Asset only
                    </span>
                  )}
                  {r.media!.placeholder && (
                    <span className="mt-1 block text-xs font-semibold text-amber-700">
                      Placeholder
                    </span>
                  )}
                </th>
                <td className="hidden px-4 py-4 text-zinc-600 lg:table-cell">
                  {mediaListValue(r, "type", people)}
                </td>
                <td className="hidden px-4 py-4 text-zinc-600 lg:table-cell">{r.requesterName}</td>
                <td className="hidden whitespace-nowrap px-4 py-4 text-zinc-600 lg:table-cell">
                  <time dateTime={r.submittedAt}>
                    {new Date(r.submittedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric"
                    })}
                  </time>
                </td>
                <td className="px-4 py-4 text-zinc-900">
                  {STATUS_LABELS[r.status]}
                </td>
                <td className="hidden px-4 py-4 text-zinc-600 lg:table-cell">
                  {mediaListValue(r, "owner", people)}
                </td>
                <td className="whitespace-nowrap px-4 py-4 font-medium">
                  {r.media!.assetOnly && (
                    <span className="block text-xs font-normal text-zinc-500">
                      Needed by
                    </span>
                  )}
                  {r.media!.postedByTbd ? (
                    "TBD"
                  ) : r.media!.postedBy ? (
                    <time dateTime={r.media!.postedBy}>
                      {deadline(r.media!.postedBy)}
                    </time>
                  ) : (
                    "Not set"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
