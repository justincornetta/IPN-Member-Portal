"use client"

import Image from "next/image"
import Link from "next/link"
import { previewBatch } from "@/lib/project-tracker-preview/edits"
import { formatDate, formatDateTime } from "@/lib/project-tracker-preview/format"
import { BATCHES, batchById } from "@/lib/project-tracker-preview/granola"
import { nameWithTaskForce } from "@/lib/project-tracker-preview/model"
import { personById, personName } from "@/lib/project-tracker-preview/seed"
import { conflictsIfMoved } from "@/lib/project-tracker-preview/signals"
import { resetDemo, saveBatch, setUi, undoSavedBatch, useTracker } from "@/lib/project-tracker-preview/store"
import type { Batch, BatchLine } from "@/lib/project-tracker-preview/types"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import { MoveWarning } from "./Dependencies"
import { notify, notifySaved } from "./toast"
import { FieldDiff, RowCue, StatusLabel } from "./ui"

/** What the item changes in the tracker. Values that stay the same are left out. */
function CardChanges({ fields }: { fields: BatchLine["fields"] }) {
  const { projects } = useTracker()
  const labels: Record<string, string> = { status: "Status", ownerId: "Owner", targetDate: "Due", dueDate: "Due" }
  const shown = fields.filter((field) => labels[field.key])
  if (!shown.length) return null
  return (
    <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
      {shown.map((field) => (
        <li key={field.key}>
          <FieldDiff field={field} projects={projects} label={labels[field.key]} withYear={false} />
        </li>
      ))}
    </ul>
  )
}

/** One bullet. It names every record the item writes to, so Confirm All holds no surprises. */
function CardItem({ line, batch, name, saved }: { line: BatchLine; batch: Batch; name: string; saved: boolean }) {
  const state = useTracker()
  const { item, edited, alsoUpdates } = line
  const also = alsoUpdates.flatMap((id) => state.projects.find((p) => p.id === id) ?? [])
  const moves = item.kind === "project" && line.fields.some((field) => field.key === "targetDate")
  return (
    <li data-item={item.id}>
      <span className="font-bold">{name}</span>
      {edited && <span className="ml-2 text-xs text-zinc-600">Edited</span>}
      {item.summary && <span className="block [overflow-wrap:anywhere]">{item.summary}</span>}
      <CardChanges fields={line.fields} />
      {also.length > 0 && (
        <p className="mt-0.5 text-[13px] text-zinc-600">
          {saved ? "Also logged on" : "Also logs this on"} {also.map((p) => (p.taskForce === batch.taskForce ? p.name : nameWithTaskForce(p))).join(", ")}
        </p>
      )}
      {moves && <MoveWarning conflicts={conflictsIfMoved(state, item.recordId, item.dueDate)} />}
    </li>
  )
}

