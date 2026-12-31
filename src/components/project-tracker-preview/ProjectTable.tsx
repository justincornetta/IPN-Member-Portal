"use client"

import { useState, type DragEvent, type ReactNode } from "react"
import { ArrowDownIcon, ArrowUpIcon, Bars3Icon, ChevronDownIcon } from "@heroicons/react/16/solid"
import { formatDate, slipDays } from "@/lib/project-tracker-preview/format"
import { FLAGS, HEALTHS, healthTitle, PRIORITIES, PROJECT_STATUSES, SOT, SOT_PRIORITIES, taskForceShort } from "@/lib/project-tracker-preview/model"
import { inSameQueue, joinQueue, moveInQueue, queueName, rankedQueue, stepInQueue } from "@/lib/project-tracker-preview/queue"
import type { Group } from "@/lib/project-tracker-preview/selectors"
import { flagSideEffect, signalsFor } from "@/lib/project-tracker-preview/signals"
import { saveEdits, setUi, useTracker } from "@/lib/project-tracker-preview/store"
import type { Flag, Project, ProjectEdit, ProjectFields, ProjectStatus, TaskForce, TrackerState } from "@/lib/project-tracker-preview/types"
import { HealthInfo } from "./health"
import { notify, notifySaved } from "./toast"
import { AlsoFlagged, Avatar, Blank, FlagPill, HealthPill, NONE, NotionLink, OwnerName, Pick, PriorityMark, ReadOnlyContext, StatusPill, toOptions } from "./ui"

function saveField<K extends keyof ProjectFields>(project: Project, key: K, value: string, what?: string) {
  notifySaved(saveEdits([{ kind: "project", id: project.id, changes: { [key]: value || null } }], "Inline edit"), what)
}

/* A flag can open or close a BoD decision, so the message says so. */
const saveFlag = (state: TrackerState, project: Project, value: string) =>
  saveField(project, "flag", value, ["Saved", flagSideEffect(state, project, (value || null) as Flag | null)?.replace(/\.$/, "")].filter(Boolean).join(". "))

const STATUS_OPTIONS = toOptions(PROJECT_STATUSES.map((s) => s.name))
/* The menu spells out each color at the moment someone picks one. */
const HEALTH_OPTIONS = [NONE, ...HEALTHS.map((h) => ({ value: h.name, label: healthTitle(h.name) }))]
const PRIORITY_OPTIONS = [NONE, ...toOptions(PRIORITIES)]
const FLAG_OPTIONS = [NONE, ...toOptions(FLAGS.map((f) => f.name))]
const SOT_OPTIONS = [NONE, ...toOptions(SOT_PRIORITIES.map((p) => p.name))]

const pickStatus = (p: Project) => (
  <Pick label={`Status of ${p.name}`} value={p.status} options={STATUS_OPTIONS} onChange={(v) => saveField(p, "status", v)}>
    <StatusPill status={p.status} />
  </Pick>
)
const pickHealth = (p: Project) => (
  <Pick label={`Health of ${p.name}`} value={p.health ?? ""} options={HEALTH_OPTIONS} onChange={(v) => saveField(p, "health", v)}>
    {p.health ? <HealthPill health={p.health} /> : <Blank />}
  </Pick>
)
const pickPriority = (p: Project) => (
  <Pick label={`Priority of ${p.name}`} value={p.priority ?? ""} options={PRIORITY_OPTIONS} onChange={(v) => saveField(p, "priority", v)}>
    {p.priority ? <PriorityMark priority={p.priority} /> : <Blank />}
  </Pick>
)
const pickSotPriority = (p: Project) => (
  <Pick label={`SOT Priority of ${p.name}`} value={p.sotPriority ?? ""} options={SOT_OPTIONS} onChange={(v) => saveField(p, "sotPriority", v)}>
    {p.sotPriority ? <span className="truncate text-[13px]">{p.sotPriority}</span> : <Blank />}
  </Pick>
)
const pickOwner = (p: Project) => (
  <Pick label={`Owner of ${p.name}`} value={p.ownerId ?? ""} options="owners" onChange={(v) => saveField(p, "ownerId", v)}>
    <OwnerName id={p.ownerId} />
  </Pick>
)
const pickFlag = (state: TrackerState, p: Project) => (
  <span className="flex min-w-0 items-center gap-0.5">
    <Pick label={`Flag on ${p.name}`} value={p.flag ?? ""} options={FLAG_OPTIONS} onChange={(v) => saveFlag(state, p, v)}>
      {p.flag ? <FlagPill flag={p.flag} /> : <Blank />}
    </Pick>
    <AlsoFlagged flags={signalsFor(state, p).filter((flag) => flag !== p.flag)} />
  </span>
)

