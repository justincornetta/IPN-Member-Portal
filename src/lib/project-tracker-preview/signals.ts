import { daysBetween } from "./format.ts"
import { FLAGS, isOpen } from "./model.ts"
import { notesFor } from "./seed.ts"
import type { Decision, Flag, Project, Team, TrackerState } from "./types.ts"

/*
  One place decides which projects need a decision and which are waiting. The
  overview, Flagged and Blocked, the rollup, and BoD Present Mode all read it, so
  their numbers cannot drift apart.

  Notion holds one Flag per project, but a project can need a decision and wait
  on another project at the same time. The flag, the open decisions, and the
  dependency rows are kept in step by the rules in edits.ts.
*/
type Waits = Pick<TrackerState, "projects" | "settledDependencies">
type Signals = Waits & Pick<TrackerState, "decisions">

export const isDecisionOpen = (d: Decision) => d.closed === null
export const openDecisionsOn = (decisions: Decision[], projectId: string) => decisions.filter((d) => d.projectId === projectId && isDecisionOpen(d))

export type ProjectDecision = Decision & { project: Project }

const withProject = (projects: Project[], decisions: Decision[]): ProjectDecision[] =>
  decisions.flatMap((d) => {
    const project = projects.find((p) => p.id === d.projectId)
    return project ? [{ ...d, project }] : []
  })

/** Open decisions on open projects, soonest first. Undated ones go last. */
export const openDecisions = (decisions: Decision[], projects: Project[]) =>
  withProject(projects, decisions.filter(isDecisionOpen))
    .filter((d) => isOpen(d.project.status))
    .sort((a, b) => (a.neededBy ?? "9999").localeCompare(b.neededBy ?? "9999"))

/** Newest first. */
export const resolvedDecisions = (decisions: Decision[], projects: Project[]) =>
  withProject(projects, decisions.filter((d) => !isDecisionOpen(d))).sort((a, b) => b.closed!.at.localeCompare(a.closed!.at))

export type Dependency = {
  key: string
  waiting: Project
  upstream: Project | null
  /** Set when the wait is on a team and no project covers it. */
  team: Team | null
  need: string
  neededBy: string | null
  crossTaskForce: boolean
  /** Days the upstream project's current target falls after the needed-by date. 0 when it fits. */
  lateDays: number
}

const lateDays = (neededBy: string, target: string | null) => (target ? Math.max(0, daysBetween(neededBy, target)) : 0)

/** Rows written in the brief. A row drops out when either side is finished. */
function rowsFor(projects: Project[], waiting: Project): Dependency[] {
  return (notesFor(waiting.id).dependsOn ?? []).flatMap((d): Dependency[] => {
    const row = { waiting, need: d.need, neededBy: d.neededBy }
    if (d.team) return [{ ...row, key: waiting.id + d.team, upstream: null, team: d.team, crossTaskForce: false, lateDays: 0 }]
    const upstream = projects.find((p) => p.id === d.projectId)
    if (!upstream || !isOpen(upstream.status)) return []
    return [{ ...row, key: waiting.id + upstream.id, upstream, team: null, crossTaskForce: waiting.taskForce !== upstream.taskForce, lateDays: lateDays(d.neededBy, upstream.targetDate) }]
  })
}

export function dependenciesOf({ projects, settledDependencies }: Waits, waiting: Project): Dependency[] {
  if (!isOpen(waiting.status) || settledDependencies.includes(waiting.id)) return []
  const rows = rowsFor(projects, waiting)
  if (rows.length || waiting.flag !== "Dependency") return rows
  /* Flagged by hand, or everything it named is finished. It still belongs in the rollup. */
  return [{ key: `${waiting.id}-flag`, waiting, upstream: null, team: null, need: "Not written down yet. Post an update that says what it is waiting for.", neededBy: null, crossTaskForce: false, lateDays: 0 }]
}

export const byUrgency = (a: Dependency, b: Dependency) =>
  Number(b.lateDays > 0) - Number(a.lateDays > 0) || (a.neededBy ?? "9999").localeCompare(b.neededBy ?? "9999")

/** Every wait across IPN. Date conflicts first, then soonest needed. */
export const allDependencies = (state: Waits) => state.projects.flatMap((p) => dependenciesOf(state, p)).sort(byUrgency)

/** Projects that need this one before `date`, with how late that date would be. Used to warn before a target moves. */
export const conflictsIfMoved = (state: Waits, upstreamId: string, date: string | null): Dependency[] =>
  allDependencies(state)
    .filter((d) => d.upstream?.id === upstreamId)
    .map((d) => ({ ...d, lateDays: d.neededBy ? lateDays(d.neededBy, date) : 0 }))
    .filter((d) => d.lateDays > 0)

/** Every flag that is true of an open project, in FLAGS order. Its own Flag field holds only one. */
export function signalsFor(state: Signals, project: Project): Flag[] {
  if (!isOpen(project.status)) return []
  const on: Record<Flag, boolean> = {
    "Decision Needed": openDecisionsOn(state.decisions, project.id).length > 0,
    Escalation: project.flag === "Escalation",
    Dependency: dependenciesOf(state, project).length > 0,
  }
  return FLAGS.map((f) => f.name).filter((name) => on[name] || project.flag === name)
}

/** What else happens when a project's Flag changes, in plain words. Null when nothing else does. */
export function flagSideEffect(state: Signals, project: Project, next: Flag | null): string | null {
  if (next === project.flag) return null
  const open = openDecisionsOn(state.decisions, project.id).length
  if (next === "Decision Needed" && !open) return "It is now listed under BoD Decisions Needed."
  if (project.flag === "Decision Needed" && open) return next === null ? "Its BoD decision is closed with no outcome recorded." : "Its BoD decision is still open."
  if (project.flag === "Dependency" && next === null && dependenciesOf(state, project).length) return "It is off the dependency rollup too."
  return null
}
