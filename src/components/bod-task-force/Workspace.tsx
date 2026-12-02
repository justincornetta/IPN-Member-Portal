"use client"

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react"
import { addTask, removeTask, updateProject, updateTask } from "@/lib/bod-task-force/actions"
import {
  DEMO_TODAY,
  LAUNCH_WINDOW_DAYS,
  daysFromToday,
  formatDate,
  formatShortDate,
  isIsoDate,
} from "@/lib/bod-task-force/dates"
import {
  dependencyLabel,
  findProject,
  findTaskForce,
  isOverdue,
  taskForceSignals,
  upcomingLaunches,
} from "@/lib/bod-task-force/derive"
import type {
  DemoState,
  Project,
  Task,
  TaskForceId,
  TaskStatus,
} from "@/lib/bod-task-force/types"
import { STAGES, TASK_STATUSES } from "@/lib/bod-task-force/types"
import {
  Dialog,
  OwnerList,
  RagPill,
  RagSelect,
  SectionTitle,
  StageBadge,
  TargetRange,
  cx,
} from "./ui"

export type TfFilter = "All" | TaskForceId
export const TF_IDS: TaskForceId[] = ["A", "B", "C", "D"]

const TF_ACCENT: Record<TaskForceId, string> = {
  A: "bg-ipn text-white",
  B: "bg-plum-mid text-white",
  C: "bg-ipn-dark text-white",
  D: "bg-plum text-white",
}

export function TfBadge({ id, className }: { id: TaskForceId; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex h-6 w-6 flex-none items-center justify-center rounded-md font-display text-xs font-bold",
        TF_ACCENT[id],
        className,
      )}
    >
      {id}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Upcoming launches strip                                             */
/* ------------------------------------------------------------------ */

