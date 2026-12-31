import { SOT } from "./model.ts"
import type { Project, ProjectEdit } from "./types.ts"

/*
  Queue Rank belongs to SOT only. In the live Notion data it counts 1, 2, 3
  separately inside each SOT Priority, so each SOT Priority is its own queue.
*/
export const inSameQueue = (a: Project, b: Project) =>
  a.taskForce === SOT && b.taskForce === SOT && a.sotPriority === b.sotPriority

export const queueName = (project: Project) => project.sotPriority ?? "No SOT Priority"

/** Ranked first (1, 2, 3...), then blanks. */
export function compareRank(a: Project, b: Project) {
  if (a.queueRank === null || b.queueRank === null) return Number(a.queueRank === null) - Number(b.queueRank === null)
  return a.queueRank - b.queueRank
}

export function rankedQueue(projects: Project[], member: Project) {
  return projects.filter((p) => inSameQueue(p, member) && p.queueRank !== null).sort((a, b) => compareRank(a, b) || a.name.localeCompare(b.name))
}

/** Renumber a queue 1..n and return only the projects whose rank changed. */
export function renumber(queue: Project[]): ProjectEdit[] {
  return queue.flatMap((project, index) =>
    project.queueRank === index + 1 ? [] : [{ kind: "project" as const, id: project.id, changes: { queueRank: index + 1 } }],
  )
}

/** Drop on a ranked row to take that place. Drop on a blank row to join the end. */
export function moveInQueue(projects: Project[], movedId: string, targetId: string, place: "before" | "after"): ProjectEdit[] {
  const moved = projects.find((p) => p.id === movedId)
  const target = projects.find((p) => p.id === targetId)
  if (!moved || !target || movedId === targetId || !inSameQueue(moved, target)) return []
  const queue = rankedQueue(projects, moved).filter((p) => p.id !== movedId)
  const at = queue.findIndex((p) => p.id === targetId)
  queue.splice(at === -1 ? queue.length : at + (place === "after" ? 1 : 0), 0, moved)
  return renumber(queue)
}

export function stepInQueue(projects: Project[], id: string, step: -1 | 1): ProjectEdit[] {
  const project = projects.find((p) => p.id === id)
  if (!project) return []
  const queue = rankedQueue(projects, project)
  const target = queue[queue.findIndex((p) => p.id === id) + step]
  return target ? moveInQueue(projects, id, target.id, step === -1 ? "before" : "after") : []
}

export function joinQueue(projects: Project[], id: string): ProjectEdit[] {
  const project = projects.find((p) => p.id === id)
  if (!project || project.taskForce !== SOT || project.queueRank !== null) return []
  return renumber([...rankedQueue(projects, project), project])
}

export function leaveQueue(projects: Project[], id: string): ProjectEdit[] {
  const project = projects.find((p) => p.id === id)
  if (!project || project.queueRank === null) return []
  const rest = rankedQueue(projects, project).filter((p) => p.id !== id)
  return [{ kind: "project", id, changes: { queueRank: null } }, ...renumber(rest)]
}
