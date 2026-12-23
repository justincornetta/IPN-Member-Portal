"use client"

import { CheckIcon, ChevronDownIcon, XMarkIcon } from "@heroicons/react/16/solid"
import { DEFAULT_STATUSES, PROJECT_STATUSES, SOT, TASK_FORCES, TASK_STATUSES, TEAMS } from "@/lib/project-tracker-preview/model"
import { plural } from "@/lib/project-tracker-preview/format"
import { directorsOf, personById, personOrDefault } from "@/lib/project-tracker-preview/seed"
import { hiddenByFilters, scopeProjects, scopeTasks, SOON_DAYS, summarize } from "@/lib/project-tracker-preview/selectors"
import { setUi, useToday, useTracker, useViewer } from "@/lib/project-tracker-preview/store"
import type { TaskForce, Team } from "@/lib/project-tracker-preview/types"
import { DEFAULT_UI, isGroupedView, sortsFor, viewsFor, type SortId, type UiState, type ViewId } from "@/lib/project-tracker-preview/ui-state"
import { HealthBar, HealthInfo, HealthLegend } from "./health"
import { changeTaskForce, goToDecisions } from "./navigate"
import { DirectorNote, OwnerOptions, SelectBox } from "./ui"

/** Puts Team, Owner, and status filters back to their defaults. The task force stays. */
export const clearFilters = () => setUi({ team: null, owner: null, statuses: DEFAULT_UI.statuses, taskStatuses: DEFAULT_UI.taskStatuses })