export function TargetDate({ project }: { project: Pick<Project, "originalTargetDate" | "targetDate"> }) {
  const slip = slipDays(project)
  if (!project.targetDate) return null
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] tabular-nums" title={slip ? `Moved from ${formatDate(project.originalTargetDate)} to ${formatDate(project.targetDate)}` : formatDate(project.targetDate)}>
      {formatDate(project.targetDate, false)}
      {slip > 0 && (
        <span className="rounded bg-amber-100 px-1 text-xs font-semibold text-amber-900">
          +{slip}d<span className="sr-only"> later than the original target</span>
        </span>
      )}
    </span>
  )
}

type RankProps = { project: Project; projects: Project[]; rankMode: boolean; run: (edits: ProjectEdit[], project: Project) => void }

function RankControls({ project, projects, rankMode, run }: RankProps) {
  if (!rankMode) return <span className="text-[13px] tabular-nums text-zinc-700">{project.queueRank ?? ""}</span>
  if (project.queueRank === null) {
    return (
      <button type="button" onClick={() => run(joinQueue(projects, project.id), project)} aria-label={`Add ${project.name} to the ${queueName(project)} queue`} className="whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-ipn hover:bg-ipn-soft">
        Add to queue
      </button>
    )
  }
  const last = rankedQueue(projects, project).at(-1)?.id === project.id
  const arrow = "inline-flex h-8 w-7 items-center justify-center rounded-md text-zinc-600 hover:bg-ipn-soft hover:text-ipn disabled:opacity-30 lg:h-7 lg:w-6"
  return (
    <span className="inline-flex items-center">
      <Bars3Icon aria-hidden="true" className="mr-1 hidden h-4 w-4 cursor-grab text-zinc-400 lg:block" />
      <span className="w-5 text-center text-sm font-semibold tabular-nums text-plum">{project.queueRank}</span>
      <button type="button" className={arrow} disabled={project.queueRank === 1} onClick={() => run(stepInQueue(projects, project.id, -1), project)} aria-label={`Move ${project.name} up in the ${queueName(project)} queue`}>
        <ArrowUpIcon className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" className={arrow} disabled={last} onClick={() => run(stepInQueue(projects, project.id, 1), project)} aria-label={`Move ${project.name} down in the ${queueName(project)} queue`}>
        <ArrowDownIcon className="h-4 w-4" aria-hidden="true" />
      </button>
    </span>
  )
}

type Column = { id: string; label: string; width?: string; /** Width as a class, for columns that grow on wide screens. */ grow?: string; hide?: string; cell: (project: Project) => ReactNode }

export type GroupStyle = "status" | "owner" | "flag" | "plain"

export function GroupLabel({ group, look }: { group: { key: string; label: string }; look: GroupStyle }) {
  if (look === "status") return <StatusPill status={group.key as ProjectStatus} />
  return (
    <span className="inline-flex min-w-0 items-center gap-2 font-display text-sm font-semibold text-plum">
      {look === "owner" && <Avatar id={group.key === "none" ? null : group.key} />}
      <span className="truncate">{group.label}</span>
    </span>
  )
}

