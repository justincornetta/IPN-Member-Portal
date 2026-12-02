"use client"

import { DEMO_TODAY } from "./dates"
import { updateDemoState } from "./store"
import type { DemoState, Project, Task, TaskForce, TaskForceId } from "./types"

let localCounter = 0

function touch(state: DemoState, tfId: TaskForceId): TaskForce[] {
  return state.taskForces.map((tf) =>
    tf.id === tfId ? { ...tf, updated: DEMO_TODAY } : tf,
  )
}

function mapProject(
  state: DemoState,
  projectId: string,
  fn: (p: Project) => Project,
): DemoState {
  const project = state.projects.find((p) => p.id === projectId)
  if (!project) return state
  return {
    ...state,
    taskForces: touch(state, project.tfId),
    projects: state.projects.map((p) => (p.id === projectId ? fn(p) : p)),
  }
}

export function updateProject(projectId: string, patch: Partial<Project>) {
  updateDemoState((s) => mapProject(s, projectId, (p) => ({ ...p, ...patch })))
}

export function updateTask(projectId: string, taskId: string, patch: Partial<Task>) {
  updateDemoState((s) =>
    mapProject(s, projectId, (p) => ({
      ...p,
      tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    })),
  )
}

export function addTask(projectId: string, task: Omit<Task, "id">) {
  localCounter += 1
  const id = `${projectId}-new-${Date.now().toString(36)}-${localCounter}`
  updateDemoState((s) =>
    mapProject(s, projectId, (p) => ({ ...p, tasks: [...p.tasks, { ...task, id }] })),
  )
}

export function removeTask(projectId: string, taskId: string) {
  updateDemoState((s) =>
    mapProject(s, projectId, (p) => ({
      ...p,
      tasks: p.tasks.filter((t) => t.id !== taskId),
    })),
  )
}

export function recordDecision(tfId: TaskForceId, decisionId: string, resolution?: string) {
  updateDemoState((s) => ({
    ...s,
    taskForces: s.taskForces.map((tf) =>
      tf.id === tfId
        ? {
            ...tf,
            updated: DEMO_TODAY,
            decisions: tf.decisions.map((d) =>
              d.id === decisionId ? { ...d, resolution } : d,
            ),
          }
        : tf,
    ),
  }))
}

export function toggleDependency(dependencyId: string) {
  updateDemoState((s) => ({
    ...s,
    dependencies: s.dependencies.map((d) =>
      d.id === dependencyId
        ? { ...d, status: d.status === "Open" ? "Resolved" : "Open" }
        : d,
    ),
  }))
}
