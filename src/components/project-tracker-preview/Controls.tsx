"use client"

import { CheckIcon, ChevronDownIcon, XMarkIcon } from "@heroicons/react/16/solid"
import { DEFAULT_STATUSES, PROJECT_STATUSES, TASK_FORCES, TASK_STATUSES, TEAMS } from "@/lib/project-tracker-preview/model"
import { plural } from "@/lib/project-tracker-preview/format"
import { personById, personOrDefault } from "@/lib/project-tracker-preview/seed"
import { hiddenByFilters, scopeProjects, scopeTasks, summarize } from "@/lib/project-tracker-preview/selectors"
import { setUi, useToday, useTracker, useViewer } from "@/lib/project-tracker-preview/store"
import type { TaskForce, Team } from "@/lib/project-tracker-preview/types"
import { DEFAULT_UI, isGroupedView, sortsFor, viewsFor, type SortId, type UiState, type ViewId } from "@/lib/project-tracker-preview/ui-state"
import { changeTaskForce, goToDecisions } from "./navigate"
import { OwnerOptions, SelectBox } from "./ui"

/** Puts Team, Owner, and status filters back to their defaults. The task force stays. */
export const clearFilters = () => setUi({ team: null, owner: null, statuses: DEFAULT_UI.statuses, taskStatuses: DEFAULT_UI.taskStatuses })

export function LensPicker({ ui }: { ui: UiState }) {
  const lenses: { name: TaskForce | null; label: string }[] = [{ name: null, label: "All Task Forces" }, ...TASK_FORCES.map((t) => ({ name: t.name, label: t.name }))]
  return (
    <div className="w-full md:w-auto">
      <div role="group" aria-label="Task Force" className="hidden flex-wrap gap-1.5 md:flex">
        {lenses.map((lens) => {
          const on = lens.name === ui.taskForce
          return (
            <button key={lens.label} type="button" aria-pressed={on} onClick={() => changeTaskForce(lens.name)} className={`h-9 rounded-full px-3.5 text-sm font-medium transition ${on ? "bg-plum text-white" : "bg-white text-zinc-700 hover:bg-ipn-soft hover:text-ipn"}`}>
              {lens.label}
            </button>
          )
        })}
      </div>
      <div className="md:hidden">
        <SelectBox aria-label="Task Force" value={ui.taskForce ?? ""} onChange={(event) => changeTaskForce((event.target.value || null) as TaskForce | null)} className="h-11 font-medium">
          {lenses.map((lens) => (
            <option key={lens.label} value={lens.name ?? ""}>
              {lens.label}
            </option>
          ))}
        </SelectBox>
      </div>
    </div>
  )
}

