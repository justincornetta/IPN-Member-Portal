"use client"

import type { ReactNode } from "react"
import { formatDate, plural } from "@/lib/project-tracker-preview/format"
import { nameWithTaskForce, teamShort } from "@/lib/project-tracker-preview/model"
import type { Dependency } from "@/lib/project-tracker-preview/signals"
import { setUi } from "@/lib/project-tracker-preview/store"
import type { Project } from "@/lib/project-tracker-preview/types"

/** Opens a project. `withTaskForce` adds the task force when the name does not already say it. */
export function ProjectButton({ project, withTaskForce = false }: { project: Project; withTaskForce?: boolean }) {
  return (
    <button type="button" onClick={() => setUi({ open: { kind: "project", id: project.id } })} className="rounded text-left font-medium text-plum underline decoration-zinc-300 underline-offset-4 hover:text-ipn hover:decoration-ipn">
      {withTaskForce ? nameWithTaskForce(project) : project.name}
    </button>
  )
}

/** The project someone waits on is due after they need it. */
export function ConflictBadge({ lateDays }: { lateDays: number }) {
  return (
    <span title="Date conflict: this is due after it is needed. Part of the work may arrive sooner, so check with its owner." className="whitespace-nowrap rounded bg-rose-100 px-1.5 py-0.5 text-xs font-medium text-rose-900">
      {plural(lateDays, "day")} late
    </span>
  )
}

const COLUMNS = "md:grid-cols-[1.1fr_1fr_1.1fr_4.5rem_6rem]"

/** One value. Its label shows on phones, where there is no header row. */
const Cell = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] md:block">
    <span className="text-[13px] text-zinc-600 md:sr-only">{label}</span>
    <div className="min-w-0">{children}</div>
  </div>
)

export function DependencyList({ dependencies }: { dependencies: Dependency[] }) {
  return (
    <>
      <div aria-hidden="true" className={`hidden gap-x-4 pb-1.5 text-xs text-zinc-600 md:grid ${COLUMNS}`}>
        <span>Waiting</span>
        <span>Needs</span>
        <span>From</span>
        <span>Needed by</span>
        <span>Due</span>
      </div>
      <ul className="divide-y divide-zinc-200">
        {dependencies.map((d) => (
          <li key={d.key} data-conflict={d.lateDays > 0 || undefined} className={`grid gap-x-4 gap-y-1 py-2.5 text-sm leading-snug ${COLUMNS}`}>
            <Cell label="Waiting">
              <ProjectButton project={d.waiting} withTaskForce />
            </Cell>
            <Cell label="Needs">{d.need}</Cell>
            <Cell label="From">{d.upstream ? <ProjectButton project={d.upstream} withTaskForce /> : d.team ? `${teamShort(d.team)} team` : "Not named yet"}</Cell>
            <Cell label="Needed by">
              <span className="tabular-nums">{d.neededBy ? formatDate(d.neededBy, false) : "No date"}</span>
            </Cell>
            <Cell label="Due">
              {d.upstream && (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                  {d.upstream.targetDate ? formatDate(d.upstream.targetDate, false) : "No date"}
                  {d.lateDays > 0 && <ConflictBadge lateDays={d.lateDays} />}
                </span>
              )}
            </Cell>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Warns, before or after a save, that a target date lands later than someone needs it. */
export function MoveWarning({ conflicts }: { conflicts: Dependency[] }) {
  if (!conflicts.length) return null
  return (
    <div className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-[13px] leading-snug text-rose-900">
      <p className="font-semibold">Date conflict</p>
      {conflicts.map((d) => (
        <p key={d.key} className="mt-0.5">
          {nameWithTaskForce(d.waiting)} needs it by {formatDate(d.neededBy, false)}. This date is {plural(d.lateDays, "day")} later.
        </p>
      ))}
    </div>
  )
}
