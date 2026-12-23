"use client"

import { useId, useState, type ReactNode } from "react"
import { XMarkIcon } from "@heroicons/react/16/solid"
import { formatDate, formatDateTime, oneLine, plural, slipDays } from "@/lib/project-tracker-preview/format"
import { EFFORTS, FLAGS, HEALTHS, PLATFORMS, PRIORITIES, PROJECT_STATUSES, SOT, SOT_PRIORITIES, TASK_FORCES, TASK_STATUSES, TEAMS } from "@/lib/project-tracker-preview/model"
import { changedFields } from "@/lib/project-tracker-preview/notion-patch"
import { leaveQueue } from "@/lib/project-tracker-preview/queue"
import { isSampleValue, notesFor, personName } from "@/lib/project-tracker-preview/seed"
import { allDependencies, conflictsIfMoved, dependenciesOf, flagSideEffect, openDecisionsOn, resolvedDecisions, type Dependency } from "@/lib/project-tracker-preview/signals"
import { saveDecision, saveEdits, setDraftText, setUi, useDraftText, useDraftTexts, useTracker } from "@/lib/project-tracker-preview/store"
import type { Decision, Project, ProjectFields, Task, TaskFields, Team, UpdateEntry } from "@/lib/project-tracker-preview/types"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import { OpenDecision, outcomeKey, ResolvedDecisions } from "./Decisions"
import { ConflictBadge, MoveWarning } from "./Dependencies"
import { HealthInfo } from "./health"
import { changeTaskForce } from "./navigate"
import { notifySaved } from "./toast"
import { Drawer, Field, inputClass, NotionLink, OwnerOptions, SampleTag, SelectBox, StatusPill, useSignature } from "./ui"

const MAX_UPDATE = 140

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 tabIndex={-1} className="text-base font-semibold text-plum outline-none">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Text someone typed but has not posted. It counts as unsaved work when the panel closes. */
type Unposted = { label: string; post: (by: string) => number; discard: () => void }

/** Draft edits plus a guard, so closing never drops unsaved changes or typed text silently. */
function useDraft<F extends object>(kind: "project" | "task", record: F, save: (changes: Partial<F>) => number, unposted: Unposted[] = []) {
  const [draft, setDraft] = useState<Partial<F>>({})
  const [leaving, setLeaving] = useState<(() => void) | null>(null)
  const signature = useSignature("Posting as")
  const changes = changedFields(kind, record, draft)
  const value = { ...record, ...draft }
  const unsaved = [...unposted.map((u) => u.label), ...changes.map((c) => c.label)]
  if (leaving && !unsaved.length) setLeaving(null)

  const leave = (next: () => void) => (unsaved.length ? setLeaving(() => next) : next())
  const go = () => {
    setDraft({})
    setLeaving(null)
    leaving?.()
  }
  const saveFields = () => {
    notifySaved(save(draft))
    setDraft({})
  }
  const saveEverything = () => {
    const by = unposted.length ? signature.sign() : ""
    if (by === null) return
    const patches = (changes.length ? save(draft) : 0) + unposted.reduce((sum, u) => sum + u.post(by), 0)
    notifySaved(patches)
    go()
  }

  let footer: ReactNode = null
  if (leaving) {
    footer = (
      <div data-close-guard>
        <p role="alert" className="text-sm font-semibold text-plum">
          Save before you close?
        </p>
        <p className="mt-0.5 text-[13px] text-zinc-600">
          Not saved yet: <span className="font-medium text-zinc-800">{unsaved.join(", ")}</span>
        </p>
        {unposted.length > 0 && !signature.viewer && <div className="mt-2">{signature.field}</div>}
        <div className="mt-2.5 flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus className="btn btn-sm btn-quiet" onClick={() => setLeaving(null)}>
            Keep editing
          </button>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => {
              unposted.forEach((u) => u.discard())
              go()
            }}
          >
            Discard
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={saveEverything}>
            Save and close
          </button>
        </div>
      </div>
    )
  } else if (changes.length) {
    footer = (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-zinc-600" aria-live="polite">
          Will change: <span className="font-medium text-zinc-800">{changes.map((c) => c.label).join(", ")}</span>
        </p>
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn btn-sm btn-quiet" onClick={() => setDraft({})}>
            Discard
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={saveFields}>
            Save {plural(changes.length, "change")}
          </button>
        </div>
      </div>
    )
  }

  return { value, leave, footer, set: (patch: Partial<F>) => setDraft((d) => ({ ...d, ...patch })) }
}

