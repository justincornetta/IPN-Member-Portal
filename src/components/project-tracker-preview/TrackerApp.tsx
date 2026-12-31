"use client"

import Image from "next/image"
import { useMemo, useState } from "react"
import { ArrowPathIcon } from "@heroicons/react/16/solid"
import { plural } from "@/lib/project-tracker-preview/format"
import { SOT } from "@/lib/project-tracker-preview/model"
import { groupFlagged, groupProjects, groupTasks, needsAttention, scopeProjects, scopeTasks, sortProjects, sortTasks, taskNeedsAttention } from "@/lib/project-tracker-preview/selectors"
import { openDecisions } from "@/lib/project-tracker-preview/signals"
import { useHydrated, useTracker, useUiSearch } from "@/lib/project-tracker-preview/store"
import { isGroupedView, parseUi, type UiState } from "@/lib/project-tracker-preview/ui-state"
import BoardMode from "./BoardMode"
import { clearFilters, FilterBar, LensPicker, Summary, ViewTabs } from "./Controls"
import GranolaDemo from "./GranolaDemo"
import Guide from "./Guide"
import MyWork from "./MyWork"
import ProjectTable, { type GroupStyle } from "./ProjectTable"
import RecordDrawer from "./RecordDrawer"
import SyncLogDrawer from "./SyncLogDrawer"
import TaskTable from "./TaskTable"
import { Toaster } from "./toast"

const LOOK: Partial<Record<UiState["view"], GroupStyle>> = { status: "status", owner: "owner" }
const HIDE: Partial<Record<UiState["view"], string>> = { owner: "owner", "sot-priority": "sotPriority", "task-force": "taskForce" }

function Empty({ ui }: { ui: UiState }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-sm text-zinc-700">
      <p>Nothing matches these filters.</p>
      <button type="button" className="mt-2 font-medium text-ipn hover:underline" onClick={clearFilters}>
        Clear filters{ui.taskForce ? ` in ${ui.taskForce}` : ""}
      </button>
    </div>
  )
}

function GroupedView({ ui }: { ui: UiState }) {
  const { projects, tasks } = useTracker()
  const look = LOOK[ui.view] ?? "plain"
  if (ui.records === "tasks") {
    const shown = scopeTasks(tasks, ui).filter((t) => ui.taskStatuses.includes(t.status))
    if (!shown.length) return <Empty ui={ui} />
    return <TaskTable groups={groupTasks(sortTasks(shown, ui.sort), ui.view, ui.taskStatuses)} look={look} lens={ui.taskForce} />
  }
  const shown = scopeProjects(projects, ui).filter((p) => ui.statuses.includes(p.status))
  if (!shown.length) return <Empty ui={ui} />
  return (
    <ProjectTable
      groups={groupProjects(sortProjects(shown, ui.sort), ui.view, ui.statuses)}
      look={look}
      lens={ui.taskForce}
      hideColumn={HIDE[ui.view]}
      rankMode={ui.taskForce === SOT && ui.sort === "rank"}
    />
  )
}

function FlaggedView({ ui }: { ui: UiState }) {
  const state = useTracker()
  const { projects, tasks } = state
  const shown = sortProjects(scopeProjects(projects, ui).filter((p) => ui.statuses.includes(p.status) && needsAttention(state, p)), "health")
  const decisions = openDecisions(state.decisions, shown).length
  const shownTasks = sortTasks(scopeTasks(tasks, ui).filter(taskNeedsAttention), "target")
  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-lg font-semibold text-plum">Projects that need a director ({shown.length})</h2>
        <p className="mb-2.5 text-[13px] text-zinc-600">
          {decisions > 0 && `${plural(decisions, "BoD decision")} needed. `}
          A project is listed under every flag that is true of it, so it can appear more than once.
        </p>
        {shown.length ? <ProjectTable groups={groupFlagged(state, shown)} lens={ui.taskForce} /> : <p className="text-sm text-zinc-600">No flagged projects and no Red health here.</p>}
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-plum">Flagged or blocked tasks ({shownTasks.length})</h2>
        {shownTasks.length ? (
          <TaskTable
            lens={ui.taskForce}
            groups={[
              { key: "blocked", label: "Blocked", items: shownTasks.filter((t) => t.status === "Blocked") },
              { key: "flagged", label: "Flagged", items: shownTasks.filter((t) => t.status !== "Blocked") },
            ].filter((g) => g.items.length)}
          />
        ) : (
          <p className="text-sm text-zinc-600">No flagged or blocked tasks here.</p>
        )}
      </section>
    </div>
  )
}

export default function TrackerApp({ initialSearch }: { initialSearch: string }) {
  const search = useUiSearch(initialSearch)
  const ui = useMemo(() => parseUi(search), [search])
  const { syncLog } = useTracker()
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
          <span className="h-5 w-px bg-zinc-300" aria-hidden="true" />
          <p className="truncate font-display text-[15px] font-semibold text-plum">Project Tracker</p>
          <span className="hidden rounded-md bg-ipn-soft px-2 py-0.5 text-xs font-medium text-ipn-dark sm:inline">Prototype</span>
          <button type="button" onClick={() => setShowLog(true)} className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-[13px] font-medium text-zinc-700 transition hover:border-ipn hover:text-ipn">
            <ArrowPathIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Notion Sync Log:</span>
            <span className="tabular-nums">{plural(syncLog.length, "patch", "patches")}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-5 sm:px-6">
        <div inert={fullScreen} className="space-y-6">
          <LensPicker ui={ui} heading={lists || ui.view === "my-work"} />
          {lists && <Summary ui={ui} />}
          <ViewTabs ui={ui} />
          {(lists || ui.view === "my-work") && <FilterBar ui={ui} />}
        </div>

        <div className="mt-5">
          {isGroupedView(ui.view) && <GroupedView key={`${ui.view}-${ui.records}`} ui={ui} />}
          {ui.view === "flagged" && <FlaggedView ui={ui} />}
          {ui.view === "my-work" && <MyWork ui={ui} />}
          {onBoard && <BoardMode ui={ui} presenting={presenting} setPresenting={setPresenting} />}
          {ui.view === "granola" && <GranolaDemo ui={ui} />}
          {ui.view === "guide" && <Guide />}
        </div>

        <p inert={fullScreen} className="mt-10 max-w-3xl text-[13px] leading-relaxed text-zinc-600">
          Prototype for review. Names, owners, starting statuses, and links are from Notion on Dec 23, 2026. Fields that are blank in Notion hold sample values. Edits stay in this browser and nothing is written to Notion.
        </p>
      </main>

      {hydrated && <RecordDrawer ui={ui} />}
      {showLog && <SyncLogDrawer onClose={() => setShowLog(false)} />}
      <Toaster />
    </div>
  )
}
