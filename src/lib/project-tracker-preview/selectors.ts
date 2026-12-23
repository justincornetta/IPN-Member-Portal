import { daysBetween, slipDays } from "./format.ts"
import { DEFAULT_STATUSES, FLAGS, HEALTHS, isOpen, PRIORITIES, PROJECT_STATUSES, SOT_PRIORITIES, TASK_FORCES, TASK_STATUSES, TEAMS } from "./model.ts"
import { laneOrder } from "./notion-patch.ts"
import { compareRank } from "./queue.ts"
import { personName } from "./seed.ts"
import { openDecisions, signalsFor } from "./signals.ts"
import type { Project, Task, TaskForce, TrackerState } from "./types.ts"
import { isGroupedView, type SortId, type UiState, type ViewId } from "./ui-state.ts"

type Scope = Pick<UiState, "taskForce" | "team" | "owner">
const ownerMatches = (ownerId: string | null, filter: string | null) => filter === null || (filter === "none" ? ownerId === null : ownerId === filter)

export const scopeProjects = (projects: Project[], scope: Scope) =>
  projects.filter((p) => (!scope.taskForce || p.taskForce === scope.taskForce) && (!scope.team || p.team === scope.team) && ownerMatches(p.ownerId, scope.owner))

export const scopeTasks = (tasks: Task[], scope: Scope) =>
  tasks.filter((t) => (!scope.taskForce || t.taskForce === scope.taskForce) && (!scope.team || t.teams.includes(scope.team)) && ownerMatches(t.ownerId, scope.owner))

/* Blanks sort last everywhere. */
const position = (order: string[], value: string | null) => (value === null ? order.length : order.indexOf(value))
const dateOrder = (a: string | null, b: string | null) => (a ?? "9999").localeCompare(b ?? "9999")
const WORST_FIRST = ["Red", "Yellow", "Green"]

const PROJECT_SORTS: Record<SortId, (a: Project, b: Project) => number> = {
  priority: (a, b) => position(PRIORITIES, a.priority) - position(PRIORITIES, b.priority),
  target: (a, b) => dateOrder(a.targetDate, b.targetDate),
  health: (a, b) => position(WORST_FIRST, a.health) - position(WORST_FIRST, b.health),
  slip: (a, b) => slipDays(b) - slipDays(a),
  updated: (a, b) => b.lastUpdated.localeCompare(a.lastUpdated),
  name: () => 0,
  rank: (a, b) => compareRank(a, b) || laneOrder(a.sotPriority) - laneOrder(b.sotPriority),
}

export const sortProjects = (projects: Project[], sort: SortId) =>
  [...projects].sort((a, b) => PROJECT_SORTS[sort](a, b) || dateOrder(a.targetDate, b.targetDate) || a.name.localeCompare(b.name))

export function sortTasks(tasks: Task[], sort: SortId) {
  const compare = (a: Task, b: Task) => {
    if (sort === "target") return dateOrder(a.dueDate, b.dueDate)
    if (sort === "updated") return b.lastUpdated.localeCompare(a.lastUpdated)
    if (sort === "name") return 0
    return position(PRIORITIES, a.priority) - position(PRIORITIES, b.priority)
  }
  return [...tasks].sort((a, b) => compare(a, b) || dateOrder(a.dueDate, b.dueDate) || a.name.localeCompare(b.name))
}

export type Group<T> = { key: string; label: string; hint?: string; items: T[] }

function byOwner<T extends { ownerId: string | null }>(items: T[]): Group<T>[] {
  const ids = [...new Set(items.map((item) => item.ownerId))]
  return ids
    .map((id) => ({ key: id ?? "none", label: personName(id), items: items.filter((item) => item.ownerId === id) }))
    .sort((a, b) => Number(a.key === "none") - Number(b.key === "none") || a.label.localeCompare(b.label))
}

const nonEmpty = <T,>(groups: Group<T>[]) => groups.filter((g) => g.items.length > 0)

export function groupProjects(projects: Project[], view: ViewId, statuses: UiState["statuses"]): Group<Project>[] {
  switch (view) {
    case "owner":
      return byOwner(projects)
    case "sot-priority": {
      const lanes: Group<Project>[] = SOT_PRIORITIES.map((p) => ({ key: p.name, label: p.name, hint: p.meaning, items: projects.filter((x) => x.sotPriority === p.name) }))
      const rest = projects.filter((x) => x.sotPriority === null)
      return rest.length ? [...lanes, { key: "none", label: "No SOT Priority", hint: "Pick one so it joins the right queue.", items: rest }] : lanes
    }
    case "task-force":
      return nonEmpty(TASK_FORCES.map((t) => ({ key: t.name, label: t.name, items: projects.filter((p) => p.taskForce === t.name) })))
    case "team":
      return nonEmpty(TEAMS.map((t) => ({ key: t.name, label: t.name, items: projects.filter((p) => p.team === t.name) })))
    default:
      return PROJECT_STATUSES.filter((s) => statuses.includes(s.name)).map((s) => ({ key: s.name, label: s.name, hint: s.meaning, items: projects.filter((p) => p.status === s.name) }))
  }
}