function Choice({ label, value, options, onChange, none = "Not set", note }: { label: string; value: string | null; options: readonly string[]; onChange: (value: string | null) => void; none?: string | false; note?: ReactNode }) {
  return (
    <Field label={label} note={note}>
      {(id) => (
        <SelectBox id={id} value={value ?? ""} onChange={(event) => onChange(event.target.value || null)}>
          {none !== false && <option value="">{none}</option>}
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </SelectBox>
      )}
    </Field>
  )
}

function OwnerField({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  return (
    <Field label="Owner">
      {(id) => (
        <SelectBox id={id} value={value ?? ""} onChange={(event) => onChange(event.target.value || null)}>
          <OwnerOptions />
        </SelectBox>
      )}
    </Field>
  )
}

function DateField({ label, value, onChange, note }: { label: string; value: string | null; onChange: (value: string | null) => void; note?: ReactNode }) {
  return (
    <Field label={label} note={note}>
      {(id) => <input id={id} type="date" value={value ?? ""} onChange={(event) => onChange(event.target.value || null)} className={inputClass} />}
    </Field>
  )
}

const updateKey = (projectId: string) => `update:${projectId}`

const postUpdate = (projectId: string, text: string, authorId: string) =>
  saveEdits([{ kind: "project", id: projectId, changes: {}, update: { text, authorId, via: "Portal" } }], "Update posted")

function UpdateComposer({ project }: { project: Project }) {
  const text = useDraftText(updateKey(project.id))
  const { sign, field } = useSignature("Posting as")
  const clean = oneLine(text)
  return (
    <form
      className="rounded-xl bg-zinc-50 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (!clean) return
        const by = sign()
        if (!by) return
        notifySaved(postUpdate(project.id, clean, by), "Update added to the log")
        setDraftText(updateKey(project.id), "")
      }}
    >
      <Field label="New update" note={<span className="text-xs tabular-nums text-zinc-500">{text.length}/{MAX_UPDATE}</span>}>
        {(id) => <input id={id} value={text} maxLength={MAX_UPDATE} onChange={(event) => setDraftText(updateKey(project.id), event.target.value)} placeholder="One line on what changed" autoComplete="off" className={inputClass} />}
      </Field>
      <p className="mb-1 mt-2.5 text-[13px] font-medium text-zinc-700">Posting as</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        {field}
        <button type="submit" disabled={!clean} className="btn btn-sm btn-primary min-h-10">
          Post update
        </button>
      </div>
    </form>
  )
}

const VIA: Partial<Record<UpdateEntry["via"], string>> = { Portal: "Posted in the portal", "BoD decision": "BoD decision", Undo: "Undo" }

function UpdatesLog({ project }: { project: Project }) {
  if (!project.updatesLog.length) return <p className="mt-4 text-sm text-zinc-600">No updates yet. The first one you post starts the log.</p>
  const latest = project.updatesLog.findLast((entry) => !entry.undone && entry.via !== "Undo")
  return (
    <ol className="mt-4 space-y-4 border-l-2 border-zinc-200 pl-4">
      {[...project.updatesLog].reverse().map((entry) => (
        <li key={entry.id} className="relative">
          <span aria-hidden="true" className={`absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ring-4 ring-white ${entry === latest ? "bg-ipn" : "bg-zinc-300"}`} />
          <p className={`text-sm [overflow-wrap:anywhere] ${entry.undone ? "text-zinc-600 line-through" : "text-zinc-900"}`}>{entry.text}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-600">
            <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
            {entry.authorId && <span>{personName(entry.authorId)}</span>}
            <span>{VIA[entry.via] ?? `From ${entry.via}`}</span>
            {entry.sample && <SampleTag />}
            {entry.undone && <span className="font-semibold">Undone</span>}
            {entry === latest && <span className="font-semibold text-ipn">Shown as Latest Update</span>}
          </p>
        </li>
      ))}
    </ol>
  )
}

