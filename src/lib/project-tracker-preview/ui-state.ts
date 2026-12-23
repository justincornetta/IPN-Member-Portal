import { DEFAULT_STATUSES, PROJECT_STATUSES, SOT, TASK_FORCES, TASK_STATUSES, TEAMS } from "./model.ts"
import type { ProjectStatus, TaskForce, TaskStatus, Team } from "./types.ts"

export const VIEWS = [
  { id: "status", label: "By Status" },
  { id: "owner", label: "By Owner" },
  { id: "sot-priority", label: "By SOT Priority" },
  { id: "task-force", label: "By Task Force" },
  { id: "team", label: "By Team" },
  { id: "flagged", label: "Flagged / Blocked" },
  { id: "my-work", label: "My Work" },
  { id: "board", label: "BoD Present Mode" },
  { id: "granola", label: "Granola to Slack" },
  { id: "guide", label: "Glossary / How to Use" },
] as const
export type ViewId = (typeof VIEWS)[number]["id"]

export const SORTS = [
  { id: "priority", label: "Priority" },
  { id: "target", label: "Target date" },
  { id: "health", label: "Health" },
  { id: "slip", label: "Biggest slip" },
  { id: "updated", label: "Last updated" },
  { id: "name", label: "Name" },
  { id: "rank", label: "Rank" },
] as const
export type SortId = (typeof SORTS)[number]["id"]

export type UiState = {
  view: ViewId
  taskForce: TaskForce | null
  team: Team | null
  /** A roster id, "none" for unassigned, or null for anyone. */
  owner: string | null
  records: "projects" | "tasks"
  statuses: ProjectStatus[]
  taskStatuses: TaskStatus[]
  sort: SortId
  person: string | null
  page: 1 | 2
  batch: string | null
  open: { kind: "project" | "task"; id: string } | null
}

export const DEFAULT_UI: UiState = {
  view: "status",
  taskForce: null,
  team: null,
  owner: null,
  records: "projects",
  statuses: DEFAULT_STATUSES,
  taskStatuses: TASK_STATUSES.map((s) => s.name),
  sort: "priority",
  person: null,
  page: 1,
  batch: null,
  open: null,
}

const GROUPED: ViewId[] = ["status", "owner", "sot-priority", "task-force", "team"]
export const isGroupedView = (view: ViewId) => GROUPED.includes(view)

/** By SOT Priority and Rank exist only while the task force is SOT. */
export const viewsFor = (taskForce: TaskForce | null) => VIEWS.filter((v) => v.id !== "sot-priority" || taskForce === SOT)
export const sortsFor = (taskForce: TaskForce | null) => SORTS.filter((s) => s.id !== "rank" || taskForce === SOT)

/** Every route into the UI state passes through here, so invalid pairs cannot exist. */
export function normalizeUi(ui: UiState): UiState {
  const next = { ...ui }
  if (!viewsFor(next.taskForce).some((v) => v.id === next.view)) next.view = "status"
  if (!sortsFor(next.taskForce).some((s) => s.id === next.sort)) next.sort = "priority"
  if (next.view === "sot-priority") next.records = "projects"
  return next
}

const code = (name: string) => name.toLowerCase().replace(/ /g, "-")

function readList<T extends string>(value: string | null, names: T[], fallback: T[]) {
  if (value === null) return fallback
  const wanted = value.split(",")
  return names.filter((name) => wanted.includes(code(name)))
}

export function parseUi(search: string): UiState {
  const q = new URLSearchParams(search)
  const pick = <T extends { id: string }>(items: readonly T[], id: string | null) => items.find((item) => item.id === id)?.id as T["id"] | undefined
  const project = q.get("project")
  const task = q.get("task")
  return normalizeUi({
    view: pick(VIEWS, q.get("view")) ?? DEFAULT_UI.view,
    taskForce: TASK_FORCES.find((t) => t.slug === q.get("tf"))?.name ?? null,
    team: TEAMS.find((t) => t.slug === q.get("team"))?.name ?? null,
    owner: q.get("owner"),
    records: q.get("records") === "tasks" ? "tasks" : "projects",
    statuses: readList(q.get("show"), PROJECT_STATUSES.map((s) => s.name), DEFAULT_UI.statuses),
    taskStatuses: readList(q.get("tasks"), TASK_STATUSES.map((s) => s.name), DEFAULT_UI.taskStatuses),
    sort: pick(SORTS, q.get("sort")) ?? DEFAULT_UI.sort,
    person: q.get("person"),
    page: q.get("page") === "2" ? 2 : 1,
    batch: q.get("meeting"),
    open: project ? { kind: "project", id: project } : task ? { kind: "task", id: task } : null,
  })
}

/** Defaults are left out, so a fresh view keeps a clean URL. */
export function serializeUi(ui: UiState): string {
  const q = new URLSearchParams()
  const add = (key: string, value: string | null | undefined, fallback: string | null = null) => {
    if (value !== null && value !== undefined && value !== fallback) q.set(key, value)
  }
  add("tf", TASK_FORCES.find((t) => t.name === ui.taskForce)?.slug)
  add("view", ui.view, DEFAULT_UI.view)
  add("team", TEAMS.find((t) => t.name === ui.team)?.slug)
  add("owner", ui.owner)
  add("records", ui.records, "projects")
  add("show", ui.statuses.map(code).join(","), DEFAULT_UI.statuses.map(code).join(","))
  add("tasks", ui.taskStatuses.map(code).join(","), DEFAULT_UI.taskStatuses.map(code).join(","))
  add("sort", ui.sort, DEFAULT_UI.sort)
  add("person", ui.person)
  add("page", String(ui.page), "1")
  add("meeting", ui.batch)
  if (ui.open) add(ui.open.kind, ui.open.id)
  const text = q.toString().replace(/%2C/g, ",")
  return text ? `?${text}` : ""
}
