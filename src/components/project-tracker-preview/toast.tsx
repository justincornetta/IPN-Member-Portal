"use client"

import { useSyncExternalStore } from "react"

type Toast = { id: number; text: string }
let toast: Toast | null = null
let timer = 0
const listeners = new Set<() => void>()

export function notify(text: string) {
  toast = { id: (toast?.id ?? 0) + 1, text }
  window.clearTimeout(timer)
  /* Longer messages stay up longer. */
  timer = window.setTimeout(() => {
    toast = null
    listeners.forEach((listener) => listener())
  }, Math.max(4500, text.length * 65))
  listeners.forEach((listener) => listener())
}

/** "Saved. 2 patches sent to Notion." style message for a save result. */
export function notifySaved(patches: number, what = "Saved") {
  notify(patches ? `${what}. ${patches} simulated Notion ${patches === 1 ? "patch" : "patches"} logged.` : "Nothing changed, so nothing was sent.")
}

export function Toaster() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => toast,
    () => null,
  )
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[80] flex justify-center sm:inset-x-6 sm:justify-start">
      {current && (
        <p key={current.id} className="max-w-lg rounded-xl bg-plum px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {current.text}
        </p>
      )}
    </div>
  )
}
