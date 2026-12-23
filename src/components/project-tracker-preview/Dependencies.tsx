"use client"

import { ExclamationTriangleIcon } from "@heroicons/react/16/solid"
import { formatDate, plural } from "@/lib/project-tracker-preview/format"
import { nameWithTaskForce, taskForceShort, teamShort } from "@/lib/project-tracker-preview/model"
import type { Dependency } from "@/lib/project-tracker-preview/signals"
import { setUi } from "@/lib/project-tracker-preview/store"
import type { Project } from "@/lib/project-tracker-preview/types"

export function ProjectButton({ project, className = "" }: { project: Project; className?: string }) {
  return (
    <button type="button" onClick={() => setUi({ open: { kind: "project", id: project.id } })} className={`rounded text-left font-medium text-plum underline decoration-zinc-300 underline-offset-4 hover:text-ipn hover:decoration-ipn ${className}`}>
      {project.name}
    </button>
  )
}

/** The project someone waits on is due after they need it. */
export function ConflictBadge({ lateDays }: { lateDays: number }) {
  return (
    <span title="The project being waited on is due after the date it is needed. Part of the work may still arrive sooner, so check with its owner." className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-rose-700 px-1.5 py-0.5 text-xs font-semibold text-white">
      <ExclamationTriangleIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Date Conflict: {plural(lateDays, "day")} late
    </span>
  )
}

function Upstream({ dependency: d }: { dependency: Dependency }) {
  if (d.upstream) {
    return (
      <>
        <span className="block text-xs text-zinc-500">From, {taskForceShort(d.upstream.taskForce)}</span>
        <ProjectButton project={d.upstream} />
      </>
    )
  }
  return (
    <>
      <span className="block text-xs text-zinc-500">From</span>
      <span className="font-medium text-zinc-900">{d.team ? `${teamShort(d.team)} team` : "Not named yet"}</span>
    </>
  )
}

export function DependencyList({ dependencies }: { dependencies: Dependency[] }) {
  return (
    <ul className="divide-y divide-zinc-200">
      {dependencies.map((d) => (
        <li key={d.key} data-conflict={d.lateDays > 0 || undefined} className="grid gap-x-4 gap-y-1 py-2 text-sm leading-snug first:pt-0 last:pb-0 md:grid-cols-[1fr_1fr_1fr_12.5rem] md:items-start">
          <div className="min-w-0">
            <span className="block text-xs text-zinc-500">Waiting, {taskForceShort(d.waiting.taskForce)}</span>
            <ProjectButton project={d.waiting} />
          </div>
          <p className="min-w-0 text-zinc-800">
            <span className="block text-xs text-zinc-500">Needs</span>
            {d.need}
          </p>
          <div className="min-w-0">
            <Upstream dependency={d} />
          </div>
          <div className="min-w-0 tabular-nums">
            {d.neededBy && (
              <p className="text-[13px] text-zinc-700">
                Needed <span className="font-semibold text-plum">{formatDate(d.neededBy, false)}</span>
                {d.upstream?.targetDate && (
                  <>
                    , due <span className={d.lateDays ? "font-semibold text-rose-700" : "font-semibold text-plum"}>{formatDate(d.upstream.targetDate, false)}</span>
                  </>
                )}
                {d.upstream && !d.upstream.targetDate && ", no target set"}
              </p>
            )}
            {d.lateDays > 0 && (
              <p className="mt-0.5">
                <ConflictBadge lateDays={d.lateDays} />
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Warns, before or after a save, that a target date lands later than someone needs it. */
export function MoveWarning({ conflicts }: { conflicts: Dependency[] }) {
  if (!conflicts.length) return null
  return (
    <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] leading-snug text-rose-900">
      <p className="flex items-center gap-1 font-semibold">
        <ExclamationTriangleIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Date Conflict
      </p>
      {conflicts.map((d) => (
        <p key={d.key} className="mt-0.5">
          {nameWithTaskForce(d.waiting)} needs it by {formatDate(d.neededBy, false)}. This date is {plural(d.lateDays, "day")} later.
        </p>
      ))}
    </div>
  )
}
