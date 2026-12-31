import { oneLine, plural } from "./format.ts"
import { SOT } from "./model.ts"
import { changedFields, logAppend, pagePatch, same } from "./notion-patch.ts"
import { inSameQueue, rankedQueue, renumber } from "./queue.ts"
import { personName } from "./seed.ts"
import { dependenciesOf, openDecisionsOn } from "./signals.ts"
import type { Batch, BatchItem, BatchLine, Decision, FieldChange, Project, ProjectEdit, RecordEdit, SyncEntry, SyncSource, TaskFields, TrackerState, UpdateEntry } from "./types.ts"

/** The newest entry that still stands. Undone entries and undo notices are skipped. */
export const latestText = (log: UpdateEntry[]) => log.findLast((entry) => !entry.undone && entry.via !== "Undo")?.text ?? ""

/** Keep Queue Rank valid when a project changes task force or SOT Priority. */
function withQueueRules(projects: Project[], project: Project, changes: ProjectEdit["changes"]): ProjectEdit["changes"] {
  const taskForce = changes.taskForce ?? project.taskForce
  if (taskForce !== SOT) return { ...changes, queueRank: null, sotPriority: null }
  if (changes.sotPriority !== undefined && changes.sotPriority !== project.sotPriority && project.queueRank !== null) {
    const newQueue = rankedQueue(projects, { ...project, sotPriority: changes.sotPriority })
    return { ...changes, queueRank: newQueue.length + 1 }
  }
  return changes
}

/**
 * Keeps the BoD decision list in step with the Decision Needed flag. Clearing
 * the flag closes what was open. Setting it brings back what was cleared, or
 * adds a decision when the project has none.
 */
function nextDecisions(decisions: Decision[], project: Project, edit: ProjectEdit, seq: number, at: string): Decision[] {
  const close = (match: (d: Decision) => boolean, closed: Decision["closed"]) => decisions.map((d) => (match(d) ? { ...d, closed } : d))
  const { decision } = edit
  if (decision) return close((d) => d.id === decision.id, decision.closed)

  const { flag } = edit.changes
  if (flag === undefined || flag === project.flag) return decisions
  const isOpen = openDecisionsOn(decisions, project.id).length > 0
  if (project.flag === "Decision Needed" && flag === null) {
    return close((d) => d.projectId === project.id && !d.closed, { at, outcome: "", byId: null, flagBefore: project.flag })
  }
  if (flag === "Decision Needed" && !isOpen) {
    const cleared = decisions.findLast((d) => d.projectId === project.id && d.closed?.outcome === "")?.closed?.at
    if (cleared) return close((d) => d.projectId === project.id && d.closed?.outcome === "" && d.closed.at === cleared, null)
    return [...decisions, { id: `${project.id}-flag-${seq}`, projectId: project.id, question: "Decision needed. The question is not written down yet.", neededBy: null, closed: null }]
  }
  return decisions
}

/** Clearing the Dependency flag also takes the project's rows out of the rollup. Setting it brings them back. */
function nextSettled(settled: string[], project: Project, flag: Project["flag"] | undefined) {
  if (flag === "Dependency") return settled.filter((id) => id !== project.id)
  return flag === null && project.flag === "Dependency" ? [...settled, project.id] : settled
}

function decisionStatus(decisions: Decision[], projectId: string) {
  if (!decisions.some((d) => d.projectId === projectId)) return null
  return openDecisionsOn(decisions, projectId).length ? "Open" : "Resolved"
}

type Meta = { source: SyncSource; at: string; batchId?: string }

