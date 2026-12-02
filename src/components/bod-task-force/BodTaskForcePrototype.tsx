"use client"

import Image from "next/image"
import { useCallback, useEffect, useState } from "react"
import { formatDate, DEMO_TODAY } from "@/lib/bod-task-force/dates"
import { findProject } from "@/lib/bod-task-force/derive"
import { resetDemoState, useDemoState } from "@/lib/bod-task-force/store"
import PresentMode from "./PresentMode"
import ProposeUpdatesModal from "./ProposeUpdatesModal"
import Workspace, { type FocusRequest, type TfFilter } from "./Workspace"
import { cx } from "./ui"

type View = "workspace" | "present"

export default function BodTaskForcePrototype() {
  const state = useDemoState()
  const [view, setView] = useState<View>("workspace")
  const [filter, setFilter] = useState<TfFilter>("All")
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [focusRequest, setFocusRequest] = useState<FocusRequest>(null)
  const [slideIndex, setSlideIndex] = useState(0)
  const [proposeOpen, setProposeOpen] = useState(false)
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const notify = (text: string) => setToast({ text, id: Date.now() })

  const toggleExpanded = useCallback((projectId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(projectId)) next.delete(projectId)
      else next.add(projectId)
      return next
    })
  }, [])

  const openProject = useCallback(
    (projectId: string) => {
      const project = findProject(state, projectId)
      if (!project) return
      setView("workspace")
      setFilter(project.tfId)
      setExpanded((prev) => new Set(prev).add(projectId))
      setFocusRequest((prev) => ({ projectId, nonce: (prev?.nonce ?? 0) + 1 }))
    },
    [state],
  )

  const reset = () => {
    resetDemoState()
    setExpanded(new Set())
    setFocusRequest(null)
    notify("Demo data reset to the seeded state.")
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-zinc-50 text-zinc-800">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[90rem] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 max-sm:w-full sm:gap-3">
            <Image
              src="/brand/ipn-logo-purple.png"
              alt="IPN"
              width={77}
              height={32}
              priority
              className="h-7 w-auto flex-none sm:h-8"
            />
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 sm:gap-2">
                <span
                  data-testid="prototype-title"
                  className="font-display text-[13px] leading-tight font-semibold text-plum sm:text-base"
                >
                  Task-Force PM & BoD Deck
                </span>
                <span
                  data-testid="prototype-badge"
                  className="flex-none rounded-full bg-sun px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-sun-ink uppercase sm:px-2 sm:text-[10px]"
                >
                  Prototype
                </span>
              </p>
              <p className="hidden text-[11px] text-zinc-500 sm:block">
                Demo data as of {formatDate(DEMO_TODAY)} · changes save in this browser only
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="View"
            className="order-last flex w-full rounded-xl bg-zinc-100 p-1 md:order-none md:ml-auto md:w-auto"
          >
            {(
              [
                ["workspace", "Leadership Workspace"],
                ["present", "BoD Present Mode"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={cx(
                  "flex-1 rounded-lg px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition",
                  view === value ? "bg-white text-ipn shadow-sm" : "text-zinc-600 hover:text-ipn",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <button
              type="button"
              onClick={() => setProposeOpen(true)}
              aria-label="Propose Updates from Meeting Notes"
              className="btn btn-primary btn-sm"
            >
              <svg aria-hidden viewBox="0 0 16 16">
                <path d="M8 1.5l1.6 3.9 3.9 1.6-3.9 1.6L8 12.5 6.4 8.6 2.5 7l3.9-1.6z" fill="currentColor" />
              </svg>
              <span className="sm:hidden">Propose updates</span>
              <span className="hidden sm:inline">Propose Updates from Meeting Notes</span>
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
            >
              Reset demo data
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {view === "workspace" ? (
          <Workspace
            state={state}
            filter={filter}
            onFilterChange={setFilter}
            expanded={expanded}
            onToggleExpanded={toggleExpanded}
            onOpenProject={openProject}
            focusRequest={focusRequest}
          />
        ) : (
          <PresentMode
            state={state}
            index={slideIndex}
            onIndexChange={setSlideIndex}
            onOpenProject={openProject}
          />
        )}
      </main>

      <ProposeUpdatesModal
        open={proposeOpen}
        onClose={() => setProposeOpen(false)}
        state={state}
        onApplied={(count) => {
          setProposeOpen(false)
          notify(`Applied ${count} update${count === 1 ? "" : "s"} from meeting notes.`)
        }}
      />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3">
        {toast ? (
          <p
            key={toast.id}
            data-testid="toast"
            className="rounded-xl bg-plum px-4 py-2.5 text-sm font-medium text-white shadow-lg"
          >
            {toast.text}
          </p>
        ) : null}
      </div>
    </div>
  )
}
