"use client"

import Image from "next/image"
import Link from "next/link"
import { useState, type FormEvent } from "react"
import { CheckCircleIcon } from "@heroicons/react/20/solid"
import { previewBatch } from "@/lib/project-tracker-preview/edits"
import { formatDate, formatDateTime, plural } from "@/lib/project-tracker-preview/format"
import { BATCHES, batchById } from "@/lib/project-tracker-preview/granola"
import { PROJECT_STATUSES, TASK_STATUSES } from "@/lib/project-tracker-preview/model"
import { personById, personName } from "@/lib/project-tracker-preview/seed"
import { conflictsIfMoved } from "@/lib/project-tracker-preview/signals"
import { resetDemo, saveBatch, undoSavedBatch, useTracker } from "@/lib/project-tracker-preview/store"
import type { Batch, BatchItem } from "@/lib/project-tracker-preview/types"
import { MoveWarning } from "./Dependencies"
import { DirectorNote, Field, inputClass, OwnerOptions, SelectBox } from "./ui"

const TRACKER = "/project-tracker-preview"

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh shrink-0 bg-zinc-50 text-zinc-800">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-3 px-4">
          <Image src="/brand/ipn-logo-purple.png" alt="Intercollegiate Psychedelics Network" width={77} height={32} priority />
          <Link href={TRACKER} className="ml-auto rounded text-sm font-medium text-ipn hover:underline">
            Project Tracker
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-16 pt-6">{children}</main>
    </div>
  )
}

function EditForm({ batch }: { batch: Batch }) {
  const state = useTracker()
  const { projects, tasks } = state
  const [items, setItems] = useState<BatchItem[]>(batch.items)
  const lines = previewBatch(state, batch, items)
  const undoneAt = state.batches[batch.id]?.undoneAt
  const change = (id: string, patch: Partial<BatchItem>) => setItems((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)))

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    saveBatch(batch, items, "mobile")
    window.scrollTo({ top: 0 })
  }

  return (
    <form onSubmit={onSubmit}>
      <h1 className="text-2xl font-semibold leading-tight text-plum">{batch.meeting}</h1>
      <p className="mt-1 text-[15px] text-zinc-600">
        {formatDate(batch.date)}. Check {plural(items.length, "update")}, then save once at the end.
      </p>
      {undoneAt && <p className="mt-3 rounded-xl bg-ipn-soft px-3.5 py-2.5 text-sm text-ipn-dark">Undone on {formatDateTime(undoneAt)}. The tracker has its earlier values back, and you can save again here.</p>}
      <ol className="mt-5 space-y-4">
        {items.map((item, index) => {
          const project = projects.find((p) => p.id === item.recordId)
          const task = tasks.find((t) => t.id === item.recordId)
          const record = project ?? task
          if (!record) return null
          const also = lines[index].alsoUpdates.flatMap((id) => projects.find((p) => p.id === id)?.name ?? [])
          const date = project ? project.targetDate : (task?.dueDate ?? null)
          const was = (now: string | null, next: string | null, text: string) => (now === next ? null : <span className="min-w-0 truncate text-xs text-zinc-600">Was {text}</span>)
          return (
            <li key={item.id}>
              <fieldset className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4">
                <legend className="sr-only">{record.name}</legend>
                <p className="text-xs font-medium text-zinc-600">{item.kind === "project" ? "Project" : "Task"}</p>
                <h2 className="mt-0.5 text-base font-semibold leading-snug text-plum">{record.name}</h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Field label="Status" note={was(record.status, item.status, record.status)}>
                    {(id) => (
                      <SelectBox id={id} value={item.status} onChange={(event) => change(item.id, { status: event.target.value as BatchItem["status"] })} className="h-11">
                        {(item.kind === "project" ? PROJECT_STATUSES : TASK_STATUSES).map((s) => (
                          <option key={s.name}>{s.name}</option>
                        ))}
                      </SelectBox>
                    )}
                  </Field>
                  <Field label="Due Date" note={was(date, item.dueDate, date ? formatDate(date, false) : "blank")}>
                    {(id) => <input id={id} type="date" value={item.dueDate ?? ""} onChange={(event) => change(item.id, { dueDate: event.target.value || null })} className={`${inputClass} h-11 appearance-none`} />}
                  </Field>
                  <div className="col-span-2">
                    <Field label="Owner" note={was(record.ownerId, item.ownerId, personName(record.ownerId))}>
                      {(id) => (
                        <SelectBox id={id} value={item.ownerId ?? ""} onChange={(event) => change(item.id, { ownerId: event.target.value || null })} className="h-11">
                          <OwnerOptions />
                        </SelectBox>
                      )}
                    </Field>
                  </div>
                  <div className="col-span-2">
                    <Field label="Update">
                      {(id) => <textarea id={id} rows={2} maxLength={140} value={item.summary} onChange={(event) => change(item.id, { summary: event.target.value })} className={`${inputClass} h-auto resize-none py-2.5 leading-snug`} />}
                    </Field>
                    {also.length > 0 && (
                      <p className="mt-1.5 text-[13px] text-zinc-600">
                        Also updates: <span className="font-semibold text-zinc-800">{also.join(", ")}</span>. Adds this note to the Updates Log.
                      </p>
                    )}
                  </div>
                </div>
                {project && date !== item.dueDate && <MoveWarning conflicts={conflictsIfMoved(state, project.id, item.dueDate)} />}
              </fieldset>
            </li>
          )
        })}
      </ol>
      <button type="submit" className="btn btn-lg btn-primary btn-block mt-6">
        Save
      </button>
      <p className="mt-3 text-center text-[13px] text-zinc-600">Saves all {items.length} updates. Clear an update&apos;s text to leave it out of the Updates Log.</p>
      <DirectorNote className="mt-3 text-center">Role permissions start once Notion and portal sign-in are connected.</DirectorNote>
    </form>
  )
}

