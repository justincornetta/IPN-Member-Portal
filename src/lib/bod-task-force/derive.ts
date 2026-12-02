import { DEMO_TODAY, inLaunchWindow, isIsoDate, isSlipped } from "./dates"
import type {
  DemoState,
  Dependency,
  Project,
  Rag,
  TaskForce,
  TaskForceId,
} from "./types"

export type LaunchItem = {
  id: string
  tfId: TaskForceId
  projectId: string
  projectName: string
  label: string
  date: string
}

export function projectsFor(state: DemoState, tfId: TaskForceId) {
  return state.projects.filter((p) => p.tfId === tfId)
}

export function findProject(state: DemoState, id: string | undefined) {
  return id ? state.projects.find((p) => p.id === id) : undefined
}

export function findTaskForce(state: DemoState, id: TaskForceId) {
  return state.taskForces.find((tf) => tf.id === id) as TaskForce
}

/**
 * Upcoming launches: task force milestones plus project target dates that land
 * inside the launch window, de-duplicated by project and date.
 */
export function upcomingLaunches(state: DemoState, tfId?: TaskForceId) {
  const items: LaunchItem[] = []
  const seen = new Set<string>()
  const projectName = (id: string) => findProject(state, id)?.name ?? ""

  for (const tf of state.taskForces) {
    if (tfId && tf.id !== tfId) continue
    for (const m of tf.milestones) {
      if (!inLaunchWindow(m.date)) continue
      seen.add(`${m.projectId}:${m.date}`)
      items.push({
        id: m.id,
        tfId: tf.id,
        projectId: m.projectId,
        projectName: projectName(m.projectId),
        label: m.label,
        date: m.date,
      })
    }
  }

  for (const p of state.projects) {
    if (tfId && p.tfId !== tfId) continue
    const date = p.currentTarget.date
    if (!isIsoDate(date) || !inLaunchWindow(date)) continue
    if (seen.has(`${p.id}:${date}`)) continue
    seen.add(`${p.id}:${date}`)
    items.push({
      id: `target-${p.id}`,
      tfId: p.tfId,
      projectId: p.id,
      projectName: p.name,
      label: `${p.name} target`,
      date,
    })
  }

  return items.sort((a, b) =>
    a.date === b.date ? a.tfId.localeCompare(b.tfId) : a.date.localeCompare(b.date),
  )
}

export function ragCounts(projects: Project[]) {
  const counts: Record<Rag, number> = { Green: 0, Yellow: 0, Red: 0 }
  for (const p of projects) counts[p.rag] += 1
  return counts
}

export function openDependenciesFor(state: DemoState, tfId?: TaskForceId) {
  return state.dependencies.filter(
    (d) =>
      d.status === "Open" &&
      (!tfId || d.askingTf === tfId || d.providingTf === tfId),
  )
}

export function taskForceSignals(state: DemoState, tfId: TaskForceId) {
  const projects = projectsFor(state, tfId)
  return {
    rag: ragCounts(projects),
    slipping: projects.filter(isSlipped).length,
    launches: upcomingLaunches(state, tfId).length,
    openDeps: openDependenciesFor(state, tfId).length,
    openRoles: projects.reduce(
      (n, p) => n + p.owners.filter((o) => o.open).length,
      0,
    ),
  }
}

export function dependencyLabel(state: DemoState, d: Dependency) {
  return {
    asking: findProject(state, d.askingProjectId)?.name ?? "",
    providing: findProject(state, d.providingProjectId)?.name ?? "",
  }
}

export function isOverdue(due: string | null, done: boolean) {
  return !done && isIsoDate(due) && due < DEMO_TODAY
}
