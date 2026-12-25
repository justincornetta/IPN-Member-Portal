"use client"

import Image from "next/image"
import { useMemo, useState } from "react"
import { SOT } from "@/lib/project-tracker-preview/model"
import { groupFlagged, groupProjects, groupTasks, needsAttention, scopeProjects, scopeTasks, sortProjects, sortTasks, taskNeedsAttention } from "@/lib/project-tracker-preview/selectors"
import { useHydrated, useTracker, useUiSearch } from "@/lib/project-tracker-preview/store"
import { isGroupedView, parseUi, type UiState } from "@/lib/project-tracker-preview/ui-state"
import BoardMode from "./BoardMode"
import { clearFilters, FilterBar, LensPicker, Summary, ViewTabs } from "./Controls"
import GranolaDemo from "./GranolaDemo"
import Guide from "./Guide"
import MyWork from "./MyWork"
import ProjectTable from "./ProjectTable"
import RecordDrawer from "./RecordDrawer"
import SyncLogDrawer from "./SyncLogDrawer"
import TaskTable from "./TaskTable"
import { Toaster } from "./toast"

/* The column each view groups by, so rows do not repeat their heading. */
const GROUPED_BY: Partial<Record<UiState["view"], string>> = { status: "status", owner: "owner", "sot-priority": "sotPriority", "task-force": "taskForce" }

function Empty() {
  return (
    <div className="rounded-xl bg-white p-8 text-sm text-zinc-700">
      <p>Nothing matches these filters.</p>
      <button type="button" className="mt-2 font-medium text-ipn hover:underline" onClick={clearFilters}>
        Clear filters
      </button>
    </div>
  )
}

function GroupedView({ ui }: { ui: UiState }) {
  const { projects, tasks } = useTracker()
  const groupedBy = GROUPED_BY[ui.view]
  if (ui.records === "tasks") {
    const shown = scopeTasks(tasks, ui).filter((t) => ui.taskStatuses.includes(t.status))
    if (!shown.length) return <Empty />
    return <TaskTable groups={groupTasks(sortTasks(shown, ui.sort), ui.view, ui.taskStatuses)} groupedBy={groupedBy} lens={ui.taskForce} />
  }
  const shown = scopeProjects(projects, ui).filter((p) => ui.statuses.includes(p.status))
  if (!shown.length) return <Empty />
  return (
    <ProjectTable
      groups={groupProjects(sortProjects(shown, ui.sort), ui.view, ui.statuses)}
      lens={ui.taskForce}
      groupedBy={groupedBy}
      rankMode={ui.taskForce === SOT && ui.sort === "rank"}
    />
  )
}

function FlaggedView({ ui }: { ui: UiState }) {
  const state = useTracker()
  const { projects, tasks } = state
  const shown = sortProjects(scopeProjects(projects, ui).filter((p) => ui.statuses.includes(p.status) && needsAttention(state, p)), "health")
  const shownTasks = sortTasks(scopeTasks(tasks, ui).filter(taskNeedsAttention), "target")
  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-2 text-lg font-semibold text-plum">Projects</h2>
        {shown.length ? <ProjectTable groups={groupFlagged(state, shown)} groupedBy="flag" lens={ui.taskForce} /> : <p className="text-sm text-zinc-600">No flagged or Red projects.</p>}
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-plum">Tasks</h2>
        {shownTasks.length ? (
          <TaskTable
            lens={ui.taskForce}
            groups={[
              { key: "blocked", label: "Blocked", items: shownTasks.filter((t) => t.status === "Blocked") },
              { key: "flagged", label: "Flagged", items: shownTasks.filter((t) => t.status !== "Blocked") },
            ].filter((g) => g.items.length)}
          />
        ) : (
          <p className="text-sm text-zinc-600">No flagged or blocked tasks.</p>
        )}
      </section>
    </div>
  )
}

export default function TrackerApp({ initialSearch }: { initialSearch: string }) {
  const search = useUiSearch(initialSearch)
  const ui = useMemo(() => parseUi(search), [search])
  const hydrated = useHydrated()
  const [showLog, setShowLog] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const onBoard = ui.view === "board"
  const fullScreen = onBoard && presenting
  const lists = isGroupedView(ui.view) || ui.view === "flagged"

  return (
    <div className="min-h-dvh shrink-0 bg-zinc-50 text-zinc-800">
      <header inert={fullScreen} className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
          <Image src="/brand/ipn-logo-purple.png" alt="Intercollegiate Psychedelics Network" width={77} height={32} priority />
          <p className="truncate font-display text-base font-semibold text-plum">Project Tracker</p>
          <button type="button" onClick={() => setShowLog(true)} className="ml-auto h-9 shrink-0 rounded-lg px-2 text-[13px] font-medium text-zinc-700 transition hover:bg-ipn-soft hover:text-ipn">
            Notion Sync Log
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-5 sm:px-6">
        <div inert={fullScreen} className="space-y-4">
          {(lists || ui.view === "my-work") && <h1 className="sr-only">{ui.taskForce ?? "All Task Forces"}</h1>}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <LensPicker ui={ui} />
            {lists && <Summary ui={ui} />}
          </div>
          <ViewTabs ui={ui} />
          {(lists || ui.view === "my-work") && <FilterBar ui={ui} />}
        </div>

        <div className="mt-4">
          {isGroupedView(ui.view) && <GroupedView key={`${ui.view}-${ui.records}`} ui={ui} />}
          {ui.view === "flagged" && <FlaggedView ui={ui} />}
          {ui.view === "my-work" && <MyWork ui={ui} />}
          {onBoard && <BoardMode ui={ui} presenting={presenting} setPresenting={setPresenting} />}
          {ui.view === "granola" && <GranolaDemo ui={ui} />}
          {ui.view === "guide" && <Guide />}
        </div>

        <p inert={fullScreen} className="mt-8 text-[13px] text-zinc-600">
          Prototype using Notion data from Dec 23, 2026. Fields that are blank in Notion hold sample values. Your edits stay in this browser.
        </p>
      </main>

      {hydrated && <RecordDrawer ui={ui} />}
      {showLog && <SyncLogDrawer onClose={() => setShowLog(false)} />}
      <Toaster />
    </div>
  )
}