export function LensPicker({ ui, heading }: { ui: UiState; heading: boolean }) {
  const lenses: { name: TaskForce | null; label: string }[] = [{ name: null, label: "All Task Forces" }, ...TASK_FORCES.map((t) => ({ name: t.name, label: t.name }))]
  return (
    <div>
      <div role="group" aria-label="Task Force" className="hidden flex-wrap gap-1.5 md:flex">
        {lenses.map((lens) => {
          const on = lens.name === ui.taskForce
          return (
            <button key={lens.label} type="button" aria-pressed={on} onClick={() => changeTaskForce(lens.name)} className={`h-9 rounded-full border px-3.5 text-sm font-medium transition ${on ? "border-plum bg-plum text-white" : "border-zinc-300 bg-white text-zinc-700 hover:border-ipn hover:text-ipn"}`}>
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
      {heading && (
        <>
          <h1 className="mt-5 text-2xl font-semibold leading-tight text-plum sm:text-[28px]">{ui.taskForce ?? "All Task Forces"}</h1>
          <p className="mt-1 text-sm text-zinc-600">{ui.taskForce ? `Led by ${directorsOf(ui.taskForce).join(" and ")}` : "Every IPN project and task, from Notion"}</p>
        </>
      )}
    </div>
  )
}

export function ViewTabs({ ui }: { ui: UiState }) {
  const views = viewsFor(ui.taskForce)
  return (
    <nav aria-label="Views">
      <div className="hidden flex-wrap gap-x-1 border-b border-zinc-200 lg:flex">
        {views.map((v) => {
          const on = v.id === ui.view
          return (
            <button key={v.id} type="button" aria-current={on ? "page" : undefined} onClick={() => setUi({ view: v.id })} className={`-mb-px h-10 whitespace-nowrap border-b-2 px-2.5 text-sm font-medium transition ${on ? "border-ipn text-ipn" : "border-transparent text-zinc-600 hover:text-plum"}`}>
              {v.label}
            </button>
          )
        })}
      </div>
      <label className="block lg:hidden">
        <span className="mb-1 block text-[13px] font-medium text-zinc-700">View</span>
        <SelectBox value={ui.view} onChange={(event) => setUi({ view: event.target.value as ViewId })} className="h-11 font-medium">
          {views.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </SelectBox>
      </label>
    </nav>
  )
}

export function Summary({ ui }: { ui: UiState }) {
  const state = useTracker()
  const today = useToday()
  const s = summarize(state, scopeProjects(state.projects, ui), scopeTasks(state.tasks, ui), today)
  const filters = [ui.team, ui.owner && (ui.owner === "none" ? "Unassigned" : personById(ui.owner)?.name)].filter(Boolean)
  const slipNote = s.slipped.length ? `of ${plural(s.open.length, "open project")}` : "Every target is on plan"
  const cell = "flex min-w-0 flex-col justify-start p-4 text-left"
  const button = `${cell} transition hover:bg-ipn-light/60`
  const number = "font-display text-2xl font-semibold leading-none tabular-nums text-plum"
  const label = "mb-2 text-[13px] font-medium text-zinc-700"
  const sub = "mt-1.5 text-[13px] text-zinc-600"

  return (
    <section aria-label="Summary">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 *:bg-white lg:grid-cols-[1.7fr_repeat(4,1fr)]">
        <div className={`${cell} col-span-2 lg:col-span-1`}>
          <p className={`${label} flex items-center gap-1`}>
            Open projects by Health
            <HealthInfo />
          </p>
          <p className="mb-3 flex items-baseline gap-2">
            <span className={number}>{s.open.length}</span>
            <span className="min-w-0 truncate text-[13px] text-zinc-600">{s.active} active{filters.length > 0 && `, filtered to ${filters.join(", ")}`}</span>
          </p>
          <HealthBar projects={s.open} counts />
        </div>
        <button type="button" className={button} onClick={goToDecisions}>
          <span className={label}>BoD decisions needed</span>
          <span className={number}>{s.decisions}</span>
          <span className={sub}>Open the decisions page</span>
        </button>
        <button type="button" className={button} onClick={() => setUi({ view: "flagged" })}>
          <span className={label}>Flagged or blocked</span>
          <span className={number}>{s.flaggedProjects + s.flaggedTasks}</span>
          <span className={sub}>
            {plural(s.flaggedProjects, "project")}, {plural(s.flaggedTasks, "task")}
          </span>
        </button>
        <button type="button" className={button} onClick={() => setUi({ view: "status", records: "projects", sort: "slip" })}>
          <span className={label}>Targets slipped</span>
          <span className={number}>{s.slipped.length}</span>
          <span className={sub}>{slipNote}</span>
        </button>
        <button type="button" className={button} onClick={() => setUi({ view: "status", records: "tasks", sort: "target" })}>
          <span className={label}>Tasks due soon</span>
          <span className={number}>{s.dueSoon}</span>
          <span className={sub}>{s.overdue ? `${s.overdue} overdue` : `Next ${SOON_DAYS} days`}</span>
        </button>
      </div>
      <HealthLegend className="mt-2.5" />
    </section>
  )
}

function StatusToggles<T extends string>({ names, on, counts, onChange }: { names: T[]; on: T[]; counts: (name: T) => number; onChange: (next: T[]) => void }) {
  return (
    <div role="group" aria-label="Show statuses" className="flex flex-wrap gap-1">
      {names.map((name) => {
        const active = on.includes(name)
        return (
          <button
            key={name}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(names.filter((n) => (n === name ? !active : on.includes(n))))}
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-2 text-[13px] font-medium transition ${active ? "border-ipn-rule bg-ipn-soft text-ipn-dark hover:border-ipn" : "border-zinc-300 bg-white text-zinc-600 hover:border-ipn hover:text-ipn"}`}
          >
            {active ? <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" /> : <span aria-hidden="true" className="mx-0.5 h-2.5 w-2.5 rounded-full border border-zinc-400" />}
            {name}
            <span className="tabular-nums opacity-75">{counts(name)}</span>
          </button>
        )
      })}
    </div>
  )
}

function FilterChip({ label, value, display, onChange, children }: { label: string; value: string; display: string | null; onChange: (value: string) => void; children: React.ReactNode }) {
  return (
    <span className={`inline-flex h-8 max-w-full items-center rounded-full border text-[13px] font-medium ${display ? "border-ipn bg-ipn text-white" : "border-zinc-300 bg-white text-zinc-700 hover:border-ipn"}`}>
      <span className="relative inline-flex h-full min-w-0 items-center gap-1 rounded-full pl-3 pr-2 has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-ipn has-[select:focus-visible]:ring-offset-2">
        <span className="truncate">{display ? `${label}: ${display}` : label}</span>
        <ChevronDownIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <select aria-label={`Filter by ${label.toLowerCase()}`} value={value} onChange={(event) => onChange(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-zinc-900 opacity-0">
          {children}
        </select>
      </span>
      {display && (
        <button type="button" aria-label={`Clear ${label.toLowerCase()} filter`} onClick={() => onChange("")} className="mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-white/20">
          <XMarkIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </span>
  )
}

export function FilterBar({ ui }: { ui: UiState }) {
  const { projects, tasks } = useTracker()
  const viewer = useViewer()
  const grouped = isGroupedView(ui.view)
  const personal = ui.view === "my-work"
  const showTasks = grouped && ui.records === "tasks"
  const scopedProjects = scopeProjects(projects, personal ? { taskForce: ui.taskForce, team: null, owner: personOrDefault(ui.person, viewer).id } : ui)
  const scopedTasks = scopeTasks(tasks, ui)
  const isDefault = ui.statuses.join() === DEFAULT_STATUSES.join()
  const ownerLabel = ui.owner === "none" ? "Unassigned" : (personById(ui.owner)?.name ?? null)
  const canRank = ui.taskForce === SOT && !showTasks && grouped
  const { total, hidden } = hiddenByFilters(projects, tasks, ui)

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      {grouped && ui.view !== "sot-priority" && (
        <div role="group" aria-label="Show projects or tasks" className="flex rounded-lg bg-zinc-200/70 p-0.5">
          {(["projects", "tasks"] as const).map((r) => (
            <button key={r} type="button" aria-pressed={ui.records === r} onClick={() => setUi({ records: r })} className={`h-8 rounded-md px-3 text-[13px] font-semibold capitalize transition ${ui.records === r ? "bg-white text-plum shadow-sm" : "text-zinc-600 hover:text-plum"}`}>
              {r}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {showTasks ? (
          <StatusToggles names={TASK_STATUSES.map((s) => s.name)} on={ui.taskStatuses} counts={(n) => scopedTasks.filter((t) => t.status === n).length} onChange={(taskStatuses) => setUi({ taskStatuses })} />
        ) : (
          <StatusToggles names={PROJECT_STATUSES.map((s) => s.name)} on={ui.statuses} counts={(n) => scopedProjects.filter((p) => p.status === n).length} onChange={(statuses) => setUi({ statuses })} />
        )}
        {!showTasks && !isDefault && (
          <button type="button" onClick={() => setUi({ statuses: DEFAULT_STATUSES })} className="rounded px-1 text-[13px] font-medium text-ipn hover:underline">
            Reset
          </button>
        )}
      </div>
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
                <select value={showTasks && !["priority", "target", "updated", "name"].includes(ui.sort) ? "priority" : ui.sort} onChange={(event) => setUi({ sort: event.target.value as SortId })} className="h-8 appearance-none rounded-full border border-zinc-300 bg-white pl-3 pr-7 text-[13px] font-medium text-zinc-700 outline-none hover:border-ipn focus-visible:ring-2 focus-visible:ring-ipn">
                  {sortsFor(ui.taskForce)
                    .filter((s) => !showTasks || ["priority", "target", "updated", "name"].includes(s.id))
                    .map((s) => (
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
      {canRank && (
        <div className="flex basis-full flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-zinc-700">
          <button type="button" role="switch" aria-checked={ui.sort === "rank"} onClick={() => setUi({ sort: ui.sort === "rank" ? "priority" : "rank" })} className="inline-flex items-center gap-2 rounded-full font-semibold text-plum">
            <span aria-hidden="true" className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${ui.sort === "rank" ? "bg-ipn" : "bg-zinc-400"}`}>
              <span className={`h-4 w-4 rounded-full bg-white transition ${ui.sort === "rank" ? "translate-x-4" : ""}`} />
            </span>
            Rank sort
          </button>
          {ui.sort === "rank" ? (
            <span>
              <span className="hidden lg:inline">Drag a row or use</span>
              <span className="lg:hidden">Use</span> the arrows to set Queue Rank. Each SOT Priority has its own queue.
            </span>
          ) : (
            <span>Turn on to put the SOT queue in order.</span>
          )}
          {ui.sort === "rank" && <DirectorNote className="basis-full">Anyone can change the queue in this prototype. Role permissions start once Notion and portal sign-in are connected.</DirectorNote>}
        </div>
      )}
      {!personal && hidden > 0 && (
        <p role="status" className="flex basis-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg bg-ipn-soft px-3 py-2 text-[13px] text-ipn-dark">
          <span>
            Filters are hiding {hidden} of {plural(total, showTasks ? "task" : "project")} in {ui.taskForce ?? "All Task Forces"}.
          </span>
          <button type="button" onClick={clearFilters} className="rounded font-semibold underline underline-offset-4 hover:text-plum">
            Clear filters
          </button>
        </p>
      )}
    </div>
  )
}