export function groupTasks(tasks: Task[], view: ViewId, statuses: UiState["taskStatuses"]): Group<Task>[] {
  switch (view) {
    case "owner":
      return byOwner(tasks)
    case "task-force":
      return nonEmpty(TASK_FORCES.map((t) => ({ key: t.name, label: t.name, items: tasks.filter((x) => x.taskForce === t.name) })))
    case "team": {
      const groups: Group<Task>[] = TEAMS.map((t) => ({ key: t.name, label: t.name, items: tasks.filter((x) => x.teams.includes(t.name)) }))
      return nonEmpty([...groups, { key: "none", label: "No team", items: tasks.filter((x) => !x.teams.length) }])
    }
    default:
      return TASK_STATUSES.filter((s) => statuses.includes(s.name)).map((s) => ({ key: s.name, label: s.name, hint: s.meaning, items: tasks.filter((x) => x.status === s.name) }))
  }
}

export const needsAttention = (state: TrackerState, p: Project) => isOpen(p.status) && (signalsFor(state, p).length > 0 || p.health === "Red")
export const taskNeedsAttention = (t: Task) => t.status !== "Done" && (t.flag !== null || t.status === "Blocked")

/** A project shows under every flag that is true of it, so each group's count matches the overview and the rollup. */
export function groupFlagged(state: TrackerState, projects: Project[]): Group<Project>[] {
  const groups: Group<Project>[] = FLAGS.map((f) => ({ key: f.name, label: f.name, hint: f.meaning, items: projects.filter((p) => signalsFor(state, p).includes(f.name)) }))
  return nonEmpty([...groups, { key: "Red", label: "Red health, no flag", hint: HEALTHS[2].meaning, items: projects.filter((p) => p.health === "Red" && !signalsFor(state, p).length) }])
}

export function groupByProject(tasks: Task[], projects: Project[]): Group<Task>[] {
  const linked = projects.map((p) => ({ key: p.id, label: p.name, items: tasks.filter((t) => t.projectIds.includes(p.id)) }))
  return nonEmpty([...linked, { key: "none", label: "No project", items: tasks.filter((t) => !t.projectIds.length) }])
}

export function healthCounts(projects: Project[]) {
  const count = (health: Project["health"]) => projects.filter((p) => p.health === health).length
  return { Green: count("Green"), Yellow: count("Yellow"), Red: count("Red"), none: count(null) }
}

/** Statuses that should be on screen when nothing is filtered: the default five, plus any the viewer turned on. */
export const withDefaults = (statuses: UiState["statuses"]) => PROJECT_STATUSES.map((s) => s.name).filter((name) => DEFAULT_STATUSES.includes(name) || statuses.includes(name))

/** How many records of this task force the Team, Owner, and status filters are hiding. */
export function hiddenByFilters(projects: Project[], tasks: Task[], ui: UiState) {
  const lens = { taskForce: ui.taskForce, team: null, owner: null }
  if (isGroupedView(ui.view) && ui.records === "tasks") {
    const total = scopeTasks(tasks, lens).length
    return { total, hidden: total - scopeTasks(tasks, ui).filter((t) => ui.taskStatuses.includes(t.status)).length }
  }
  const statuses = withDefaults(ui.statuses)
  const total = scopeProjects(projects, lens).filter((p) => statuses.includes(p.status)).length
  return { total, hidden: total - scopeProjects(projects, ui).filter((p) => ui.statuses.includes(p.status)).length }
}

/** Which of the Team and Owner chips would match nothing after switching task force. Uses the records and statuses on screen. */
export function staleFilters(projects: Project[], tasks: Task[], ui: UiState, taskForce: TaskForce | null): ("team" | "owner")[] {
  const showingTasks = isGroupedView(ui.view) && ui.records === "tasks"
  const matches = (scope: Scope) =>
    showingTasks ? scopeTasks(tasks, scope).some((t) => ui.taskStatuses.includes(t.status)) : scopeProjects(projects, scope).some((p) => ui.statuses.includes(p.status))
  const alone = { taskForce, team: null, owner: null }
  return (["team", "owner"] as const).filter((key) => ui[key] !== null && !matches({ ...alone, [key]: ui[key] }))
}

export const SOON_DAYS = 14

export function summarize(state: TrackerState, projects: Project[], tasks: Task[], today: string) {
  const open = projects.filter((p) => isOpen(p.status))
  const due = tasks.filter((t) => t.status !== "Done" && t.dueDate && daysBetween(today, t.dueDate) <= SOON_DAYS)
  return {
    open,
    active: open.filter((p) => p.status === "Active").length,
    health: healthCounts(open),
    flaggedProjects: open.filter((p) => needsAttention(state, p)).length,
    flaggedTasks: tasks.filter(taskNeedsAttention).length,
    decisions: openDecisions(state.decisions, open).length,
    slipped: open.filter((p) => slipDays(p) > 0),
    dueSoon: due.length,
    overdue: due.filter((t) => t.dueDate! < today).length,
  }
}
