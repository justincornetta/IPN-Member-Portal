import { DIRECTOR_NOTES, PERSON, PROJECT_SAMPLES, TASK_PROJECT_LINKS, TASK_SAMPLES, UPDATE_SAMPLES } from "./enrichment.ts"
import { NOTION_PROJECTS, NOTION_TASKS, ROSTER } from "./notion-seed.ts"
import type { DirectorNotes, NotionProject, NotionTask, Person, Project, ProjectFields, Task, TaskFields, TaskForce, TrackerState, UpdateEntry } from "./types.ts"

/** Fill blanks only. A value that is already in Notion always wins. */
function fillBlanks<T extends object, S extends object>(record: T, sample: S | undefined): T & S {
  const next = { ...sample, ...record } as Record<string, unknown>
  for (const [key, value] of Object.entries(sample ?? {})) {
    if (next[key] === null || next[key] === undefined) next[key] = value
  }
  return next as T & S
}

function seedLog(project: NotionProject): UpdateEntry[] {
  const samples = (UPDATE_SAMPLES[project.id] ?? []).map((entry, index) => ({
    ...entry,
    id: `seed-${project.id}-${index}`,
    via: "Notion" as const,
    sample: true,
  }))
  if (!project.latestUpdate) return samples
  return [...samples, { id: `seed-${project.id}-notion`, at: project.lastUpdated, authorId: null, text: project.latestUpdate, via: "Notion" }]
}

function seedProject(project: NotionProject): Project {
  const updatesLog = seedLog(project)
  return {
    ...fillBlanks({ ...project, health: null, originalTargetDate: null, targetDate: null }, PROJECT_SAMPLES[project.id]),
    updatesLog,
    latestUpdate: updatesLog.at(-1)?.text ?? "",
  }
}

function seedTask(task: NotionTask): Task {
  const projectIds = [...task.projectIds, ...(TASK_PROJECT_LINKS[task.id] ?? []).filter((id) => !task.projectIds.includes(id))]
  return { ...fillBlanks({ ...task, effort: null }, TASK_SAMPLES[task.id]), projectIds }
}

export const SEED_STATE: TrackerState = {
  version: 2,
  seq: 0,
  projects: NOTION_PROJECTS.map(seedProject),
  tasks: NOTION_TASKS.map(seedTask),
  decisions: Object.entries(DIRECTOR_NOTES).flatMap(([projectId, notes]) =>
    (notes.boardDecisions ?? []).map((d, index) => ({ id: `${projectId}-${index}`, projectId, ...d, closed: null })),
  ),
  settledDependencies: [],
  syncLog: [],
  batches: {},
}

/** True while a field still holds the sample value this prototype filled in. */
export function isSampleValue(id: string, key: keyof ProjectFields | keyof TaskFields, value: unknown) {
  const sample = (PROJECT_SAMPLES[id] ?? TASK_SAMPLES[id]) as Record<string, unknown> | undefined
  const real = [...NOTION_PROJECTS, ...NOTION_TASKS].find((record) => record.id === id) as Record<string, unknown> | undefined
  return Boolean(sample && key in sample && sample[key] === value && (real?.[key] === null || real?.[key] === undefined))
}

export const notesFor = (projectId: string): DirectorNotes => DIRECTOR_NOTES[projectId] ?? {}

const peopleById = new Map(ROSTER.map((person) => [person.id, person]))
export const personById = (id: string | null): Person | undefined => (id ? peopleById.get(id) : undefined)
/** My Work opens on the first known person, and on Justin when nobody has been picked yet. */
export const personOrDefault = (...ids: (string | null)[]): Person => ids.map(personById).find(Boolean) ?? personById(PERSON.justin)!
export const personName = (id: string | null) => personById(id)?.name ?? "Unassigned"

const DIRECTOR_NAMES: Record<TaskForce, string[]> = {
  "Strategy Operations & Technology": ["Justin Cornetta"],
  "Community Connection": ["Joseph Coyle"],
  "IPN Labs": ["Shyam Dhulashia"],
  PsychedelX: ["Logan Riffey"],
  "IPN Connect": ["Shyam Dhulashia", "Joseph Coyle"],
}
export const directorsOf = (taskForce: TaskForce) => DIRECTOR_NAMES[taskForce]