function BoardDecisions({ open, resolved }: { open: Decision[]; resolved: Decision[] }) {
  if (!open.length && !resolved.length) return null
  return (
    <section className="mt-6 rounded-2xl border border-sun-dark bg-[#fff8df] p-4">
      <h3 tabIndex={-1} className="text-base font-semibold text-plum outline-none">
        {open.length ? "BoD Decision Needed" : "BoD Decisions"}
      </h3>
      {open.length ? (
        <ul className="mt-2 space-y-3">
          {open.map((d) => (
            <li key={d.id}>
              <OpenDecision decision={d} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-zinc-700">Nothing is waiting on the BoD.</p>
      )}
      <ResolvedDecisions decisions={resolved} />
    </section>
  )
}

function WaitRow({ dependency: d, project, onOpen }: { dependency: Dependency; project: Project | null; onOpen: (id: string) => void }) {
  return (
    <li className="py-2.5 text-sm first:pt-0 last:pb-0">
      {project ? (
        <button type="button" onClick={() => onOpen(project.id)} className="rounded text-left font-medium text-plum underline decoration-zinc-300 underline-offset-4 hover:text-ipn">
          {project.name}
        </button>
      ) : (
        <span className="font-medium text-zinc-900">{d.team ? `${d.team} team` : "Not named yet"}</span>
      )}
      <p className="mt-0.5 text-zinc-700">{d.need}</p>
      {d.neededBy && (
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-zinc-600">
          Needed by {formatDate(d.neededBy)}
          {d.upstream?.targetDate && `, due ${formatDate(d.upstream.targetDate)}`}
          {d.lateDays > 0 && <ConflictBadge lateDays={d.lateDays} />}
        </p>
      )}
    </li>
  )
}

function ProjectPanel({ project, ui, onClose }: { project: Project; ui: UiState; onClose: () => void }) {
  const state = useTracker()
  const { projects, tasks } = state
  const titleId = useId()
  const notes = notesFor(project.id)

  const open = openDecisionsOn(state.decisions, project.id)
  const resolved = resolvedDecisions(state.decisions, [project])
  const [update, ...outcomes] = useDraftTexts([updateKey(project.id), ...open.map((d) => outcomeKey(d.id))]).map(oneLine)
  const unposted: Unposted[] = []
  if (update) unposted.push({ label: "Your typed update", post: (by) => postUpdate(project.id, update, by), discard: () => setDraftText(updateKey(project.id), "") })
  open.forEach((d, index) => {
    if (outcomes[index]) unposted.push({ label: "BoD decision outcome", post: (by) => saveDecision(d.id, outcomes[index], by), discard: () => setDraftText(outcomeKey(d.id), "") })
  })
  const { value, set, leave, footer } = useDraft<ProjectFields>(
    "project",
    project,
    (changes) => saveEdits([{ kind: "project", id: project.id, changes }], "Project drawer"),
    unposted.map((u) => ({ ...u, post: (by) => { const sent = u.post(by); u.discard(); return sent } })),
  )
  const waits = dependenciesOf(state, project)
  const holding = allDependencies(state).filter((d) => d.upstream?.id === project.id)
  const moved = value.targetDate !== project.targetDate
  const flagNote = flagSideEffect(state, project, value.flag)
  const openRecord = (id: string) => leave(() => setUi({ open: { kind: "project", id } }))
  const sample = (key: keyof ProjectFields) => (isSampleValue(project.id, key, value[key]) ? <SampleTag /> : null)
  const linked = tasks.filter((t) => t.projectIds.includes(project.id))
  const slip = slipDays(value)
  const isSot = value.taskForce === SOT
  const ranking = ui.taskForce === SOT && ui.sort === "rank"
  const hasNotes = Boolean(notes.supportAsks || notes.accomplishments || notes.risks || notes.metrics)

  return (
    <Drawer label={`Project, ${project.taskForce}`} labelledBy={titleId} onClose={() => leave(onClose)} footer={footer}>
      <h2 id={titleId} className="text-xl font-semibold leading-tight text-plum">
        {project.name}
      </h2>
      {project.description && <p className="mt-2 text-sm leading-relaxed text-zinc-700">{project.description}</p>}
      <NotionLink url={project.url} className="btn btn-sm btn-secondary mt-4">
        Open Project Brief in Notion
      </NotionLink>

      <BoardDecisions open={open} resolved={resolved} />

      <Section title="Fields">
        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[420px]:grid-cols-2">
          <Choice label="Status" value={value.status} options={PROJECT_STATUSES.map((s) => s.name)} none={false} onChange={(v) => set({ status: v as Project["status"] })} />
          <Choice label="Health" value={value.health} options={HEALTHS.map((h) => h.name)} note={<span className="flex items-center gap-1.5">{sample("health")}<HealthInfo /></span>} onChange={(v) => set({ health: v as Project["health"] })} />
          <OwnerField value={value.ownerId} onChange={(ownerId) => set({ ownerId })} />
          <Choice label="Priority" value={value.priority} options={PRIORITIES} note={sample("priority")} onChange={(v) => set({ priority: v as Project["priority"] })} />
          <Choice label="Flag" value={value.flag} options={FLAGS.map((f) => f.name)} none="None" note={sample("flag")} onChange={(v) => set({ flag: v as Project["flag"] })} />
          <Choice label="Platform" value={value.platform} options={PLATFORMS.map((p) => p.name)} note={sample("platform")} onChange={(v) => set({ platform: v as Project["platform"] })} />
          <Choice label="Task Force" value={value.taskForce} options={TASK_FORCES.map((t) => t.name)} none={false} onChange={(v) => set({ taskForce: v as Project["taskForce"] })} />
          <Choice label="Team" value={value.team} options={TEAMS.map((t) => t.name)} none={false} onChange={(v) => set({ team: v as Team })} />
          <DateField label="Original target" value={value.originalTargetDate} note={sample("originalTargetDate")} onChange={(originalTargetDate) => set({ originalTargetDate })} />
          <DateField label="Current target" value={value.targetDate} note={sample("targetDate")} onChange={(targetDate) => set({ targetDate })} />
          {isSot && <Choice label="SOT Priority" value={value.sotPriority} options={SOT_PRIORITIES.map((p) => p.name)} onChange={(v) => set({ sotPriority: v as Project["sotPriority"] })} />}
          {isSot && project.taskForce === SOT && (
            <div>
              <p className="mb-1 text-[13px] font-medium text-zinc-700">Queue Rank</p>
              <div className="flex h-10 items-center justify-between gap-2 text-sm">
                <span>{project.queueRank === null ? "Not ranked" : project.queueRank}</span>
                {ranking ? (
                  project.queueRank !== null && (
                    <button type="button" className="font-medium text-ipn hover:underline" onClick={() => notifySaved(saveEdits(leaveQueue(projects, project.id), "Queue Rank"), "Removed from the queue")}>
                      Remove
                    </button>
                  )
                ) : (
                  <button type="button" className="font-medium text-ipn hover:underline" onClick={() => leave(() => changeTaskForce(SOT, { view: "sot-priority", sort: "rank", open: null }))}>
                    Change in Rank sort
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        {slip > 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
            Target moved {plural(slip, "day")}, from {formatDate(value.originalTargetDate)} to {formatDate(value.targetDate)}.
          </p>
        )}
        {moved && <MoveWarning conflicts={conflictsIfMoved(state, project.id, value.targetDate)} />}
        {flagNote && (
          <p className="mt-3 rounded-lg bg-ipn-soft px-3 py-2 text-[13px] text-ipn-dark">
            {flagNote}
            {value.flag === null && open.length > 0 && " To keep the outcome, use Record decision above instead."}
          </p>
        )}
      </Section>

      <Section title="Updates Log" aside={<span className="text-[13px] text-zinc-600">New updates are added. Old ones stay.</span>}>
        <UpdateComposer project={project} />
        <UpdatesLog project={project} />
      </Section>

      {(waits.length > 0 || holding.length > 0) && (
        <Section title="Dependencies" aside={<SampleTag />}>
          <div className="space-y-4">
            {waits.length > 0 && (
              <div>
                <h4 className="mb-1.5 text-[13px] font-medium text-zinc-600">This project is waiting on</h4>
                <ul className="divide-y divide-zinc-100">
                  {waits.map((d) => <WaitRow key={d.key} dependency={d} project={d.upstream} onOpen={openRecord} />)}
                </ul>
              </div>
            )}
            {holding.length > 0 && (
              <div>
                <h4 className="mb-1.5 text-[13px] font-medium text-zinc-600">Waiting on this project</h4>
                <ul className="divide-y divide-zinc-100">
                  {holding.map((d) => <WaitRow key={d.key} dependency={d} project={d.waiting} onOpen={openRecord} />)}
                </ul>
              </div>
            )}
          </div>
        </Section>
      )}

      <Section title="Linked tasks" aside={<span className="text-[13px] tabular-nums text-zinc-600">{linked.length}</span>}>
        {linked.length ? (
          <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
            {linked.map((task) => (
              <li key={task.id}>
                <button type="button" onClick={() => leave(() => setUi({ open: { kind: "task", id: task.id } }))} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-ipn-light/60">
                  <span className="min-w-0 flex-1 truncate" title={task.name}>
                    {task.name}
                  </span>
                  <StatusPill status={task.status} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-600">No tasks are linked to this project.</p>
        )}
      </Section>

      {hasNotes && (
        <Section title="Director review notes" aside={<SampleTag />}>
          <p className="-mt-1 mb-3 text-[13px] text-zinc-600">Read-only here. This is written in the Notion brief and shown in BoD Present Mode.</p>
          <dl className="space-y-4 text-sm">
            <NoteList title="General support asks" items={notes.supportAsks} />
            <NoteList title="Accomplishments" items={notes.accomplishments} />
            <NoteList title="Risks and mitigations" items={notes.risks?.map((r) => `${r.risk} Plan: ${r.mitigation}`)} />
            <NoteList title="Success metrics" items={notes.metrics?.map((m) => `${m.label}. Target: ${m.target}. Now: ${m.current}.`)} />
          </dl>
        </Section>
      )}
    </Drawer>
  )
}

function NoteList({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null
  return (
    <div>
      <dt className="font-medium text-zinc-900">{title}</dt>
      {items.map((item) => (
        <dd key={item} className="mt-1 leading-relaxed text-zinc-700">
          {item}
        </dd>
      ))}
    </div>
  )
}

const chip = "inline-flex min-h-8 max-w-full items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium"

function TaskPanel({ task, onClose }: { task: Task; onClose: () => void }) {
  const { projects } = useTracker()
  const titleId = useId()
  const { value, set, leave, footer } = useDraft<TaskFields>("task", task, (changes) => saveEdits([{ kind: "task", id: task.id, changes }], "Task drawer"))
  const sample = (key: keyof TaskFields) => (isSampleValue(task.id, key, value[key]) ? <SampleTag /> : null)
  const unlinked = projects.filter((p) => !value.projectIds.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name))

  return (
    <Drawer label={`Task, ${task.taskForce}`} labelledBy={titleId} onClose={() => leave(onClose)} footer={footer}>
      <h2 id={titleId} className="text-xl font-semibold leading-tight text-plum">
        {task.name}
      </h2>
      {task.description && <p className="mt-2 break-words text-sm leading-relaxed text-zinc-700">{task.description}</p>}
      <NotionLink url={task.url} className="btn btn-sm btn-secondary mt-4">
        Open task in Notion
      </NotionLink>

      <Section title="Projects" aside={<span className="text-[13px] text-zinc-600">A task can link to more than one.</span>}>
        <ul className="flex flex-wrap gap-2">
          {value.projectIds.map((id) => {
            const name = projects.find((p) => p.id === id)?.name ?? "Unknown project"
            return (
              <li key={id} className={`${chip} bg-ipn-soft pr-1 text-ipn-dark`}>
                <button type="button" className="truncate hover:underline" onClick={() => leave(() => setUi({ open: { kind: "project", id } }))}>
                  {name}
                </button>
                <button type="button" aria-label={`Unlink ${name}`} onClick={() => set({ projectIds: value.projectIds.filter((x) => x !== id) })} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-white/70">
                  <XMarkIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            )
          })}
          {!value.projectIds.length && <li className="text-sm text-zinc-600">Not linked to a project yet.</li>}
        </ul>
        <div className="mt-3">
          <SelectBox aria-label="Link another project" value="" onChange={(event) => event.target.value && set({ projectIds: [...value.projectIds, event.target.value] })}>
            <option value="">Link another project</option>
            {unlinked.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectBox>
        </div>
      </Section>

      <Section title="Fields">
        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[420px]:grid-cols-2">
          <Choice label="Status" value={value.status} options={TASK_STATUSES.map((s) => s.name)} none={false} onChange={(v) => set({ status: v as Task["status"] })} />
          <OwnerField value={value.ownerId} onChange={(ownerId) => set({ ownerId })} />
          <DateField label="Due Date" value={value.dueDate} note={sample("dueDate")} onChange={(dueDate) => set({ dueDate })} />
          <Choice label="Priority" value={value.priority} options={PRIORITIES} note={sample("priority")} onChange={(v) => set({ priority: v as Task["priority"] })} />
          <Choice label="Effort" value={value.effort} options={EFFORTS.map((e) => e.name)} note={sample("effort")} onChange={(v) => set({ effort: v as Task["effort"] })} />
          <Choice label="Flag" value={value.flag} options={FLAGS.map((f) => f.name)} none="None" onChange={(v) => set({ flag: v as Task["flag"] })} />
          <Choice label="Task Force" value={value.taskForce} options={TASK_FORCES.map((t) => t.name)} none={false} onChange={(v) => set({ taskForce: v as Task["taskForce"] })} />
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-[13px] font-medium text-zinc-700">Team</legend>
          <div className="flex flex-wrap gap-2">
            {TEAMS.map((team) => {
              const on = value.teams.includes(team.name)
              return (
                <button
                  key={team.name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ teams: on ? value.teams.filter((t) => t !== team.name) : TEAMS.map((t) => t.name).filter((t) => t === team.name || value.teams.includes(t)) })}
                  className={`${chip} border ${on ? "border-ipn bg-ipn text-white" : "border-zinc-300 bg-white text-zinc-700 hover:border-ipn"}`}
                >
                  {team.short}
                </button>
              )
            })}
          </div>
        </fieldset>
      </Section>
    </Drawer>
  )
}

export default function RecordDrawer({ ui }: { ui: UiState }) {
  const { projects, tasks } = useTracker()
  const close = () => setUi({ open: null })
  if (!ui.open) return null
  const { kind, id } = ui.open
  if (kind === "project") {
    const project = projects.find((p) => p.id === id)
    return project ? <ProjectPanel key={id} project={project} ui={ui} onClose={close} /> : null
  }
  const task = tasks.find((t) => t.id === id)
  return task ? <TaskPanel key={id} task={task} onClose={close} /> : null
}
