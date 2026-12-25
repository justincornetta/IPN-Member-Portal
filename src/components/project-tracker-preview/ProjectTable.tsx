"use client"

import { useState, type DragEvent, type ReactNode } from "react"
import { ArrowDownIcon, ArrowUpIcon, Bars3Icon, ChevronDownIcon } from "@heroicons/react/16/solid"
import { formatDate, slipDays } from "@/lib/project-tracker-preview/format"
import { FLAGS, HEALTHS, healthTitle, PRIORITIES, PROJECT_STATUSES, SOT, SOT_PRIORITIES, taskForceShort } from "@/lib/project-tracker-preview/model"
import { inSameQueue, joinQueue, moveInQueue, queueName, rankedQueue, stepInQueue } from "@/lib/project-tracker-preview/queue"
import type { Group } from "@/lib/project-tracker-preview/selectors"
import { flagSideEffect, signalsFor } from "@/lib/project-tracker-preview/signals"
import { saveEdits, setUi, useTracker } from "@/lib/project-tracker-preview/store"
import type { Flag, Project, ProjectEdit, ProjectFields, TaskForce, TrackerState } from "@/lib/project-tracker-preview/types"
import { HealthInfo } from "./health"
import { notify, notifySaved } from "./toast"
import { Blank, ChangeIcon, FlagPill, HealthLabel, More, NONE, onRowClick, OwnerName, Pick, ReadOnlyContext, RowCue, SlipBadge, StatusLabel, toOptions } from "./ui"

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

