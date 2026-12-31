"use client"

import type { ReactNode } from "react"
import { formatDate } from "@/lib/project-tracker-preview/format"
import { EFFORTS, FLAGS, PRIORITIES, taskForceShort, TASK_STATUSES, teamShort } from "@/lib/project-tracker-preview/model"
import type { Group } from "@/lib/project-tracker-preview/selectors"
import { saveEdits, setUi, useToday, useTracker } from "@/lib/project-tracker-preview/store"
import type { Task, TaskFields, TaskForce } from "@/lib/project-tracker-preview/types"
import { GroupToggle, useCollapsed, type GroupStyle } from "./ProjectTable"
import { notifySaved } from "./toast"
import { Blank, FlagPill, NONE, NotionLink, OwnerName, Pick, PriorityMark, StatusPill, toOptions } from "./ui"

function saveField<K extends keyof TaskFields>(task: Task, key: K, value: string) {
  notifySaved(saveEdits([{ kind: "task", id: task.id, changes: { [key]: value || null } }], "Inline edit"))
}

const STATUS_OPTIONS = toOptions(TASK_STATUSES.map((s) => s.name))
const PRIORITY_OPTIONS = [NONE, ...toOptions(PRIORITIES)]
const EFFORT_OPTIONS = [NONE, ...toOptions(EFFORTS.map((e) => e.name))]
const FLAG_OPTIONS = [NONE, ...toOptions(FLAGS.map((f) => f.name))]

const pickStatus = (t: Task) => (
  <Pick label={`Status of ${t.name}`} value={t.status} options={STATUS_OPTIONS} onChange={(v) => saveField(t, "status", v)}>
    <StatusPill status={t.status} />
  </Pick>
)
const pickOwner = (t: Task) => (
  <Pick label={`Owner of ${t.name}`} value={t.ownerId ?? ""} options="owners" onChange={(v) => saveField(t, "ownerId", v)}>
    <OwnerName id={t.ownerId} />
  </Pick>
)
const pickPriority = (t: Task) => (
  <Pick label={`Priority of ${t.name}`} value={t.priority ?? ""} options={PRIORITY_OPTIONS} onChange={(v) => saveField(t, "priority", v)}>
    {t.priority ? <PriorityMark priority={t.priority} /> : <Blank />}
  </Pick>
)
const pickEffort = (t: Task) => (
  <Pick label={`Effort for ${t.name}`} value={t.effort ?? ""} options={EFFORT_OPTIONS} onChange={(v) => saveField(t, "effort", v)}>
    {t.effort ? <span className="text-[13px]">{t.effort}</span> : <Blank />}
  </Pick>
)
const pickFlag = (t: Task) => (
  <Pick label={`Flag on ${t.name}`} value={t.flag ?? ""} options={FLAG_OPTIONS} onChange={(v) => saveField(t, "flag", v)}>
    {t.flag ? <FlagPill flag={t.flag} /> : <Blank />}
  </Pick>
)

function DueDate({ task, today }: { task: Task; today: string }) {
  if (!task.dueDate) return null
  const late = task.status !== "Done" && task.dueDate < today
  return (
    <span title={formatDate(task.dueDate)} className={`whitespace-nowrap text-[13px] tabular-nums ${late ? "font-semibold text-rose-700" : ""}`}>
      {formatDate(task.dueDate, false)}
      {late && <span className="sr-only"> (overdue)</span>}
    </span>
  )
}

function ProjectNames({ task }: { task: Task }) {
  const { projects } = useTracker()
  const names = task.projectIds.map((id) => projects.find((p) => p.id === id)?.name).filter(Boolean)
  if (!names.length) return <span className="text-[13px] text-zinc-500">No project</span>
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[13px]" title={names.join(", ")}>
      <span className="truncate">{names[0]}</span>
      {names.length > 1 && (
        <span className="shrink-0 rounded bg-ipn-soft px-1.5 text-xs font-semibold text-ipn-dark">
          +{names.length - 1}
          <span className="sr-only"> more: {names.slice(1).join(", ")}</span>
        </span>
      )}
    </span>
  )
}