function applyOne(state: TrackerState, edit: RecordEdit, meta: Meta): TrackerState {
  const records = edit.kind === "project" ? state.projects : state.tasks
  const record = records.find((r) => r.id === edit.id)
  if (!record) return state

  const seq = state.seq + 1
  const changes = edit.kind === "project" ? withQueueRules(state.projects, record as Project, edit.changes) : edit.changes
  const edited = changedFields(edit.kind, record, changes)
  const fields = [...edited]
  let { decisions, settledDependencies } = state
  if (edit.kind === "project") {
    decisions = nextDecisions(state.decisions, record as Project, edit, seq, meta.at)
    settledDependencies = nextSettled(settledDependencies, record as Project, edit.changes.flag)
    const [from, to] = [decisionStatus(state.decisions, edit.id), decisionStatus(decisions, edit.id)]
    if (from !== to) fields.push({ key: "boardDecision", label: "BoD Decision", from, to })
  }
  const text = edit.kind === "project" && edit.update ? oneLine(edit.update.text) : ""
  if (!fields.length && !text) return state

  let next = { ...record, ...Object.fromEntries(edited.map((f) => [f.key, f.to])), lastUpdated: meta.at }
  let append: SyncEntry["append"]
  let latestUpdate: string | undefined
  if (text && edit.kind === "project" && edit.update) {
    const { authorId, via, undoes } = edit.update
    const project = record as Project
    /* The log only grows. An undone entry is marked, never removed. */
    const kept = undoes ? project.updatesLog.map((u) => (u.batchId === undoes.batchId && u.at === undoes.at ? { ...u, undone: true } : u)) : project.updatesLog
    const updatesLog = [...kept, { id: `update-${seq}-${meta.at}`, at: meta.at, authorId, text, via, batchId: meta.batchId }]
    const latest = latestText(updatesLog)
    if (!undoes || latest !== project.latestUpdate) {
      latestUpdate = latest
      fields.push({ key: "latestUpdate", label: "Latest Update", from: project.latestUpdate, to: latest })
    }
    next = { ...next, updatesLog, latestUpdate: latest } as Project
    append = logAppend(edit.id, meta.at, authorId ? personName(authorId) : via, text)
  }

  const patch = fields.length ? pagePatch(edit.kind, edit.id, fields, latestUpdate) : null
  const entry: SyncEntry = {
    id: `patch-${seq}-${meta.at}`,
    at: meta.at,
    source: meta.source,
    kind: edit.kind,
    recordId: edit.id,
    recordName: record.name,
    fields,
    request: patch ?? append!,
    append: patch ? append : undefined,
    batchId: meta.batchId,
  }
  const replace = <T extends { id: string }>(list: T[]) => list.map((r) => (r.id === edit.id ? (next as unknown as T) : r))
  const updated: TrackerState = {
    ...state,
    seq,
    projects: edit.kind === "project" ? replace(state.projects) : state.projects,
    tasks: edit.kind === "task" ? replace(state.tasks) : state.tasks,
    decisions,
    settledDependencies,
    syncLog: [...state.syncLog, entry],
  }

  /* When a ranked project leaves a queue, close the gap it left. */
  const before = record as Project
  const leftQueue = edit.kind === "project" && before.queueRank !== null && !inSameQueue(before, next as Project)
  if (!leftQueue) return updated
  return renumber(rankedQueue(updated.projects, before)).reduce((s, gap) => applyOne(s, gap, { ...meta, source: "Queue Rank" }), updated)
}

/** One state change per save. One simulated Notion patch per record that changed. */
export function applyEdits(state: TrackerState, edits: RecordEdit[], meta: Meta): TrackerState {
  return edits.reduce((current, edit) => applyOne(current, edit, meta), state)
}

/** The flag a project keeps once a decision is settled. It moves to Dependency if the project is still waiting. */
export function flagAfterDecision(state: TrackerState, decisionId: string): Project["flag"] {
  const decision = state.decisions.find((d) => d.id === decisionId)
  const project = state.projects.find((p) => p.id === decision?.projectId)
  if (!decision || !project) return null
  const others = openDecisionsOn(state.decisions, project.id).filter((d) => d.id !== decisionId)
  if (project.flag !== "Decision Needed" || others.length) return project.flag
  return dependenciesOf(state, project).length ? "Dependency" : null
}

/** Records what the BoD decided. The outcome joins the project's Updates Log. */
export function resolveDecision(state: TrackerState, decisionId: string, outcome: string, byId: string | null, at: string): TrackerState {
  const decision = state.decisions.find((d) => d.id === decisionId)
  const project = state.projects.find((p) => p.id === decision?.projectId)
  const text = oneLine(outcome)
  if (!decision || !project || !text || decision.closed?.outcome) return state
  const edit: ProjectEdit = {
    kind: "project",
    id: project.id,
    changes: { flag: flagAfterDecision(state, decisionId) },
    update: { text: `BoD decision: ${text}`, authorId: byId, via: "BoD decision" },
    decision: { id: decisionId, closed: { at, outcome: text, byId, flagBefore: decision.closed?.flagBefore ?? project.flag } },
  }
  return applyEdits(state, [edit], { source: "BoD decision", at })
}

export function reopenDecision(state: TrackerState, decisionId: string, byId: string | null, at: string): TrackerState {
  const decision = state.decisions.find((d) => d.id === decisionId)
  const project = state.projects.find((p) => p.id === decision?.projectId)
  if (!decision?.closed || !project) return state
  const flag = decision.closed.flagBefore === "Decision Needed" && project.flag !== "Escalation" ? "Decision Needed" : (project.flag ?? "Decision Needed")
  const edit: ProjectEdit = {
    kind: "project",
    id: project.id,
    changes: { flag },
    update: { text: `BoD decision reopened: ${decision.question}`, authorId: byId, via: "BoD decision" },
    decision: { id: decisionId, closed: null },
  }
  return applyEdits(state, [edit], { source: "BoD decision", at })
}

/** Turn a meeting item into edits. A task's summary goes to each linked project's log. */
function itemEdits(state: TrackerState, item: BatchItem, batch: Batch, via: "slack" | "mobile"): RecordEdit[] {
  const update = { text: item.summary, authorId: batch.directorId, via: via === "slack" ? ("Granola to Slack" as const) : ("Mobile edit page" as const) }
  if (item.kind === "project") {
    const changes = { status: item.status, ownerId: item.ownerId, targetDate: item.dueDate } as ProjectEdit["changes"]
    return [{ kind: "project", id: item.recordId, changes, update }]
  }
  const task = state.tasks.find((t) => t.id === item.recordId)
  const changes = { status: item.status, ownerId: item.ownerId, dueDate: item.dueDate } as Partial<TaskFields>
  return [
    { kind: "task", id: item.recordId, changes },
    ...(task?.projectIds ?? []).map((id) => ({ kind: "project" as const, id, changes: {}, update })),
  ]
}