/* `known` means the group heading already shows the value. */
const pickStatus = (p: Project, known = false) => (
  <Pick label={`Status of ${p.name}`} value={p.status} options={STATUS_OPTIONS} onChange={(v) => saveField(p, "status", v)}>
    {known ? <ChangeIcon /> : <StatusLabel status={p.status} />}
  </Pick>
)
const pickHealth = (p: Project) => (
  <Pick label={`Health of ${p.name}`} value={p.health ?? ""} options={HEALTH_OPTIONS} onChange={(v) => saveField(p, "health", v)}>
    {p.health ? <HealthLabel health={p.health} /> : <Blank />}
  </Pick>
)
const pickPriority = (p: Project) => (
  <Pick label={`Priority of ${p.name}`} value={p.priority ?? ""} options={PRIORITY_OPTIONS} onChange={(v) => saveField(p, "priority", v)}>
    {p.priority ? <span className="text-[13px]">{p.priority}</span> : <Blank />}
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
const pickFlag = (state: TrackerState, p: Project, known = false) => (
  <span className="flex min-w-0 items-center gap-0.5">
    <Pick label={`Flag on ${p.name}`} value={p.flag ?? ""} options={FLAG_OPTIONS} onChange={(v) => saveFlag(state, p, v)}>
      {known ? <ChangeIcon /> : p.flag ? <FlagPill flag={p.flag} /> : <Blank />}
    </Pick>
    {!known && <More names={signalsFor(state, p).filter((flag) => flag !== p.flag)} />}
  </span>
)

export function TargetDate({ project }: { project: Pick<Project, "originalTargetDate" | "targetDate"> }) {
  const slip = slipDays(project)
  if (!project.targetDate) return null
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] tabular-nums" title={slip ? `Moved from ${formatDate(project.originalTargetDate)} to ${formatDate(project.targetDate)}` : formatDate(project.targetDate)}>
      {formatDate(project.targetDate, false)}
      <SlipBadge days={slip} />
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

export function GroupToggle({ group, open, onToggle }: { group: Group<unknown>; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full min-w-0 items-center gap-2 py-2.5 text-left">
      <ChevronDownIcon aria-hidden="true" className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${open ? "" : "-rotate-90"}`} />
      <span title={group.hint} className="truncate font-display text-[15px] font-semibold text-plum">
        {group.label}
      </span>
      <span className="text-[13px] tabular-nums text-zinc-600">{group.items.length}</span>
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
  lens = null,
  groupedBy,
  rankMode = false,
  headless = false,
  readOnly = false,
  only,
}: {
  groups: Group<Project>[]
  lens?: TaskForce | null
  /** The column the group headings already show. Status and flag keep a small control so rows can still be changed. */
  groupedBy?: string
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

  const known = (id: string) => groupedBy === id
  const allColumns: Column[] = [
    ...(sot ? [{ id: "rank", label: "Queue Rank", width: rankMode ? "122px" : "92px", cell: rank }] : []),
    {
      id: "name",
      label: "Project",
      cell: (p) => (
        <button type="button" title={p.name} onClick={(event) => { event.stopPropagation(); open(p) }} className="block w-full truncate rounded text-left text-sm font-medium text-plum group-hover:text-ipn">
          {p.name}
        </button>
      ),
    },
    { id: "status", label: "Status", width: known("status") ? "60px" : "84px", cell: (p) => pickStatus(p, known("status")) },
    { id: "health", label: "Health", width: "94px", cell: pickHealth },
    { id: "priority", label: "Priority", width: "90px", cell: pickPriority },
    ...(sot
      ? [{ id: "sotPriority", label: "SOT Priority", width: "158px", cell: pickSotPriority }]
      : [{ id: "taskForce", label: "Task force", width: "152px", cell: (p: Project) => <span className="block truncate text-[13px]" title={p.taskForce}>{taskForceShort(p.taskForce)}</span> }]),
    { id: "owner", label: "Owner", width: "122px", cell: pickOwner },
    { id: "target", label: "Target", width: "104px", cell: (p) => <TargetDate project={p} /> },
    { id: "flag", label: "Flag", width: known("flag") ? "52px" : "158px", cell: (p) => pickFlag(state, p, known("flag")) },
    {
      id: "update",
      label: "Latest update",
      /* SOT has two extra columns, so the name needs the room more than this does. */
      grow: sot && groupedBy !== "sotPriority" ? "w-[12%]" : "w-[14%] min-[1400px]:w-[17%]",
      hide: sot && (rankMode || groupedBy !== "sotPriority") ? "max-[1439px]:hidden" : undefined,
      cell: (p) => <span className="block truncate text-[13px] text-zinc-600" title={p.latestUpdate}>{p.latestUpdate}</span>,
    },
    { id: "open", label: "", width: "40px", cell: () => <RowCue /> },
  ]
  const columns = allColumns.filter((column) => (only ? only.includes(column.id) : (column.id !== groupedBy || ["status", "flag"].includes(column.id)) && !(column.id === "taskForce" && lens)))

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
      <div className="hidden overflow-hidden rounded-xl bg-white lg:block">
        <table className="w-full table-fixed border-collapse text-left">
          <colgroup>
            {columns.map((c) => (
              <col key={c.id} style={{ width: c.width }} className={`${c.grow ?? ""} ${c.hide ?? ""}`} />
            ))}
          </colgroup>
          <thead>
            <tr className="text-xs text-zinc-600">
              {columns.map((c) => (
                <th key={c.id} scope="col" aria-label={c.label || "Open project"} className={`h-9 truncate px-1.5 font-medium first:pl-4 ${["status", "health", "priority", "sotPriority", "owner", "flag"].includes(c.id) ? "pl-2.5" : ""} ${c.hide ?? ""}`}>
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
            <tbody key={group.key}>
              {!headless && (
                <tr className="border-t border-zinc-200">
                  <th colSpan={columns.length - (hidden ? 1 : 0)} scope="rowgroup" className="px-3 font-normal">
                    <GroupToggle group={group} open={isOpen(group.key)} onToggle={() => toggle(group.key)} />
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
                      onClick={onRowClick(() => open(p))}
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
            {!headless && <GroupToggle group={group} open={isOpen(group.key)} onToggle={() => toggle(group.key)} />}
            {isOpen(group.key) && (
              <ul className="divide-y divide-zinc-200 rounded-xl bg-white">
                {group.items.map((p) => (
                  <li key={p.id} onClick={onRowClick(() => open(p))} className="group min-w-0 cursor-pointer p-3.5">
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => open(p)} className="min-w-0 flex-1 rounded text-left text-[15px] font-semibold leading-snug text-plum">
                        {p.name}
                      </button>
                      <span className="-my-1 flex min-h-7 items-center">
                        {known("status") && pickStatus(p, true)}
                        {known("flag") && pickFlag(state, p, true)}
                        <RowCue />
                      </span>
                    </div>
                    <div className="-mx-1 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {!known("status") && pickStatus(p)}
                      {p.health && pickHealth(p)}
                      {!known("flag") && signalsFor(state, p).length > 0 && pickFlag(state, p)}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-3">
                      <span className="-ml-1 min-w-0">{!known("owner") && pickOwner(p)}</span>
                      <TargetDate project={p} />
                    </div>
                    {sot && rankMode && (
                      <div className="mt-1.5 flex items-center justify-between text-[13px] text-zinc-600">
                        Queue Rank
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