function LaunchStrip({
  state,
  onOpenProject,
}: {
  state: DemoState
  onOpenProject: (projectId: string) => void
}) {
  const launches = upcomingLaunches(state)
  return (
    <section
      aria-labelledby="launch-strip-title"
      data-testid="launch-strip"
      className="rounded-2xl border border-ipn-rule bg-white p-4 shadow-[0_1px_2px_rgb(43_26_64/0.05)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="launch-strip-title" className="font-display text-base font-semibold text-plum">
          Upcoming launches
        </h2>
        <p className="text-xs text-zinc-500">
          Next {LAUNCH_WINDOW_DAYS} days from {formatDate(DEMO_TODAY)}, all task forces
        </p>
      </div>
      {launches.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">No launches in the next {LAUNCH_WINDOW_DAYS} days.</p>
      ) : (
        <ol className="relative mt-3 flex snap-x gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">
          {launches.map((item, index) => {
            const days = daysFromToday(item.date)
            const soon = days <= 7
            return (
              <li key={item.id} className="snap-start">
                <button
                  type="button"
                  data-testid="launch-item"
                  onClick={() => onOpenProject(item.projectId)}
                  aria-label={`${formatDate(item.date)}: ${item.label}, Task Force ${item.tfId}, ${item.projectName}`}
                  className={cx(
                    "flex h-full w-44 flex-col gap-1 rounded-xl border px-3 py-2.5 text-left transition hover:-translate-y-px hover:border-ipn/50 hover:shadow-sm",
                    soon && index === 0
                      ? "border-sun-dark bg-sun/20"
                      : "border-zinc-200 bg-zinc-50",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-plum">
                      {formatShortDate(item.date)}
                    </span>
                    <TfBadge id={item.tfId} className="h-5 w-5 text-[10px]" />
                  </span>
                  <span className="line-clamp-2 text-[13px] leading-snug font-medium text-zinc-800">
                    {item.label}
                  </span>
                  <span className="truncate text-[11px] text-zinc-500">
                    {days === 0 ? "Today" : `In ${days} day${days === 1 ? "" : "s"}`} · {item.projectName}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Task force tabs                                                     */
/* ------------------------------------------------------------------ */

function TaskForceTabs({
  state,
  value,
  onChange,
  panelId,
}: {
  state: DemoState
  value: TfFilter
  onChange: (value: TfFilter) => void
  panelId: string
}) {
  const options: TfFilter[] = ["All", ...TF_IDS]
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const index = options.indexOf(value)
    let next = index
    if (e.key === "ArrowRight") next = (index + 1) % options.length
    else if (e.key === "ArrowLeft") next = (index - 1 + options.length) % options.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = options.length - 1
    else return
    e.preventDefault()
    e.stopPropagation()
    onChange(options[next])
    refs.current[next]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="Task forces"
      onKeyDown={onKeyDown}
      className="relative flex gap-1.5 overflow-x-auto rounded-2xl border border-zinc-200 bg-white p-1.5"
    >
      {options.map((option, i) => {
        const selected = option === value
        const label = option === "All" ? "All" : `Task Force ${option}`
        const sub =
          option === "All"
            ? `${state.projects.length} projects`
            : findTaskForce(state, option).shortName
        return (
          <button
            key={option}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`tf-tab-${option}`}
            aria-selected={selected}
            aria-controls={panelId}
            aria-label={label}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option)}
            className={cx(
              "flex flex-1 flex-col items-center rounded-xl px-2 py-2 text-center transition sm:min-w-[4.5rem] sm:items-start sm:px-3 sm:text-left",
              selected ? "bg-ipn text-white shadow-sm" : "text-zinc-700 hover:bg-ipn-soft",
            )}
          >
            <span className="font-display text-sm font-semibold whitespace-nowrap">
              <span className="sm:hidden">{option === "All" ? "All" : `TF ${option}`}</span>
              <span className="hidden sm:inline">{label}</span>
            </span>
            <span
              className={cx(
                "hidden text-[11px] whitespace-nowrap sm:block",
                selected ? "text-white/80" : "text-zinc-500",
              )}
            >
              {sub}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Task force summary bar                                              */
/* ------------------------------------------------------------------ */

function Signal({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-zinc-50 px-3 py-2">
      <p className={cx("font-display text-lg leading-none font-semibold", tone ?? "text-plum")}>{value}</p>
      <p className="mt-1 truncate text-[11px] text-zinc-500">{label}</p>
    </div>
  )
}

function TaskForceBar({ state, tfId }: { state: DemoState; tfId: TaskForceId }) {
  const tf = findTaskForce(state, tfId)
  const s = taskForceSignals(state, tfId)
  return (
    <section
      aria-label={`Task Force ${tfId} summary`}
      className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
    >
      <div className="flex min-w-0 items-start gap-3">
        <TfBadge id={tfId} className="h-9 w-9 text-base" />
        <div className="min-w-0">
          <h2 className="font-display text-lg leading-tight font-semibold text-plum">
            {tf.name}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-600">
            Accountable: <span className="font-medium text-zinc-800">{tf.accountable}</span>
            {tf.supportingRoles ? <span className="text-zinc-500"> · {tf.supportingRoles}</span> : null}
          </p>
          <p className="text-xs text-zinc-500">Updated {formatDate(tf.updated)}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <Signal label="Green" value={s.rag.Green} tone="text-emerald-700" />
        <Signal label="Yellow" value={s.rag.Yellow} tone="text-amber-700" />
        <Signal label="Red" value={s.rag.Red} tone="text-red-700" />
        <Signal label="Slipping" value={s.slipping} />
        <Signal label="Open deps" value={s.openDeps} />
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

const STATUS_STYLE: Record<TaskStatus, string> = {
  "Not started": "border-zinc-300 bg-white text-zinc-600",
  "In progress": "border-ipn/40 bg-ipn-light text-ipn-dark",
  Blocked: "border-red-200 bg-red-50 text-red-700",
  Done: "border-emerald-200 bg-emerald-50 text-emerald-800",
}

function nextStatus(status: TaskStatus): TaskStatus {
  if (status === "Not started") return "In progress"
  if (status === "In progress") return "Done"
  if (status === "Blocked") return "In progress"
  return "Not started"
}

function TaskRow({ project, task }: { project: Project; task: Task }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task)
  const done = task.status === "Done"
  const overdue = isOverdue(task.due, done)

  if (editing) {
    const save = (e: FormEvent) => {
      e.preventDefault()
      if (!draft.title.trim()) return
      updateTask(project.id, task.id, {
        title: draft.title.trim(),
        owner: draft.owner.trim() || "TBD",
        status: draft.status,
        due: isIsoDate(draft.due) ? draft.due : null,
      })
      setEditing(false)
    }
    return (
      <li data-testid="task-row" data-task-id={task.id} className="rounded-xl border border-ipn/40 bg-ipn-light/60 p-3">
        <form onSubmit={save} className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <label className="grid gap-1 text-[11px] font-medium text-zinc-600">
            Task
            <input
              autoFocus
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
            />
          </label>
          <label className="grid gap-1 text-[11px] font-medium text-zinc-600">
            Owner
            <input
              value={draft.owner}
              onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
              className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
            />
          </label>
          <label className="grid gap-1 text-[11px] font-medium text-zinc-600">
            Status
            <select
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as TaskStatus })}
              className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
            >
              {TASK_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[11px] font-medium text-zinc-600">
            Due
            <input
              type="date"
              value={draft.due ?? ""}
              onChange={(e) => setDraft({ ...draft, due: e.target.value || null })}
              className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
            />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-4">
            <button type="submit" className="btn btn-primary btn-sm">
              Save task
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setDraft(task)
                setEditing(false)
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm ml-auto text-red-700"
              onClick={() => removeTask(project.id, task.id)}
            >
              Delete task
            </button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li
      data-testid="task-row"
      data-task-id={task.id}
      data-status={task.status}
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 sm:grid-cols-[auto_minmax(0,1fr)_8rem_6.5rem_auto]"
    >
      <button
        type="button"
        data-testid="task-status-toggle"
        onClick={() => updateTask(project.id, task.id, { status: nextStatus(task.status) })}
        aria-label={`Status ${task.status}. Change status of ${task.title}`}
        title="Click to change status"
        className={cx(
          "inline-flex w-[6.5rem] items-center justify-center rounded-full border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition hover:brightness-95",
          STATUS_STYLE[task.status],
        )}
      >
        {done ? "✓ " : ""}
        {task.status}
      </button>
      <span
        className={cx("min-w-0 truncate text-sm", done ? "text-zinc-500 line-through" : "text-zinc-900")}
        title={task.title}
      >
        {task.title}
      </span>
      <span className="col-start-2 row-start-2 truncate text-xs text-zinc-600 sm:col-start-auto sm:row-start-auto">
        {task.owner}
      </span>
      <span
        className={cx(
          "col-start-2 row-start-3 text-xs whitespace-nowrap sm:col-start-auto sm:row-start-auto",
          overdue ? "font-semibold text-red-700" : "text-zinc-600",
        )}
      >
        {task.due ? `Due ${formatShortDate(task.due)}` : "No date"}
        {overdue ? " · overdue" : ""}
      </span>
      <button
        type="button"
        onClick={() => {
          setDraft(task)
          setEditing(true)
        }}
        aria-label={`Edit task ${task.title}`}
        className="col-start-3 row-span-3 row-start-1 rounded-lg px-2 py-1 text-xs font-semibold text-ipn hover:bg-ipn-soft sm:col-start-auto sm:row-span-1 sm:row-start-auto"
      >
        Edit
      </button>
    </li>
  )
}

function QuickAddTask({ project }: { project: Project }) {
  const [title, setTitle] = useState("")
  const [owner, setOwner] = useState("")
  const [due, setDue] = useState("")
  const id = useId()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    addTask(project.id, {
      title: title.trim(),
      owner: owner.trim() || project.owners[0]?.name || "TBD",
      status: "Not started",
      due: isIsoDate(due) ? due : null,
    })
    setTitle("")
    setOwner("")
    setDue("")
  }

  return (
    <form
      onSubmit={submit}
      aria-label={`Quick add task to ${project.name}`}
      data-testid="quick-add-task"
      className="grid gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_9.5rem_auto]"
    >
      <label htmlFor={`${id}-title`} className="sr-only">
        New task title
      </label>
      <input
        id={`${id}-title`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task..."
        className="min-w-0 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm"
      />
      <label htmlFor={`${id}-owner`} className="sr-only">
        New task owner
      </label>
      <input
        id={`${id}-owner`}
        value={owner}
        onChange={(e) => setOwner(e.target.value)}
        placeholder="Owner"
        className="min-w-0 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm"
      />
      <label htmlFor={`${id}-due`} className="sr-only">
        New task due date
      </label>
      <input
        id={`${id}-due`}
        type="date"
        value={due}
        onChange={(e) => setDue(e.target.value)}
        className="min-w-0 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm"
      />
      <button type="submit" className="btn btn-secondary btn-sm" disabled={!title.trim()}>
        Add task
      </button>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Project card                                                        */
/* ------------------------------------------------------------------ */

function ProjectCard({
  project,
  expanded,
  highlighted,
  showTf,
  onToggle,
  onDetails,
}: {
  project: Project
  expanded: boolean
  highlighted: boolean
  showTf: boolean
  onToggle: () => void
  onDetails: () => void
}) {
  const tasksId = `tasks-${project.id}`
  const done = project.tasks.filter((t) => t.status === "Done").length
  return (
    <li
      id={`project-${project.id}`}
      data-testid="project-card"
      data-project-id={project.id}
      className={cx(
        "scroll-mt-24 rounded-2xl border bg-white transition-shadow",
        highlighted ? "border-ipn shadow-[0_0_0_3px_rgb(111_70_159/0.18)]" : "border-zinc-200",
      )}
    >
      <div className="grid gap-x-4 gap-y-3 p-4 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,2.2fr)]">
        <div className="min-w-0">
          <div className="flex items-start gap-2">
            {showTf ? <TfBadge id={project.tfId} className="mt-0.5 h-5 w-5 text-[10px]" /> : null}
            <h3
              tabIndex={-1}
              id={`project-title-${project.id}`}
              className="font-display text-[15px] leading-snug font-semibold text-plum focus:outline-none"
            >
              {project.name}
            </h3>
          </div>
          <p className="mt-1 line-clamp-2 text-[13px] text-zinc-600">{project.description}</p>
        </div>

        <div className="min-w-0 text-[13px]">
          <p className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase lg:hidden">Lead / Owner</p>
          <OwnerList owners={project.owners} />
        </div>

        <div className="flex min-w-0 flex-wrap items-start gap-2 lg:flex-col">
          <StageBadge stage={project.stage} />
          <RagSelect
            rag={project.rag}
            label={`Health for ${project.name}`}
            onChange={(rag) => updateProject(project.id, { rag })}
          />
        </div>

        <div className="min-w-0 text-[13px]">
          <p className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase lg:hidden">Start · Target</p>
          <p className="text-zinc-500">Start {project.start.label}</p>
          <p>
            <TargetRange project={project} />
          </p>
        </div>

        <div className="min-w-0 text-[13px]">
          <p className="truncate text-zinc-800" title={project.status}>
            <span className="font-semibold text-zinc-500">Status: </span>
            {project.status}
          </p>
          <p className="mt-1 truncate text-zinc-600" title={project.deliverables}>
            <span className="font-semibold text-zinc-500">Next: </span>
            {project.deliverables}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 px-4 py-2">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={tasksId}
          onClick={onToggle}
          data-testid="toggle-tasks"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-semibold text-ipn hover:bg-ipn-soft"
        >
          <svg aria-hidden viewBox="0 0 12 12" className={cx("h-3 w-3 transition-transform", expanded && "rotate-90")}>
            <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          {expanded ? "Hide tasks" : "Show tasks"}
          <span className="sr-only"> for {project.name}</span>
          <span className="rounded-full bg-zinc-100 px-1.5 text-[11px] text-zinc-600">
            {done}/{project.tasks.length}
          </span>
        </button>
        <button
          type="button"
          onClick={onDetails}
          className="rounded-lg px-2 py-1 text-[13px] font-semibold text-zinc-600 hover:bg-zinc-100 hover:text-ipn"
        >
          Details<span className="sr-only"> for {project.name}</span>
        </button>
      </div>

      {expanded ? (
        <div id={tasksId} className="border-t border-zinc-100 bg-zinc-50/70 px-3 py-3 sm:px-4">
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Associated tasks
          </p>
          {project.tasks.length === 0 ? (
            <p className="mb-2 text-sm text-zinc-500">No tasks yet.</p>
          ) : (
            <ul className="mb-2 grid gap-1.5">
              {project.tasks.map((task) => (
                <TaskRow key={task.id} project={project} task={task} />
              ))}
            </ul>
          )}
          <QuickAddTask project={project} />
        </div>
      ) : (
        <div id={tasksId} hidden />
      )}
    </li>
  )
}

/* ------------------------------------------------------------------ */
/* Details drawer                                                      */
/* ------------------------------------------------------------------ */

function ProjectDrawer({
  state,
  projectId,
  onClose,
}: {
  state: DemoState
  projectId: string | null
  onClose: () => void
}) {
  const project = findProject(state, projectId ?? undefined)
  const tf = project ? findTaskForce(state, project.tfId) : undefined
  const risks = tf?.risks.filter((r) => r.projectId === project?.id) ?? []
  const decisions = tf?.decisions.filter((d) => d.projectId === project?.id) ?? []
  const deps = state.dependencies.filter(
    (d) => d.askingProjectId === project?.id || d.providingProjectId === project?.id,
  )
  const field = "rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-900"

  return (
    <Dialog
      open={Boolean(project)}
      onClose={onClose}
      labelledBy="drawer-title"
      variant="drawer"
      testId="project-drawer"
    >
      {project && tf ? (
        <div className="flex h-full flex-col">
          <header className="flex items-start gap-3 border-b border-zinc-200 px-5 py-4">
            <TfBadge id={project.tfId} className="mt-1" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-zinc-500">Task Force {tf.id} · {tf.shortName}</p>
              <h2 id="drawer-title" className="font-display text-lg leading-tight font-semibold text-plum">
                {project.name}
              </h2>
              <p className="mt-1 text-sm text-zinc-600">{project.description}</p>
            </div>
            <button type="button" onClick={onClose} className="btn btn-quiet btn-sm" aria-label="Close details">
              ✕
            </button>
          </header>
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <RagPill rag={project.rag} />
              <StageBadge stage={project.stage} />
              <span className="text-xs text-zinc-600">
                <OwnerList owners={project.owners} />
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-medium text-zinc-600">
                Stage
                <select
                  value={project.stage}
                  onChange={(e) => updateProject(project.id, { stage: e.target.value as Project["stage"] })}
                  className={field}
                >
                  {STAGES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <div className="grid gap-1 text-xs font-medium text-zinc-600">
                <span>Start · Original → Current target</span>
                <p className="rounded-lg bg-zinc-50 px-2.5 py-1.5 text-sm font-normal">
                  {project.start.label} · <TargetRange project={project} />
                </p>
              </div>
              <label className="grid gap-1 text-xs font-medium text-zinc-600">
                Current target (label)
                <input
                  value={project.currentTarget.label}
                  onChange={(e) =>
                    updateProject(project.id, {
                      currentTarget: { ...project.currentTarget, label: e.target.value },
                    })
                  }
                  className={field}
                />
              </label>
              <label className="grid gap-1 text-xs font-medium text-zinc-600">
                Current target (date)
                <input
                  type="date"
                  value={project.currentTarget.date ?? ""}
                  onChange={(e) =>
                    updateProject(project.id, {
                      currentTarget: { ...project.currentTarget, date: e.target.value || null },
                    })
                  }
                  className={field}
                />
              </label>
            </div>

            <label className="grid gap-1 text-xs font-medium text-zinc-600">
              Latest status (one line for tables)
              <input
                value={project.status}
                maxLength={90}
                onChange={(e) => updateProject(project.id, { status: e.target.value })}
                className={field}
              />
            </label>
            <label className="grid gap-1 text-xs font-medium text-zinc-600">
              Status notes
              <textarea
                rows={4}
                value={project.statusDetail}
                onChange={(e) => updateProject(project.id, { statusDetail: e.target.value })}
                className={field}
              />
            </label>
            <label className="grid gap-1 text-xs font-medium text-zinc-600">
              Upcoming deliverables (one line)
              <input
                value={project.deliverables}
                maxLength={90}
                onChange={(e) => updateProject(project.id, { deliverables: e.target.value })}
                className={field}
              />
            </label>

            <section className="space-y-1.5">
              <SectionTitle>Deliverables</SectionTitle>
              <ul className="list-disc space-y-1 pl-5 text-zinc-700">
                {project.deliverableItems.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </section>

            {risks.length > 0 ? (
              <section className="space-y-1.5">
                <SectionTitle>Risks & mitigations</SectionTitle>
                <ul className="space-y-1.5">
                  {risks.map((r) => (
                    <li key={r.id} className="rounded-lg bg-zinc-50 px-3 py-2">
                      <p className="text-zinc-800">{r.risk}</p>
                      <p className="text-zinc-600">→ {r.mitigation}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {decisions.length > 0 ? (
              <section className="space-y-1.5">
                <SectionTitle>BoD decisions</SectionTitle>
                <ul className="space-y-1.5">
                  {decisions.map((d) => (
                    <li key={d.id} className="rounded-lg border border-sun-dark bg-sun/15 px-3 py-2">
                      <p className="font-medium text-zinc-900">{d.question}</p>
                      <p className="text-xs text-zinc-600">
                        {d.resolution ? `Decided: ${d.resolution}` : `${d.options[0]} or ${d.options[1]}`}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {deps.length > 0 ? (
              <section className="space-y-1.5">
                <SectionTitle>Cross-TF dependencies</SectionTitle>
                <ul className="space-y-1.5">
                  {deps.map((d) => {
                    const l = dependencyLabel(state, d)
                    return (
                      <li key={d.id} className="rounded-lg bg-zinc-50 px-3 py-2 text-zinc-700">
                        TF {d.askingTf} / {l.asking} needs {d.need} from TF {d.providingTf} / {l.providing} by{" "}
                        {formatShortDate(d.by)}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ) : null}
          </div>
        </div>
      ) : null}
    </Dialog>
  )
}

/* ------------------------------------------------------------------ */
/* Workspace                                                           */
/* ------------------------------------------------------------------ */

export type FocusRequest = { projectId: string; nonce: number } | null

export default function Workspace({
  state,
  filter,
  onFilterChange,
  expanded,
  onToggleExpanded,
  onOpenProject,
  focusRequest,
}: {
  state: DemoState
  filter: TfFilter
  onFilterChange: (value: TfFilter) => void
  expanded: Set<string>
  onToggleExpanded: (projectId: string) => void
  onOpenProject: (projectId: string) => void
  focusRequest: FocusRequest
}) {
  const [drawerId, setDrawerId] = useState<string | null>(null)
  const panelId = "tf-panel"

  useEffect(() => {
    if (!focusRequest) return
    const frame = window.requestAnimationFrame(() => {
      const el = document.getElementById(`project-${focusRequest.projectId}`)
      el?.scrollIntoView({ behavior: "smooth", block: "start" })
      document.getElementById(`project-title-${focusRequest.projectId}`)?.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [focusRequest])

  const groups = filter === "All" ? TF_IDS : [filter]

  return (
    <div className="mx-auto grid w-full max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-4 px-3 py-4 sm:px-6 sm:py-6">
      <LaunchStrip state={state} onOpenProject={onOpenProject} />
      <TaskForceTabs state={state} value={filter} onChange={onFilterChange} panelId={panelId} />

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`tf-tab-${filter}`}
        className="grid grid-cols-[minmax(0,1fr)] gap-6"
      >
        {groups.map((tfId) => {
          const tf = findTaskForce(state, tfId)
          const projects = state.projects.filter((p) => p.tfId === tfId)
          return (
            <section key={tfId} aria-label={`Task Force ${tfId}: ${tf.name}`} className="grid grid-cols-[minmax(0,1fr)] gap-3">
              {filter === "All" ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
                  <TfBadge id={tfId} />
                  <h2 className="font-display text-base font-semibold text-plum">
                    Task Force {tfId}: {tf.name}
                  </h2>
                  <span className="text-xs text-zinc-500">Accountable: {tf.accountable}</span>
                </div>
              ) : (
                <TaskForceBar state={state} tfId={tfId} />
              )}
              <div
                aria-hidden
                className="hidden gap-x-4 px-4 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase lg:grid lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,2.2fr)]"
              >
                <span>Project</span>
                <span>Lead / Owner</span>
                <span>Stage · Health</span>
                <span>Start · Orig → Current</span>
                <span>Latest status · Upcoming</span>
              </div>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
                {projects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    expanded={expanded.has(project.id)}
                    highlighted={focusRequest?.projectId === project.id}
                    showTf={false}
                    onToggle={() => onToggleExpanded(project.id)}
                    onDetails={() => setDrawerId(project.id)}
                  />
                ))}
              </ul>
            </section>
          )
        })}
      </div>

      <ProjectDrawer state={state} projectId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  )
}