const isRecordField = (field: FieldChange) => field.key !== "latestUpdate" && field.key !== "boardDecision"

/**
 * Runs a meeting through the same code that saves it and reports, item by item,
 * every field and project it writes to. The Slack card is drawn from this, so
 * it cannot leave a write out.
 */
function runBatch(state: TrackerState, batch: Batch, items: BatchItem[], via: "slack" | "mobile", at: string) {
  let next = state
  const lines = items.map((item): BatchLine => {
    const start = next.syncLog.length
    next = applyEdits(next, itemEdits(next, item, batch, via), { source: via === "slack" ? "Confirm All" : "Mobile edit page", at, batchId: batch.id })
    const entries = next.syncLog.slice(start)
    return {
      item,
      edited: !same(item, batch.items.find((drafted) => drafted.id === item.id)),
      fields: entries.filter((e) => e.recordId === item.recordId).flatMap((e) => e.fields.filter(isRecordField)),
      alsoUpdates: entries.filter((e) => e.recordId !== item.recordId).map((e) => e.recordId),
    }
  })
  return { next, lines }
}

export const previewBatch = (state: TrackerState, batch: Batch, items = batch.items): BatchLine[] => runBatch(state, batch, items, "slack", "").lines

const isApplied = (state: TrackerState, batchId: string) => Boolean(state.batches[batchId] && !state.batches[batchId].undoneAt)

export function commitBatch(state: TrackerState, batch: Batch, items: BatchItem[], via: "slack" | "mobile", at: string): TrackerState {
  if (isApplied(state, batch.id)) return state
  const { next, lines } = runBatch(state, batch, items, via, at)
  return { ...next, batches: { ...next.batches, [batch.id]: { via, at, lines } } }
}

/** Edits that put back what the last save of this meeting changed. A field someone has edited since is left alone. */
function reversals(state: TrackerState, batchId: string): RecordEdit[] {
  if (!isApplied(state, batchId)) return []
  const entries = state.syncLog.filter((e) => e.batchId === batchId && e.at === state.batches[batchId].at)
  return [...new Set(entries.map((e) => e.recordId))].map((id) => {
    const kind = entries.find((e) => e.recordId === id)!.kind
    const record = (kind === "project" ? state.projects : state.tasks).find((r) => r.id === id) as unknown as Record<string, unknown>
    const changes: Record<string, unknown> = {}
    for (const field of entries.filter((e) => e.recordId === id).flatMap((e) => e.fields).filter(isRecordField).reverse()) {
      const current = field.key in changes ? changes[field.key] : record[field.key]
      if (same(current, field.to)) changes[field.key] = field.from
    }
    return { kind, id, changes } as RecordEdit
  })
}

/**
 * Reverts one meeting and says so. Fields go back with their own patches. The
 * Updates Log only grows, so the meeting's entries stay, marked as undone, and
 * a new line records the undo.
 */
export function undoBatch(state: TrackerState, batch: Batch, at: string): TrackerState {
  if (!isApplied(state, batch.id)) return state
  const result = state.batches[batch.id]
  const edits = reversals(state, batch.id).map((edit): RecordEdit => {
    if (edit.kind === "task") return edit
    const posted = state.projects.find((p) => p.id === edit.id)!.updatesLog.filter((u) => u.batchId === batch.id && u.at === result.at).length
    if (!posted) return edit
    const undoes = { batchId: batch.id, at: result.at }
    return { ...edit, update: { text: `Undid ${plural(posted, "update")} from ${batch.meeting}.`, authorId: batch.directorId, via: "Undo", undoes } }
  })
  const next = applyEdits(state, edits, { source: "Undo", at, batchId: batch.id })
  return { ...next, batches: { ...next.batches, [batch.id]: { ...result, undoneAt: at } } }
}

/** Demo helper only. Undoes a meeting and removes every trace of it, so the demo can be run again from the start. */
export function resetBatch(state: TrackerState, batchId: string): TrackerState {
  const edits = new Map(reversals(state, batchId).map((edit) => [edit.id, edit.changes]))
  const batches = { ...state.batches }
  delete batches[batchId]
  return {
    ...state,
    batches,
    tasks: state.tasks.map((task) => ({ ...task, ...edits.get(task.id) }) as TrackerState["tasks"][number]),
    projects: state.projects.map((project) => {
      const updatesLog = project.updatesLog.filter((u) => u.batchId !== batchId)
      return { ...project, ...edits.get(project.id), updatesLog, latestUpdate: latestText(updatesLog) } as Project
    }),
    syncLog: state.syncLog.filter((e) => e.batchId !== batchId),
  }
}
