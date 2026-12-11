export type TaskForceId = "A" | "B" | "C" | "D"

export type Rag = "Green" | "Yellow" | "Red"

export const RAGS: Rag[] = ["Green", "Yellow", "Red"]

export type Stage =
  | "Define & Validate"
  | "Review & Approve"
  | "Pilot"
  | "Active / Rollout"
  | "On Hold"

export const STAGES: Stage[] = [
  "Define & Validate",
  "Review & Approve",
  "Pilot",
  "Active / Rollout",
  "On Hold",
]

export type TaskStatus = "Not started" | "In progress" | "Blocked" | "Done"

export const TASK_STATUSES: TaskStatus[] = [
  "Not started",
  "In progress",
  "Blocked",
  "Done",
]

export type Owner = {
  name: string
  /** An unfilled role, shown with an [open] badge. */
  open?: boolean
}

/** A display label plus an optional ISO date (YYYY-MM-DD) used for date math. */
export type TargetDate = {
  label: string
  date: string | null
}

export type Task = {
  id: string
  title: string
  owner: string
  status: TaskStatus
  due: string | null
}

export type Project = {
  id: string
  tfId: TaskForceId
  name: string
  description: string
  owners: Owner[]
  stage: Stage
  rag: Rag
  start: TargetDate
  originalTarget: TargetDate
  currentTarget: TargetDate
  /** One-line latest status for tables. */
  status: string
  /** Longer note shown only in the details drawer. */
  statusDetail: string
  /** One-line upcoming deliverables for tables. */
  deliverables: string
  /** Full deliverables list shown in the details drawer. */
  deliverableItems: string[]
  tasks: Task[]
}

export type Milestone = {
  id: string
  projectId: string
  label: string
  date: string
}

export type Risk = {
  id: string
  projectId?: string
  risk: string
  mitigation: string
}

export type Decision = {
  id: string
  projectId?: string
  question: string
  options: [string, string]
  context: string
  resolution?: string
}

export type Metric = {
  id: string
  name: string
  baseline: string
  target: string
  current: string
}

export type TaskForce = {
  id: TaskForceId
  name: string
  shortName: string
  accountable: string
  supportingRoles?: string
  updated: string
  accomplishments: string[]
  milestones: Milestone[]
  risks: Risk[]
  decisions: Decision[]
  support: string[]
  metrics: Metric[]
}

export type Dependency = {
  id: string
  askingTf: TaskForceId
  askingProjectId: string
  providingTf: TaskForceId
  providingProjectId: string
  need: string
  by: string
  status: "Open" | "Resolved"
}

export type DemoState = {
  version: number
  taskForces: TaskForce[]
  projects: Project[]
  dependencies: Dependency[]
}