export function GroupToggle({ group, look, open, onToggle }: { group: Group<unknown>; look: GroupStyle; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full min-w-0 items-center gap-2 py-2 text-left">
      <ChevronDownIcon aria-hidden="true" className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${open ? "" : "-rotate-90"}`} />
      <GroupLabel group={group} look={look} />
      <span className="text-[13px] tabular-nums text-zinc-600">{group.items.length}</span>
      {group.hint && <span className="hidden truncate text-[13px] font-normal text-zinc-500 sm:inline">{group.hint}</span>}
    </button>
  )
}

export function useCollapsed() {
  const [collapsed, setCollapsed] = useState<string[]>([])
  return {
    isOpen: (key: string) => !collapsed.includes(key),
    toggle: (key: string) => setCollapsed((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key])),
  }
}

export default function ProjectTable({
  groups,
  look = "plain",
  lens = null,
  hideColumn,
  rankMode = false,
  headless = false,
  readOnly = false,
  only,
}: {
  groups: Group<Project>[]
  look?: GroupStyle
  lens?: TaskForce | null
  hideColumn?: string
  rankMode?: boolean
  /** One plain list without group headers. */
  headless?: boolean
  /** For looking only, such as during a live board call. Rows still open the project. */
  readOnly?: boolean
  /** Show just these columns. */
  only?: string[]
}) {
  const state = useTracker()
  const { projects } = state
  const { isOpen, toggle } = useCollapsed()
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<{ id: string; place: "before" | "after" } | null>(null)
  const dragged = projects.find((p) => p.id === dragId)
  const sot = lens === SOT

  const run = (edits: ProjectEdit[], project: Project) => {
    if (!edits.length) return
    saveEdits(edits, "Queue Rank")
    const rank = edits.find((e) => e.id === project.id)?.changes.queueRank ?? project.queueRank
    notify(`${project.name} is now ${rank} in the ${queueName(project)} queue.`)
  }
  const open = (project: Project) => setUi({ open: { kind: "project", id: project.id } })
  const rank = (project: Project) => <RankControls project={project} projects={projects} rankMode={rankMode} run={run} />

  const allColumns: Column[] = [
    ...(sot ? [{ id: "rank", label: "Rank", width: rankMode ? "116px" : "52px", cell: rank }] : []),
    {
      id: "name",
      label: "Project",
      cell: (p) => (
        <button type="button" title={p.name} onClick={(event) => { event.stopPropagation(); open(p) }} className="block w-full truncate rounded text-left text-sm font-medium text-plum group-hover:text-ipn">
          {p.name}
        </button>
      ),
    },
    { id: "status", label: "Status", width: "92px", cell: pickStatus },
    { id: "health", label: "Health", width: "94px", cell: pickHealth },
    { id: "priority", label: "Priority", width: "90px", cell: pickPriority },
    ...(sot
      ? [{ id: "sotPriority", label: "SOT Priority", width: "158px", cell: pickSotPriority }]
      : [{ id: "taskForce", label: "Task force", width: "96px", cell: (p: Project) => <span className="block truncate text-[13px]" title={p.taskForce}>{taskForceShort(p.taskForce)}</span> }]),
    { id: "owner", label: "Owner", width: "138px", cell: pickOwner },
    { id: "target", label: "Target", width: "104px", cell: (p) => <TargetDate project={p} /> },
    { id: "flag", label: "Flag", width: "176px", cell: (p) => pickFlag(state, p) },
    {
      id: "update",
      label: "Latest update",
      /* SOT has two extra columns, so the name needs the room more than this does. */
      grow: sot && hideColumn !== "sotPriority" ? "w-[12%]" : "w-[14%] min-[1400px]:w-[20%]",
      hide: sot && (rankMode || hideColumn !== "sotPriority") ? "max-[1439px]:hidden" : undefined,
      cell: (p) => <span className="block truncate text-[13px] text-zinc-600" title={p.latestUpdate}>{p.latestUpdate}</span>,
    },
    {
      id: "brief",
      label: "Brief",
      width: "46px",
      cell: (p) => (
        <NotionLink url={p.url} className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ipn hover:bg-ipn-soft">
          <span className="sr-only">Project Brief for {p.name}</span>
        </NotionLink>
      ),
    },
  ]
  const columns = allColumns.filter((column) => (only ? only.includes(column.id) : column.id !== hideColumn && !(column.id === "taskForce" && lens)))

  /* A column that hides on narrow desktops must also drop out of the header's colSpan. */
  const hidden = columns.find((column) => column.hide)?.hide

  const dropPlace = (event: DragEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return event.clientY < box.top + box.height / 2 ? "before" : "after"
  }
  const endDrag = () => {
    setDragId(null)
    setOver(null)
  }

  return (
    <ReadOnlyContext value={readOnly}>
      <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white lg:block">
        <table className="w-full table-fixed border-collapse text-left">
          <colgroup>
            {columns.map((c) => (
              <col key={c.id} style={{ width: c.width }} className={`${c.grow ?? ""} ${c.hide ?? ""}`} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-zinc-200 text-xs font-medium text-zinc-500">
              {columns.map((c) => (
                <th key={c.id} scope="col" className={`h-9 truncate px-1.5 font-medium first:pl-4 ${["status", "health", "priority", "sotPriority", "owner", "flag"].includes(c.id) ? "pl-2.5" : ""} ${c.hide ?? ""}`}>
                  {c.id === "health" ? (
                    <span className="inline-flex items-center gap-0.5">
                      {c.label}
                      <HealthInfo />
                    </span>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.key} className="border-b border-zinc-200 last:border-b-0">
              {!headless && (
                <tr className="bg-zinc-50">
                  <th colSpan={columns.length - (hidden ? 1 : 0)} scope="rowgroup" className="px-3 font-normal">
                    <GroupToggle group={group} look={look} open={isOpen(group.key)} onToggle={() => toggle(group.key)} />
                  </th>
                  {hidden && <td className={hidden} />}
                </tr>
              )}
              {isOpen(group.key) &&
                group.items.map((p) => {
                  const canDrop = Boolean(dragged && dragged.id !== p.id && inSameQueue(dragged, p))
                  const edge = canDrop && over?.id === p.id ? (over.place === "before" ? "shadow-[inset_0_2px_0_var(--color-ipn)]" : "shadow-[inset_0_-2px_0_var(--color-ipn)]") : ""
                  return (
                    <tr
                      key={p.id}
                      data-project={p.id}
                      draggable={rankMode}
                      onClick={(event) => {
                        if (!(event.target as HTMLElement).closest("select, a, button")) open(p)
                      }}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move"
                        event.dataTransfer.setData("text/plain", p.id)
                        setDragId(p.id)
                      }}
                      onDragOver={(event) => {
                        if (!canDrop) return
                        event.preventDefault()
                        const place = dropPlace(event)
                        if (over?.id !== p.id || over.place !== place) setOver({ id: p.id, place })
                      }}
                      onDrop={(event) => {
                        event.preventDefault()
                        if (dragged && canDrop) run(moveInQueue(projects, dragged.id, p.id, dropPlace(event)), dragged)
                        endDrag()
                      }}
                      onDragEnd={endDrag}
                      className={`group ${readOnly ? "h-9" : "h-11"} cursor-pointer border-t border-zinc-100 transition-colors hover:bg-ipn-light/60 ${edge} ${dragged && !canDrop ? "opacity-40" : ""}`}
                    >
                      {columns.map((c) => (
                        <td key={c.id} className={`overflow-hidden px-1.5 align-middle first:pl-4 ${c.hide ?? ""}`}>
                          {c.cell(p)}
                        </td>
                      ))}
                    </tr>
                  )
                })}
            </tbody>
          ))}
        </table>
      </div>

      <div className="space-y-5 lg:hidden">
        {groups.map((group) => (
          <section key={group.key} aria-label={group.label}>
            {!headless && <GroupToggle group={group} look={look} open={isOpen(group.key)} onToggle={() => toggle(group.key)} />}
            {isOpen(group.key) && group.items.length > 0 && (
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {group.items.map((p) => (
                  <li key={p.id} className="min-w-0 rounded-xl border border-zinc-200 bg-white p-3.5">
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => open(p)} className="min-w-0 flex-1 rounded text-left text-[15px] font-semibold leading-snug text-plum">
                        {p.name}
                      </button>
                      <NotionLink url={p.url} className="-mr-1.5 -mt-1.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ipn">
                        <span className="sr-only">Project Brief for {p.name}</span>
                      </NotionLink>
                    </div>
                    <div className="-mx-1 mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5">
                      {pickStatus(p)}
                      {p.health && pickHealth(p)}
                      {signalsFor(state, p).length > 0 && pickFlag(state, p)}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3">
                      <span className="-ml-1 min-w-0">{pickOwner(p)}</span>
                      <TargetDate project={p} />
                    </div>
                    {p.latestUpdate && <p className="mt-1.5 truncate text-[13px] text-zinc-600">{p.latestUpdate}</p>}
                    {sot && rankMode && (
                      <div className="mt-2 flex items-center justify-between border-t border-zinc-100 pt-2 text-[13px] text-zinc-600">
                        <span>Queue Rank, {queueName(p)}</span>
                        {rank(p)}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </ReadOnlyContext>
  )
}
