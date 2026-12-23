"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowRightIcon, ArrowUturnLeftIcon, CheckCircleIcon } from "@heroicons/react/16/solid"
import { previewBatch } from "@/lib/project-tracker-preview/edits"
import { formatDate, formatDateTime, plural } from "@/lib/project-tracker-preview/format"
import { BATCHES, batchById } from "@/lib/project-tracker-preview/granola"
import { nameWithTaskForce } from "@/lib/project-tracker-preview/model"
import { personById, personName } from "@/lib/project-tracker-preview/seed"
import { conflictsIfMoved } from "@/lib/project-tracker-preview/signals"
import { resetDemo, saveBatch, setUi, undoSavedBatch, useTracker } from "@/lib/project-tracker-preview/store"
import type { Batch, BatchLine } from "@/lib/project-tracker-preview/types"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import { MoveWarning } from "./Dependencies"
import { notify, notifySaved } from "./toast"
import { DirectorNote, FieldDiff, StatusPill } from "./ui"

const STEPS = [
  "A new note lands in Granola, the meeting note-taker IPN uses.",
  "Project and task updates are pulled out of the note.",
  "The meeting's director gets this card in Slack.",
  "The card shows each change before it happens, and names every project it touches.",
  "Confirm All saves every update as drafted. The link opens a page to change them first. Undo puts everything back.",
  "Notion gets only the changed fields, and each update joins the Updates Log.",
]

