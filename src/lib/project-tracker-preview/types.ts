export type TaskForce =
  | "Strategy Operations & Technology"
  | "Community Connection"
  | "IPN Labs"
  | "PsychedelX"
  | "IPN Connect"

/** IPN Connect is a Task Force only. It is never a Team. */
export type Team = "Strategy Operations & Technology" | "Community" | "IPN Labs" | "PsychedelX" | "Media"

export type ProjectStatus = "Draft" | "Backlog" | "In Review" | "Active" | "On Hold" | "Complete" | "Archived"
export type TaskStatus = "To Do" | "In Progress" | "Blocked" | "Done"
export type Health = "Green" | "Yellow" | "Red"
export type Priority = "High" | "Medium" | "Low"
export type SotPriority = "Growth" | "Fundraising" | "Systems & Automation"
export type Flag = "Dependency" | "Decision Needed" | "Escalation"
export type Platform = "Member Portal" | "Website" | "Internal Systems"
export type Effort = "Small" | "Medium" | "Large"

export type Person = {
  id: string
  url: string
  name: string
  role: string
  team: Team
  isDirector: boolean
}

export type UpdateSource = "Portal" | "Notion" | "Granola to Slack" | "Mobile edit page" | "BoD decision" | "Undo"

export type UpdateEntry = {
  id: string
  at: string
  authorId: string | null
  text: string
  via: UpdateSource
  sample?: boolean
  batchId?: string
  /** The meeting that added this entry was undone. It stays in the log, but Latest Update skips it. */
  undone?: boolean
}

/** The structured project fields the portal may patch in Notion. */
export type ProjectFields = {
  status: ProjectStatus
  health: Health | null
  priority: Priority | null
  queueRank: number | null
  sotPriority: SotPriority | null
  platform: Platform | null
  ownerId: string | null
  flag: Flag | null
  taskForce: TaskForce
  team: Team
  startDate: string | null
  originalTargetDate: string | null
  targetDate: string | null
}

export type Project = ProjectFields & {
  id: string
  url: string
  name: string
  description: string
  /** The newest updatesLog entry that still stands. See latestText in edits.ts. */
  latestUpdate: string
  updatesLog: UpdateEntry[]
  lastUpdated: string
}

export type TaskFields = {
  status: TaskStatus
  projectIds: string[]
  ownerId: string | null
  teams: Team[]
  taskForce: TaskForce
  priority: Priority | null
  dueDate: string | null
  effort: Effort | null
  flag: Flag | null
}

export type Task = TaskFields & {
  id: string
  url: string
  name: string
  description: string
  lastUpdated: string
}

export type NotionProject = Omit<Project, "health" | "originalTargetDate" | "targetDate" | "updatesLog">
export type NotionTask = Omit<Task, "effort">

/** Director review content. Narrative, so it is read-only in the portal. */
export type DirectorNotes = {
  accomplishments?: string[]
  risks?: { risk: string; mitigation: string }[]
  metrics?: { label: string; target: string; current: string }[]
  supportAsks?: string[]
  boardDecisions?: { question: string; neededBy: string }[]
  /** What this project waits on: another project, or a team when no project covers it. */
  dependsOn?: DependsOn[]
}

export type DependsOn = { need: string; neededBy: string } & ({ projectId: string; team?: undefined } | { team: Team; projectId?: undefined })

/** A question for the BoD (Board of Directors). It is open until someone records an outcome. */
export type Decision = {
  id: string
  projectId: string
  question: string
  neededBy: string | null
  /** An empty outcome means the Decision Needed flag was cleared without recording one. */
  closed: { at: string; outcome: string; byId: string | null; flagBefore: Flag | null } | null
}

export type RecordKind = "project" | "task"

export type FieldChange = {
  key: string
  label: string
  from: unknown
  to: unknown
}

export type NotionRequest = {
  method: "PATCH"
  path: string
  body: Record<string, unknown>
}

export type SyncSource =
  | "Inline edit"
  | "Project drawer"
  | "Task drawer"
  | "Queue Rank"
  | "Update posted"
  | "Confirm All"
  | "Mobile edit page"
  | "BoD decision"
  | "Undo"

export type SyncEntry = {
  id: string
  at: string
  source: SyncSource
  kind: RecordKind
  recordId: string
  recordName: string
  fields: FieldChange[]
  request: NotionRequest
  /** Second request, when there is one, that adds a line to the page's Updates Log. */
  append?: NotionRequest
  batchId?: string
}

/** One bullet on the Slack card: what the item changes, and every other project it writes to. */
export type BatchLine = {
  item: BatchItem
  /** The person changed this item on the mobile edit page before saving. */
  edited: boolean
  fields: FieldChange[]
  /** Linked projects that also get this item's update in their log. */
  alsoUpdates: string[]
}

/** What was really saved, so the card never falls back to the drafted values. */
export type BatchResult = { via: "slack" | "mobile"; at: string; lines: BatchLine[]; undoneAt?: string }

export type TrackerState = {
  version: 2
  seq: number
  projects: Project[]
  tasks: Task[]
  decisions: Decision[]
  /** Projects whose Dependency flag was cleared, so their rows leave the rollup too. */
  settledDependencies: string[]
  syncLog: SyncEntry[]
  batches: Record<string, BatchResult>
}

export type ProjectEdit = {
  kind: "project"
  id: string
  changes: Partial<ProjectFields>
  /** `undoes` marks the entries one meeting save added, so Latest Update falls back to the one before. */
  update?: { text: string; authorId: string | null; via: UpdateSource; undoes?: { batchId: string; at: string } }
  decision?: { id: string; closed: Decision["closed"] }
}

export type TaskEdit = { kind: "task"; id: string; changes: Partial<TaskFields> }

export type RecordEdit = ProjectEdit | TaskEdit

export type BatchItem = {
  id: string
  kind: RecordKind
  recordId: string
  summary: string
  status: ProjectStatus | TaskStatus
  ownerId: string | null
  dueDate: string | null
}

export type Batch = {
  id: string
  meeting: string
  date: string
  time: string
  directorId: string
  taskForce: TaskForce
  noteTitle: string
  items: BatchItem[]
}