export default function TaskTable({ groups, look = "plain", lens = null }: { groups: Group<Task>[]; look?: GroupStyle; lens?: TaskForce | null }) {
  const today = useToday()
  const { isOpen, toggle } = useCollapsed()
  const open = (task: Task) => setUi({ open: { kind: "task", id: task.id } })

  const columns: { id: string; label: string; width?: string; cell: (task: Task) => ReactNode }[] = [
    {
      id: "name",
      label: "Task",
      cell: (t) => (
        <button type="button" title={t.name} onClick={(event) => { event.stopPropagation(); open(t) }} className="block w-full truncate rounded text-left text-sm font-medium text-plum group-hover:text-ipn">
          {t.name}
        </button>
      ),
    },
    { id: "status", label: "Status", width: "112px", cell: pickStatus },
    { id: "projects", label: "Projects", width: "17%", cell: (t) => <ProjectNames task={t} /> },
    { id: "owner", label: "Owner", width: "138px", cell: pickOwner },
    lens
      ? { id: "team", label: "Team", width: "104px", cell: (t) => <span className="block truncate text-[13px]" title={t.teams.join(", ")}>{t.teams.map(teamShort).join(", ")}</span> }
      : { id: "taskForce", label: "Task force", width: "104px", cell: (t) => <span className="block truncate text-[13px]" title={t.taskForce}>{taskForceShort(t.taskForce)}</span> },
    { id: "priority", label: "Priority", width: "92px", cell: pickPriority },
    { id: "due", label: "Due", width: "70px", cell: (t) => <DueDate task={t} today={today} /> },
    { id: "effort", label: "Effort", width: "80px", cell: pickEffort },
    { id: "flag", label: "Flag", width: "150px", cell: pickFlag },
  ]

  return (
    <>
      <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white lg:block">
        <table className="w-full table-fixed border-collapse text-left">
          <colgroup>
            {columns.map((c) => (
              <col key={c.id} style={{ width: c.width }} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-zinc-200 text-xs text-zinc-500">
              {columns.map((c) => (
                <th key={c.id} scope="col" className={`h-9 truncate px-1.5 font-medium first:pl-4 ${["status", "owner", "priority", "effort", "flag"].includes(c.id) ? "pl-2.5" : ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.key} className="border-b border-zinc-200 last:border-b-0">
              <tr className="bg-zinc-50">
                <th colSpan={columns.length} scope="rowgroup" className="px-3 font-normal">
                  <GroupToggle group={group} look={look} open={isOpen(group.key)} onToggle={() => toggle(group.key)} />
                </th>
              </tr>
              {isOpen(group.key) &&
                group.items.map((t) => (
                  <tr
                    key={t.id}
                    data-task={t.id}
                    onClick={(event) => {
                      if (!(event.target as HTMLElement).closest("select, a, button")) open(t)
                    }}
                    className="group h-11 cursor-pointer border-t border-zinc-100 transition-colors hover:bg-ipn-light/60"
                  >
                    {columns.map((c) => (
                      <td key={c.id} className="overflow-hidden px-1.5 align-middle first:pl-4">
                        {c.cell(t)}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          ))}
        </table>
      </div>

      <div className="space-y-5 lg:hidden">
        {groups.map((group) => (
          <section key={group.key} aria-label={group.label}>
            <GroupToggle group={group} look={look} open={isOpen(group.key)} onToggle={() => toggle(group.key)} />
            {isOpen(group.key) && group.items.length > 0 && (
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {group.items.map((t) => (
                  <li key={t.id} className="min-w-0 rounded-xl border border-zinc-200 bg-white p-3.5">
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => open(t)} className="min-w-0 flex-1 rounded text-left text-[15px] font-semibold leading-snug text-plum">
                        {t.name}
                      </button>
                      <NotionLink url={t.url} className="-mr-1.5 -mt-1.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ipn">
                        <span className="sr-only">Open {t.name}</span>
                      </NotionLink>
                    </div>
                    <div className="-mx-1 mt-1.5 flex flex-wrap items-center gap-x-1">
                      {pickStatus(t)}
                      {t.priority && pickPriority(t)}
                      {t.flag && pickFlag(t)}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3">
                      <span className="-ml-1 min-w-0">{pickOwner(t)}</span>
                      <DueDate task={t} today={today} />
                    </div>
                    <div className="mt-1.5 text-zinc-600">
                      <ProjectNames task={t} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
