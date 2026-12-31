import { SOT_PRIORITIES } from "./model.ts"
import type { FieldChange, NotionRequest, ProjectFields, RecordKind, TaskFields } from "./types.ts"

/*
  Builds the request the portal would send to Notion. Property names follow the
  live databases. Health, Original Target Date, Effort, and BoD Decision are new
  properties that Notion needs before launch, and property types should be
  checked against the live schema when the API is connected.
*/
type PropertyType = "status" | "select" | "multi_select" | "number" | "date" | "relation"

const PROJECT_PROPERTIES: Record<keyof ProjectFields, { label: string; notion: string; type: PropertyType }> = {
  status: { label: "Status", notion: "Status", type: "status" },
  health: { label: "Health", notion: "Health", type: "select" },
  priority: { label: "Priority", notion: "Priority", type: "select" },
  queueRank: { label: "Queue Rank", notion: "Queue Rank", type: "number" },
  sotPriority: { label: "SOT Priority", notion: "SOT Priority", type: "multi_select" },
  platform: { label: "Platform", notion: "Platform", type: "select" },
  ownerId: { label: "Owner", notion: "Owner", type: "relation" },
  flag: { label: "Flag", notion: "Flag", type: "select" },
  taskForce: { label: "Task Force", notion: "Task Force", type: "select" },
  team: { label: "Team", notion: "Team", type: "select" },
  startDate: { label: "Start Date", notion: "Start Date", type: "date" },
  originalTargetDate: { label: "Original Target Date", notion: "Original Target Date", type: "date" },
  targetDate: { label: "Target Date", notion: "Target Date", type: "date" },
}

/* Follows the project's decisions, so it is never edited as a field of its own. */
const BOARD_DECISION = { boardDecision: { label: "BoD Decision", notion: "BoD Decision", type: "select" as const } }

const TASK_PROPERTIES: Record<keyof TaskFields, { label: string; notion: string; type: PropertyType }> = {
  status: { label: "Status", notion: "Status", type: "status" },
  projectIds: { label: "Projects", notion: "Project", type: "relation" },
  ownerId: { label: "Owner", notion: "Owner", type: "relation" },
  teams: { label: "Team", notion: "Team", type: "multi_select" },
  taskForce: { label: "Task Force", notion: "Task Force", type: "select" },
  priority: { label: "Priority", notion: "Priority", type: "select" },
  dueDate: { label: "Due Date", notion: "Due Date", type: "date" },
  effort: { label: "Effort", notion: "Effort", type: "select" },
  flag: { label: "Flag", notion: "Flag", type: "select" },
}

const propertiesFor = (kind: RecordKind) =>
  (kind === "project" ? { ...PROJECT_PROPERTIES, ...BOARD_DECISION } : TASK_PROPERTIES) as Record<string, { label: string; notion: string; type: PropertyType }>

export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Only the fields whose value really differs from the current record. */
export function changedFields(kind: RecordKind, record: object, changes: object): FieldChange[] {
  const properties = propertiesFor(kind)
  const current = record as Record<string, unknown>
  return Object.entries(changes)
    .filter(([key, value]) => key in properties && !same(current[key], value))
    .map(([key, value]) => ({ key, label: properties[key].label, from: current[key] ?? null, to: value ?? null }))
}

const uuid = (id: string) => id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")
const list = (value: unknown) => (Array.isArray(value) ? value : value === null ? [] : [value]) as string[]

function propertyValue(type: PropertyType, value: unknown) {
  switch (type) {
    case "number":
      return { number: value }
    case "date":
      return { date: value ? { start: value } : null }
    case "relation":
      return { relation: list(value).map((id) => ({ id: uuid(id) })) }
    case "multi_select":
      return { multi_select: list(value).map((name) => ({ name })) }
    default:
      return { [type]: value ? { name: value } : null }
  }
}

const richText = (content: string) => [{ type: "text", text: { content } }]

export function pagePatch(kind: RecordKind, id: string, changes: FieldChange[], latestUpdate?: string): NotionRequest {
  const properties = propertiesFor(kind)
  const body: Record<string, unknown> = {}
  for (const change of changes) {
    if (change.key === "latestUpdate") continue
    body[properties[change.key].notion] = propertyValue(properties[change.key].type, change.to)
  }
  if (latestUpdate !== undefined) body["Latest Update"] = { rich_text: richText(latestUpdate) }
  return { method: "PATCH", path: `/v1/pages/${uuid(id)}`, body: { properties: body } }
}

/** Adds one line to the end of the page's Updates Log. */
export function logAppend(id: string, at: string, author: string, text: string): NotionRequest {
  return {
    method: "PATCH",
    path: `/v1/blocks/${uuid(id)}/children`,
    body: { children: [{ object: "block", type: "bulleted_list_item", bulleted_list_item: { rich_text: richText(`${at} | ${author} | ${text}`) } }] },
  }
}

/* SOT_PRIORITIES order, with "not set" last. Also the order of the queue lanes. */
export const laneOrder = (lane: string | null) => {
  const index = SOT_PRIORITIES.findIndex((p) => p.name === lane)
  return index === -1 ? SOT_PRIORITIES.length : index
}