function Saved({ batch }: { batch: Batch }) {
  const { batches, syncLog } = useTracker()
  const result = batches[batch.id]
  const patches = syncLog.filter((entry) => entry.batchId === batch.id && entry.at === result.at).length
  const edited = result.lines.filter((line) => line.edited).length
  return (
    <div role="status">
      <CheckCircleIcon className="h-10 w-10 text-emerald-600" aria-hidden="true" />
      <h1 className="mt-3 text-2xl font-semibold leading-tight text-plum">{batch.meeting} updates are saved</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-zinc-700">
        {result.via === "slack" ? "Confirmed from Slack" : "Saved from this page"} on {formatDateTime(result.at)}. {edited ? `${edited} of ${result.lines.length} updates were edited first.` : "Nothing was edited first."} {plural(patches, "simulated Notion patch", "simulated Notion patches")} logged, and any open Project Tracker tab has refreshed.
      </p>
      <Link href={TRACKER} className="btn btn-lg btn-primary btn-block mt-6">
        Go to the Project Tracker
      </Link>
      <button type="button" onClick={() => undoSavedBatch(batch)} className="btn btn-lg btn-secondary btn-block mt-3">
        Undo these updates
      </button>
      <button type="button" onClick={() => resetDemo(batch.id)} className="btn btn-quiet btn-block mt-2">
        Reset Demo
      </button>
    </div>
  )
}

export default function MobileEdit({ batchId }: { batchId: string | null }) {
  const { batches } = useTracker()
  const batch = batchId ? batchById(batchId) : BATCHES[0]
  const result = batch && batches[batch.id]

  if (!batch) {
    return (
      <Frame>
        <h1 className="text-2xl font-semibold text-plum">This link does not match a meeting</h1>
        <p className="mt-2 text-[15px] text-zinc-700">Open one of these instead.</p>
        <ul className="mt-4 space-y-2">
          {BATCHES.map((b) => (
            <li key={b.id}>
              <Link href={`${TRACKER}/mobile-edit?batch=${b.id}`} className="btn btn-secondary btn-block">
                {b.meeting}, {formatDate(b.date, false)}
              </Link>
            </li>
          ))}
        </ul>
      </Frame>
    )
  }
  return (
    <Frame>
      {result && !result.undoneAt ? <Saved batch={batch} /> : <EditForm key={batch.id} batch={batch} />}
      <p className="mt-8 text-[13px] text-zinc-600">Prototype for {personById(batch.directorId)?.name}. No sign-in, and nothing is written to Notion.</p>
    </Frame>
  )
}
