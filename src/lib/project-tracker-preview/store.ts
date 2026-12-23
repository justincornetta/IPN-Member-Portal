import { useSyncExternalStore } from "react"
import { applyEdits, commitBatch, reopenDecision, resetBatch, resolveDecision, undoBatch } from "./edits.ts"
import { localDate } from "./format.ts"
import { NOTION_FETCHED_AT } from "./notion-seed.ts"
import { personName, SEED_STATE } from "./seed.ts"
import { staleFilters } from "./selectors.ts"
import type { Batch, BatchItem, RecordEdit, SyncSource, TrackerState } from "./types.ts"
import { parseUi, normalizeUi, serializeUi, type UiState } from "./ui-state.ts"

/*
  Shared prototype state. localStorage holds it, and BroadcastChannel tells
  other tabs (the mobile edit page, a second tracker window) to read it again.
*/
const STORAGE_KEY = "ipn-project-tracker-preview:v2"
const VIEWER_KEY = "ipn-project-tracker-preview:viewer"
const listeners = new Set<() => void>()
let state: TrackerState | null = null
let channel: BroadcastChannel | null = null

function read(): TrackerState | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as TrackerState | null
    return saved?.version === 2 && Array.isArray(saved.projects) && Array.isArray(saved.tasks) ? saved : null
  } catch {
    return null
  }
}

function getSnapshot() {
  state ??= read() ?? SEED_STATE
  return state
}

function refresh() {
  state = read() ?? SEED_STATE
  listeners.forEach((listener) => listener())
}

function onStorage(event: StorageEvent) {
  if (event.key === STORAGE_KEY || event.key === VIEWER_KEY || event.key === null) refresh()
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    window.addEventListener("storage", onStorage)
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(STORAGE_KEY)
      channel.onmessage = refresh
    }
    refresh()
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    window.removeEventListener("storage", onStorage)
    channel?.close()
    channel = null
  }
}

function write(next: TrackerState) {
  state = next
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    channel?.postMessage("changed")
  } catch {
    /* Storage can be blocked or full. This tab still works; others will not refresh. */
  }
  listeners.forEach((listener) => listener())
}

/* Start from what is saved, so a change made in another tab is never lost. */
function update(change: (current: TrackerState) => TrackerState) {
  const current = read() ?? getSnapshot()
  const next = change(current)
  if (next !== current) write(next)
  return next.syncLog.length - current.syncLog.length
}

const now = () => new Date().toISOString()

/** Saves the edits and returns how many Notion patches were sent. */
export const saveEdits = (edits: RecordEdit[], source: SyncSource) => update((s) => applyEdits(s, edits, { source, at: now() }))
export const saveBatch = (batch: Batch, items: BatchItem[], via: "slack" | "mobile") => update((s) => commitBatch(s, batch, items, via, now()))
export const undoSavedBatch = (batch: Batch) => update((s) => undoBatch(s, batch, now()))
export const resetDemo = (batchId: string) => update((s) => resetBatch(s, batchId))
export const saveDecision = (decisionId: string, outcome: string, byId: string | null) => update((s) => resolveDecision(s, decisionId, outcome, byId, now()))
export const reopenSavedDecision = (decisionId: string, byId: string | null) => update((s) => reopenDecision(s, decisionId, byId, now()))
export const resetPrototype = () => write({ ...SEED_STATE })

export const useTracker = () => useSyncExternalStore(subscribe, getSnapshot, () => SEED_STATE)

/*
  Who is using this browser. There is no sign-in yet, so the viewer says who
  they are once. It is never guessed from the record, because the Updates Log is
  permanent and must not carry someone else's name.
*/
let viewerFallback: string | null = null

function readViewer() {
  try {
    return window.localStorage.getItem(VIEWER_KEY) ?? viewerFallback
  } catch {
    return viewerFallback
  }
}

export function setViewer(id: string | null) {
  viewerFallback = id
  try {
    if (id) window.localStorage.setItem(VIEWER_KEY, id)
    else window.localStorage.removeItem(VIEWER_KEY)
  } catch {
    /* Storage can be blocked. The name still holds until this tab closes. */
  }
  listeners.forEach((listener) => listener())
}

/** A roster id, or null until the viewer picks their name. */
export const useViewer = () => useSyncExternalStore(subscribe, readViewer, () => null)

/*
  Text someone has typed but not posted yet, kept for as long as the tab is
  open. Changing slides or closing a panel cannot lose it.
*/
const drafts = new Map<string, string>()

export function setDraftText(key: string, text: string) {
  if (text) drafts.set(key, text)
  else drafts.delete(key)
  listeners.forEach((listener) => listener())
}

/** The typed text for each key, in the same order. */
export function useDraftTexts(keys: string[]): string[] {
  const read = () => JSON.stringify(keys.map((key) => drafts.get(key) ?? ""))
  return JSON.parse(useSyncExternalStore(subscribe, read, () => JSON.stringify(keys.map(() => ""))))
}
export const useDraftText = (key: string) => useDraftTexts([key])[0]

const never = () => () => {}
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false)
/** The snapshot date while prerendering, then the viewer's own date. */
export const useToday = () => useSyncExternalStore(never, () => localDate(), () => NOTION_FETCHED_AT.slice(0, 10))

/*
  View, filters, and the open drawer live in the URL so any view can be shared.
  The native History method is used on purpose: Next wraps the one on `window`
  and would report every filter click as a new page view in portal analytics.
*/
const uiListeners = new Set<() => void>()

function subscribeUi(listener: () => void) {
  uiListeners.add(listener)
  window.addEventListener("popstate", listener)
  return () => {
    uiListeners.delete(listener)
    window.removeEventListener("popstate", listener)
  }
}

export function setUi(patch: Partial<UiState>) {
  const next = normalizeUi({ ...parseUi(window.location.search), ...patch })
  const url = `${window.location.pathname}${serializeUi(next)}`
  History.prototype.replaceState.call(window.history, window.history.state, "", url)
  uiListeners.forEach((listener) => listener())
}

export const useUiSearch = (initialSearch: string) => useSyncExternalStore(subscribeUi, () => window.location.search, () => initialSearch)

/**
 * Switches the task force. A Team or Owner chip that would match nothing there
 * is cleared, so the page never looks empty by accident. Returns what it cleared.
 */
export function switchTaskForce(taskForce: UiState["taskForce"], patch: Partial<UiState> = {}) {
  const ui = parseUi(window.location.search)
  const { projects, tasks } = getSnapshot()
  const stale = staleFilters(projects, tasks, { ...ui, ...patch }, taskForce)
  setUi({ ...patch, taskForce, ...Object.fromEntries(stale.map((key) => [key, null])) })
  return stale.map((key) => (key === "team" ? { label: "Team", value: ui.team ?? "" } : { label: "Owner", value: ui.owner === "none" ? "Unassigned" : personName(ui.owner) }))
}