export function ViewTabs({ ui }: { ui: UiState }) {
  const views = viewsFor(ui.taskForce)
  return (
    <nav aria-label="Views">
      <div className="hidden flex-wrap gap-x-6 lg:flex">
        {views.map((v) => {
          const on = v.id === ui.view
          return (
            <button key={v.id} type="button" aria-current={on ? "page" : undefined} onClick={() => setUi({ view: v.id })} className={`h-10 whitespace-nowrap border-b-2 text-sm font-medium transition ${on ? "border-ipn text-ipn" : "border-transparent text-zinc-600 hover:text-plum"}`}>
              {v.label}
            </button>
          )
        })}
      </div>
      <div className="lg:hidden">
        <SelectBox aria-label="View" value={ui.view} onChange={(event) => setUi({ view: event.target.value as ViewId })} className="h-11 font-medium">
          {views.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </SelectBox>
      </div>
    </nav>
  )
}

/** Links to what needs action. Anything at zero is left out. */
export function Summary({ ui }: { ui: UiState }) {
  const state = useTracker()
  const today = useToday()
  const s = summarize(state, scopeProjects(state.projects, ui), scopeTasks(state.tasks, ui), today)
  const showTasks = () => setUi({ view: "status", records: "tasks", sort: "target" })
  const links = [
    { count: s.decisions, label: `${plural(s.decisions, "BoD decision")} needed`, go: goToDecisions },
    { count: s.slipped, label: `${plural(s.slipped, "target")} slipped`, go: () => setUi({ view: "status", records: "projects", sort: "slip" }) },
    s.overdue ? { count: s.overdue, label: `${plural(s.overdue, "task")} overdue`, go: showTasks } : { count: s.dueSoon, label: `${plural(s.dueSoon, "task")} due soon`, go: showTasks },
  ].filter((link) => link.count > 0)
  if (!links.length) return null

  return (
    <ul aria-label="Needs action" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
      {links.map((link) => (
        <li key={link.label}>
          <button type="button" onClick={link.go} className="rounded py-1 font-medium text-ipn underline decoration-ipn-rule underline-offset-4 hover:decoration-ipn">
            {link.label}
          </button>
        </li>
      ))}
    </ul>
  )
}

function StatusToggles<T extends string>({ names, on, onChange }: { names: T[]; on: T[]; onChange: (names: T[]) => void }) {
  return names.map((name) => {
    const active = on.includes(name)
    return (
      <button
        key={name}
        type="button"
        aria-pressed={active}
        onClick={() => onChange(active ? on.filter((n) => n !== name) : [...on, name])}
        className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[13px] font-medium transition ${active ? "bg-ipn-soft text-ipn-dark hover:bg-ipn-rule" : "bg-white text-zinc-600 hover:text-ipn"}`}
      >
        {active ? <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" /> : <span aria-hidden="true" className="mx-0.5 h-2.5 w-2.5 rounded-full border border-zinc-400" />}
        {name}
      </button>
    )
  })
}

function FilterChip({ label, value, display, onChange, children }: { label: string; value: string; display: string | null; onChange: (value: string) => void; children: React.ReactNode }) {
  return (
    <span className={`inline-flex h-8 max-w-full items-center rounded-full text-[13px] font-medium ${display ? "bg-ipn-soft text-ipn-dark" : "bg-white text-zinc-700 hover:text-ipn"}`}>
      <span className="relative inline-flex h-full min-w-0 items-center gap-1 rounded-full pl-3 pr-2 has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-ipn has-[select:focus-visible]:ring-offset-2">
        <span className="truncate">{display ? `${label}: ${display}` : label}</span>
        <ChevronDownIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <select aria-label={`Filter by ${label.toLowerCase()}`} value={value} onChange={(event) => onChange(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-zinc-900 opacity-0">
          {children}
        </select>
      </span>
      {display && (
        <button type="button" aria-label={`Clear ${label.toLowerCase()} filter`} onClick={() => onChange("")} className="mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-ipn-rule">
          <XMarkIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </span>
  )
}

const TASK_SORTS: SortId[] = ["priority", "target", "updated", "name"]

export function FilterBar({ ui }: { ui: UiState }) {
  const { projects, tasks } = useTracker()
  const viewer = useViewer()
  const grouped = isGroupedView(ui.view)
  const personal = ui.view === "my-work"
  const showTasks = grouped && ui.records === "tasks"
  const scopedProjects = scopeProjects(projects, personal ? { taskForce: ui.taskForce, team: null, owner: personOrDefault(ui.person, viewer).id } : ui)
  const scopedTasks = scopeTasks(tasks, ui)
  const ownerLabel = ui.owner === "none" ? "Unassigned" : (personById(ui.owner)?.name ?? null)
  const { total, hidden } = hiddenByFilters(projects, tasks, ui)
  const isFiltered = [ui.statuses.join() !== DEFAULT_STATUSES.join(), ui.taskStatuses.length < TASK_STATUSES.length && showTasks, !personal && (ui.team || ui.owner)].some(Boolean)
  /* A status with nothing in it is left out, unless someone turned it on themselves. */
  const projectStatuses = PROJECT_STATUSES.map((s) => s.name).filter((name) => scopedProjects.some((p) => p.status === name) || (ui.statuses.includes(name) && !DEFAULT_STATUSES.includes(name)))
  const taskStatuses = TASK_STATUSES.map((s) => s.name).filter((name) => scopedTasks.some((t) => t.status === name))
  const sorts = sortsFor(ui.taskForce).filter((s) => !showTasks || TASK_SORTS.includes(s.id))

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {grouped && ui.view !== "sot-priority" && (
        <div role="group" aria-label="Show projects or tasks" className="flex rounded-lg bg-zinc-200/70 p-0.5">
          {(["projects", "tasks"] as const).map((r) => (
            <button key={r} type="button" aria-pressed={ui.records === r} onClick={() => setUi({ records: r })} className={`h-7 rounded-md px-3 text-[13px] font-medium capitalize transition ${ui.records === r ? "bg-white text-plum" : "text-zinc-600 hover:text-plum"}`}>
              {r}
            </button>
          ))}
        </div>
      )}
      <div role="group" aria-label="Show statuses" className="flex flex-wrap items-center gap-1">
        {showTasks ? (
          <StatusToggles names={taskStatuses} on={ui.taskStatuses} onChange={(next) => setUi({ taskStatuses: TASK_STATUSES.map((s) => s.name).filter((name) => next.includes(name)) })} />
        ) : (
          <StatusToggles names={projectStatuses} on={ui.statuses} onChange={(next) => setUi({ statuses: PROJECT_STATUSES.map((s) => s.name).filter((name) => next.includes(name)) })} />
        )}
      </div>
      {isFiltered && (
        <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-zinc-600">
          {!personal && hidden > 0 && <span role="status">{hidden} of {plural(total, showTasks ? "task" : "project")} hidden</span>}
          <button type="button" onClick={clearFilters} className="rounded py-1 font-medium text-ipn hover:underline">
            Clear filters
          </button>
        </p>
      )}
      {!personal && (
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:ml-auto">
          <FilterChip label="Team" value={ui.team ?? ""} display={TEAMS.find((t) => t.name === ui.team)?.short ?? null} onChange={(v) => setUi({ team: (v || null) as Team | null })}>
            <option value="">Any team</option>
            {TEAMS.map((t) => (
              <option key={t.name}>{t.name}</option>
            ))}
          </FilterChip>
          <FilterChip label="Owner" value={ui.owner ?? ""} display={ownerLabel} onChange={(v) => setUi({ owner: v || null })}>
            <option value="">Any owner</option>
            <option value="none">Unassigned</option>
            <OwnerOptions withoutBlank />
          </FilterChip>
          {grouped && (
            <label className="inline-flex items-center gap-1.5 text-[13px] text-zinc-600">
              Sort
              <span className="relative inline-flex">
                <select value={sorts.some((s) => s.id === ui.sort) ? ui.sort : "priority"} onChange={(event) => setUi({ sort: event.target.value as SortId })} className="h-8 appearance-none rounded-full bg-white pl-3 pr-7 text-[13px] font-medium text-zinc-700 outline-none hover:text-ipn focus-visible:ring-2 focus-visible:ring-ipn">
                  {sorts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {showTasks && s.id === "target" ? "Due date" : s.label}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="pointer-events-none absolute right-2 top-2 h-4 w-4" aria-hidden="true" />
              </span>
            </label>
          )}
        </div>
      )}
    </div>
  )
}