export default function GranolaDemo({ ui }: { ui: UiState }) {
  const state = useTracker()
  const { projects, tasks, batches } = state
  const batch = batchById(ui.batch) ?? BATCHES[0]
  const director = personById(batch.directorId)!
  const result = batches[batch.id]
  const saved = Boolean(result && !result.undoneAt)
  const lines = saved ? result.lines : previewBatch(state, batch)
  const recordFor = (item: (typeof batch.items)[number]) => {
    const record = item.kind === "project" ? projects.find((p) => p.id === item.recordId)! : tasks.find((t) => t.id === item.recordId)!
    return { record, date: "projectIds" in record ? record.dueDate : record.targetDate }
  }
  /* Compare with what was saved, never with the draft, so the page cannot claim a match that is not there. */
  const hasDrifted = (item: (typeof batch.items)[number]) => {
    const { record, date } = recordFor(item)
    return saved && (record.status !== item.status || record.ownerId !== item.ownerId || date !== item.dueDate)
  }

  return (
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
      <div className="lg:col-span-2">
        <h1 className="text-2xl font-semibold leading-tight text-plum">Granola to Slack</h1>
        <p className="mt-1 text-sm text-zinc-600">A simulation with sample updates. No Slack message is sent.</p>
      </div>
      <div>
        <div role="group" aria-label="Meeting" className="mb-4 flex flex-wrap gap-2">
          {BATCHES.map((b) => (
            <button key={b.id} type="button" aria-pressed={b.id === batch.id} onClick={() => setUi({ batch: b.id })} className={`min-h-9 rounded-full px-3.5 text-sm font-medium transition ${b.id === batch.id ? "bg-ipn-soft text-ipn-dark" : "bg-white text-zinc-700 hover:text-ipn"}`}>
              {b.meeting}
            </button>
          ))}
        </div>

        <article aria-label={`Slack message to ${director.name}`} className="rounded-xl bg-white p-5">
          <p className="mb-4 text-sm text-zinc-600">
            Slack direct message to <span className="font-semibold text-zinc-900">{director.name}</span>
          </p>
          <div className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ipn">
              <Image src="/brand/ipn-mark-white.png" alt="" width={24} height={24} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 text-[15px]">
                <span className="font-bold text-zinc-900">IPN Project Tracker</span>
                <span className="text-xs text-zinc-500">{batch.time}</span>
              </p>
              <div className="mt-2">
                <h2 className="text-base font-bold text-zinc-900">{batch.meeting}</h2>
                <p className="text-sm text-zinc-600">{formatDate(batch.date)}</p>
                <ul className="mt-3 list-disc space-y-2.5 pl-4 text-[15px] leading-snug text-zinc-900 marker:text-zinc-400">
                  {lines.map((line) => (
                    <CardItem key={line.item.id} line={line} batch={batch} name={recordFor(line.item).record.name} saved={saved} />
                  ))}
                </ul>

                {saved ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="font-bold">{lines.some((line) => line.edited) ? "Saved with edits" : "Confirmed"}</p>
                      <p className="mt-0.5">{formatDateTime(result.at)}</p>
                    </div>
                    <button type="button" onClick={() => notifySaved(undoSavedBatch(batch), "Undone")} className="btn btn-sm btn-secondary">
                      Undo
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    {result?.undoneAt && (
                      <p className="basis-full rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-800">
                        Undone on {formatDateTime(result.undoneAt)}. Values edited since then were kept.
                      </p>
                    )}
                    <button type="button" onClick={() => notifySaved(saveBatch(batch, batch.items, "slack"), "All updates confirmed")} className="btn btn-sm btn-primary">
                      Confirm All
                    </button>
                    <Link href={`/project-tracker-preview/mobile-edit?batch=${batch.id}`} className="btn btn-sm btn-quiet">
                      Edit updates
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </article>
        {result && (
          <button
            type="button"
            onClick={() => {
              resetDemo(batch.id)
              notify("Demo reset.")
            }}
            className="mt-3 rounded text-[13px] font-medium text-zinc-600 underline underline-offset-4 hover:text-ipn"
          >
            Reset demo
          </button>
        )}
      </div>

      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-plum">In the tracker now</h2>
        <ul className="mt-2 divide-y divide-zinc-200 rounded-xl bg-white">
          {lines.map(({ item }) => {
            const { record, date } = recordFor(item)
            return (
              <li key={item.id}>
                <button type="button" onClick={() => setUi({ open: { kind: item.kind, id: item.recordId } })} className="group flex w-full items-center gap-x-4 px-4 py-2.5 text-left text-sm hover:bg-ipn-light/60">
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                    <span title={record.name} className="min-w-0 flex-1 basis-56 truncate font-medium text-plum group-hover:text-ipn">
                      {record.name}
                    </span>
                    {hasDrifted(item) && <span className="text-xs font-medium text-ipn">Changed since</span>}
                    <span className="w-20">
                      <StatusLabel status={record.status} />
                    </span>
                    <span className="w-28 truncate text-[13px] text-zinc-700">{personName(record.ownerId)}</span>
                    <span className="w-14 text-[13px] tabular-nums text-zinc-700">{date ? formatDate(date, false) : "No date"}</span>
                  </span>
                  <RowCue />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
