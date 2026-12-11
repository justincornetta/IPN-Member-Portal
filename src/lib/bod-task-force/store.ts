"use client"

import { useSyncExternalStore } from "react"
import { DEMO_STATE_VERSION, createSeedState } from "./seed"
import type { DemoState } from "./types"

export const DEMO_STORAGE_KEY = `ipn-bod-task-force-demo:v${DEMO_STATE_VERSION}`

const serverSnapshot = createSeedState()
let current: DemoState | null = null
const listeners = new Set<() => void>()

function load(): DemoState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState
      if (
        parsed?.version === DEMO_STATE_VERSION &&
        Array.isArray(parsed.projects) &&
        Array.isArray(parsed.taskForces) &&
        Array.isArray(parsed.dependencies)
      ) {
        return parsed
      }
    }
  } catch {
    // Unreadable or blocked storage: fall back to seed data.
  }
  return createSeedState()
}

function save(state: DemoState) {
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage full or unavailable: keep working in memory.
  }
}

function getSnapshot() {
  if (!current) current = load()
  return current
}

function getServerSnapshot() {
  return serverSnapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== DEMO_STORAGE_KEY) return
    current = load()
    listeners.forEach((l) => l())
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function updateDemoState(updater: (state: DemoState) => DemoState) {
  const next = updater(getSnapshot())
  current = next
  save(next)
  listeners.forEach((l) => l())
}

export function resetDemoState() {
  try {
    window.localStorage.removeItem(DEMO_STORAGE_KEY)
  } catch {
    // ignore
  }
  current = createSeedState()
  listeners.forEach((l) => l())
}

/**
 * Seed data renders on the server and during hydration; the saved demo state
 * from localStorage takes over right after mount, so there is no mismatch.
 */
export function useDemoState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