/** Status, owner, and date for one item. A changed value shows what it was before. */
function CardValues({ line }: { line: BatchLine }) {
  const { projects } = useTracker()
  const { item, fields } = line
  const values = [
    { label: "Status", keys: ["status"], now: item.status },
    { label: "Owner", keys: ["ownerId"], now: personName(item.ownerId) },
    { label: "Due", keys: ["targetDate", "dueDate"], now: item.dueDate ? formatDate(item.dueDate, false) : "blank" },
  ]
  return (
    <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-zinc-600">
      {values.map((v) => {
        const change = fields.find((field) => v.keys.includes(field.key))
        return <li key={v.label}>{change ? <FieldDiff field={change} projects={projects} label={v.label} withYear={false} /> : `${v.label} stays ${v.now}`}</li>
      })}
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
      {edited && <span className="ml-2 rounded bg-ipn-soft px-1.5 py-px align-middle text-xs font-semibold text-ipn-dark">Edited</span>}
      {item.summary && <span className="block [overflow-wrap:anywhere]">{item.summary}</span>}
      <CardValues line={line} />
      {also.length > 0 && (
        <p className="mt-0.5 text-[13px] text-zinc-600">
          <span className="font-medium text-ipn-dark">{saved ? "Also updated:" : "Also updates:"}</span> <span className="font-semibold text-zinc-900">{also.map((p) => (p.taskForce === batch.taskForce ? p.name : nameWithTaskForce(p))).join(", ")}</span>. {saved ? "Added" : "Adds"} this note to the Updates Log.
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
  const withEdits = saved && lines.some((line) => line.edited)
  const linked = new Set(lines.flatMap((line) => line.alsoUpdates)).size
  const recordFor = (item: (typeof batch.items)[number]) => {
    const record = item.kind === "project" ? projects.find((p) => p.id === item.recordId)! : tasks.find((t) => t.id === item.recordId)!
    return { record, date: "projectIds" in record ? record.dueDate : record.targetDate }
  }
  /* Compare with what was saved, never with the draft, so the page cannot claim a match that is not there. */
  const hasDrifted = (item: (typeof batch.items)[number]) => {
    const { record, date } = recordFor(item)
    return saved && (record.status !== item.status || record.ownerId !== item.ownerId || date !== item.dueDate)
  }
  const drifted = lines.filter((line) => hasDrifted(line.item)).length

  return (
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
      <div className="lg:col-span-2">
        <h1 className="text-2xl font-semibold leading-tight text-plum">Granola to Slack</h1>
        <p className="mt-1 text-sm text-zinc-600">Granola is the app that takes IPN&apos;s meeting notes. Its notes become updates a director can confirm in one tap.</p>
      </div>
      <div>
        <div role="group" aria-label="Meeting" className="mb-4 flex flex-wrap gap-2">
          {BATCHES.map((b) => (
            <button key={b.id} type="button" aria-pressed={b.id === batch.id} onClick={() => setUi({ batch: b.id })} className={`min-h-9 rounded-lg border px-3 text-sm font-medium transition ${b.id === batch.id ? "border-ipn bg-ipn text-white" : "border-zinc-300 bg-white text-zinc-700 hover:border-ipn"}`}>
              {b.meeting}
            </button>
          ))}
        </div>

        <article aria-label={`Slack message to ${director.name}`} className="overflow-hidden rounded-xl border border-zinc-300 bg-white shadow-sm">
          <p className="border-b border-zinc-200 px-4 py-2.5 text-sm text-zinc-600">
            Slack direct message to <span className="font-semibold text-zinc-900">{director.name}</span>
          </p>
          <div className="flex gap-3 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ipn">
              <Image src="/brand/ipn-mark-white.png" alt="" width={24} height={24} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 text-[15px]">
                <span className="font-bold text-zinc-900">IPN Project Tracker</span>
                <span className="rounded bg-zinc-200 px-1 text-[10px] font-bold text-zinc-600">APP</span>
                <span className="text-xs text-zinc-500">{batch.time}</span>
              </p>
              <p className="mt-0.5 text-[15px] text-zinc-900">Hi {director.name.split(" ")[0]}, here is what came out of your meeting.</p>

              <div className="mt-3 border-l-4 border-ipn pl-3.5">
                <h2 className="text-base font-bold text-zinc-900">{batch.meeting}</h2>
                <p className="text-sm text-zinc-600">{formatDate(batch.date)}. {batch.items.length} updates found.</p>
                <ul className="mt-3 list-disc space-y-2.5 pl-4 text-[15px] leading-snug text-zinc-900 marker:text-zinc-400">
                  {lines.map((line) => (
                    <CardItem key={line.item.id} line={line} batch={batch} name={recordFor(line.item).record.name} saved={saved} />
                  ))}
                </ul>

                {saved ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="flex items-center gap-1.5 font-bold">
                        <CheckCircleIcon className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                        {withEdits ? "Saved with edits" : "Confirmed"}
                      </p>
                      <p className="mt-0.5">
                        {withEdits ? "Changed on the mobile edit page, then saved" : result.via === "slack" ? "Saved as drafted" : "Saved as drafted from the mobile edit page"} on {formatDateTime(result.at)}.
                      </p>
                    </div>
                    <button type="button" onClick={() => notifySaved(undoSavedBatch(batch), "Undone")} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-400 bg-white px-3.5 text-[15px] font-bold text-zinc-800 transition hover:bg-zinc-100">
                      <ArrowUturnLeftIcon className="h-4 w-4" aria-hidden="true" />
                      Undo
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    {result?.undoneAt && (
                      <p className="basis-full rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-800">
                        <span className="font-bold">Undone</span> on {formatDateTime(result.undoneAt)}. The changes were put back, except any value someone has edited since. The Updates Log notes the undo.
                      </p>
                    )}
                    <p className="basis-full text-[13px] text-zinc-600">
                      Confirm All saves these {batch.items.length} updates{linked > 0 && ` and adds a log entry to ${plural(linked, "linked project")} named above`}. Nothing else changes.
                    </p>
                    <button type="button" onClick={() => notifySaved(saveBatch(batch, batch.items, "slack"), "All updates confirmed")} className="min-h-10 rounded-lg bg-[#007a5a] px-4 text-[15px] font-bold text-white transition hover:bg-[#006a4e]">
                      Confirm All
                    </button>
                    <Link href={`/project-tracker-preview/mobile-edit?batch=${batch.id}`} className="py-2 text-[15px] font-medium text-[#1264a3] underline underline-offset-2">
                      Edit updates on mobile page
                    </Link>
                    <DirectorNote className="basis-full">Anyone can confirm in this prototype. Role permissions start once Notion and portal sign-in are connected.</DirectorNote>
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
              notify("Demo reset. The card and its log entries are gone, as if it was never confirmed.")
            }}
            className="mt-3 rounded text-[13px] font-medium text-zinc-600 underline underline-offset-4 hover:text-ipn"
          >
            Reset Demo
          </button>
        )}
      </div>

      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-plum">In the tracker now</h2>
        <p className="mt-1 text-sm text-zinc-600">{!saved ? "These values change when the card is confirmed." : drifted ? `${plural(drifted, "record has", "records have")} been changed since this card was saved.` : "These records match the card."}</p>
        <ul className="mt-3 divide-y divide-zinc-200 border-y border-zinc-200">
          {lines.map(({ item }) => {
            const { record, date } = recordFor(item)
            return (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                <button type="button" onClick={() => setUi({ open: { kind: item.kind, id: item.recordId } })} title={record.name} className="min-w-0 flex-1 basis-56 truncate rounded text-left font-medium text-plum hover:text-ipn">
                  {record.name}
                </button>
                {hasDrifted(item) && <span className="text-xs font-semibold text-ipn">Changed since</span>}
                <span className="flex items-center gap-3">
                  <StatusPill status={record.status} />
                  <span className="w-28 truncate text-[13px] text-zinc-700">{personName(record.ownerId)}</span>
                  <span className="w-14 text-right text-[13px] tabular-nums text-zinc-700">{date ? formatDate(date, false) : "No date"}</span>
                </span>
              </li>
            )
          })}
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-plum">How it works</h2>
        <ol className="mt-3 space-y-2.5">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-3 text-[15px] text-zinc-800">
              <span className="w-4 shrink-0 font-display font-semibold tabular-nums text-ipn">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setUi({ view: "guide" })} className="mt-4 inline-flex items-center gap-1 rounded text-sm font-medium text-ipn hover:underline">
          Read the full guide
          <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="mt-6 text-[13px] text-zinc-600">This is a simulation. No Slack message is sent, and the meeting updates are samples.</p>
      </div>
    </div>
  )
}
