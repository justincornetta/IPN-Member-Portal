"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowLeftIcon, ArrowRightIcon, ArrowsPointingInIcon, ArrowsPointingOutIcon } from "@heroicons/react/16/solid"
import { formatDate, plural, slipDays } from "@/lib/project-tracker-preview/format"
import { isOpen, TASK_FORCES } from "@/lib/project-tracker-preview/model"
import { directorsOf, notesFor } from "@/lib/project-tracker-preview/seed"
import { needsAttention, sortProjects } from "@/lib/project-tracker-preview/selectors"
import { allDependencies, openDecisions, resolvedDecisions, type Dependency, type ProjectDecision } from "@/lib/project-tracker-preview/signals"
import { setUi, useTracker } from "@/lib/project-tracker-preview/store"
import type { Project, TaskForce } from "@/lib/project-tracker-preview/types"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import { OpenDecision, ResolvedDecisions } from "./Decisions"
import { DependencyList, ProjectButton } from "./Dependencies"
import { HealthCounts, HealthInfo } from "./health"
import { changeTaskForce, DECISIONS_ID } from "./navigate"
import ProjectTable from "./ProjectTable"
import { HealthLabel, onRowClick, RowCue, SlipBadge } from "./ui"

const openProject = (project: Project) => setUi({ open: { kind: "project", id: project.id } })

function Panel({ title, note, decision = false, id, className = "", children }: { title: string; note?: ReactNode; /** The one tinted panel: what the BoD has to settle. */ decision?: boolean; id?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-2xl p-5 ${decision ? "bg-[#fff3c4]" : "bg-white"} ${className}`}>
      <div className="flex flex-wrap items-center gap-x-2">
        <h2 id={id} tabIndex={-1} className="scroll-mt-24 text-base font-semibold text-plum outline-none">
          {title}
        </h2>
        {note}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** Shows what matters most first, so a slide fits one screen. The rest is one click away. */
function Top<T>({ items, limit, what, children }: { items: T[]; limit: number; what: string; children: (shown: T[]) => ReactNode }) {
  const [all, setAll] = useState(false)
  return (
    <>
      {children(all ? items : items.slice(0, limit))}
      {items.length > limit && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-2 rounded text-[13px] font-semibold text-ipn hover:underline">
          {all ? "Show fewer" : `Show all ${items.length} ${what}`}
        </button>
      )}
    </>
  )
}

function DecisionsPanel({ projects, showTaskForce = false }: { projects: Project[]; showTaskForce?: boolean }) {
  const { decisions } = useTracker()
  const open = openDecisions(decisions, projects)
  const from = (d: ProjectDecision) => <ProjectButton project={d.project} withTaskForce={showTaskForce} />
  return (
    <Panel id={DECISIONS_ID} decision title="BoD decisions needed" className="lg:col-span-4">
      {open.length ? (
        <ol className="space-y-4">
          {open.map((d) => (
            <li key={d.id}>
              <OpenDecision decision={d}>{from(d)}</OpenDecision>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-zinc-700">No decisions are waiting on the BoD.</p>
      )}
      <ResolvedDecisions decisions={resolvedDecisions(decisions, projects)} context={from} />
    </Panel>
  )
}

function SupportAsks({ projects, showTaskForce = false, limit }: { projects: Project[]; showTaskForce?: boolean; limit: number }) {
  const asks = projects.flatMap((project) => (notesFor(project.id).supportAsks ?? []).map((ask) => ({ project, ask })))
  if (!asks.length) return null
  return (
    <Panel title="General support asks" className="self-start lg:col-span-4 lg:row-start-2">
      <Top items={asks} limit={limit} what="asks">
        {(shown) => (
          <ul className="space-y-3">
            {shown.map(({ project, ask }) => (
              <li key={ask} className="text-sm leading-snug text-zinc-800">
                {ask}
                <span className="mt-0.5 block text-[13px]">
                  <ProjectButton project={project} withTaskForce={showTaskForce} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Top>
    </Panel>
  )
}

/** Only shown when some date does not fit. */
function ConflictNote({ dependencies }: { dependencies: Dependency[] }) {
  const count = dependencies.filter((d) => d.lateDays > 0).length
  return count > 0 && <span className="text-[13px] font-medium text-rose-700">{plural(count, "date conflict")}</span>
}

function ExecutiveBrief({ projects, all }: { projects: Project[]; all: Project[] }) {
  const watch = sortProjects(projects.filter((p) => p.health === "Red" || p.health === "Yellow"), "health")
  const accomplishments = all.filter((p) => p.status !== "Archived").flatMap((project) => (notesFor(project.id).accomplishments ?? []).map((text) => ({ project, text })))
  const launches = sortProjects(projects.filter((p) => p.targetDate), "slip")
  const undated = projects.length - launches.length
  const risks = sortProjects(projects, "health").flatMap((project) => (notesFor(project.id).risks ?? []).map((r) => ({ project, ...r })))
  const metrics = projects.flatMap((project) => (notesFor(project.id).metrics ?? []).map((m) => ({ project, ...m })))

  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-12">
        <Panel title="Health" note={<HealthInfo />} className="lg:col-span-5">
          <HealthCounts projects={projects} />
          {watch.length > 0 && (
            <div className="mt-4">
              <Top items={watch} limit={4} what="Red and Yellow projects">
                {(shown) => (
                  <ul className="space-y-3">
                    {shown.map((p) => (
                      <li key={p.id} className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-2 text-sm leading-snug">
                        <span>
                          <HealthLabel health={p.health!} />
                        </span>
                        <div className="min-w-0">
                          <ProjectButton project={p} />
                          {p.latestUpdate && <p className="mt-0.5 truncate text-[13px] text-zinc-600" title={p.latestUpdate}>{p.latestUpdate}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Top>
            </div>
          )}
        </Panel>

        <Panel title="Target dates" className="lg:col-span-7">
          {launches.length > 0 && (
            <Top items={launches} limit={8} what="target dates">
              {(shown) => (
                <table className="w-full table-fixed text-left text-sm">
                  <colgroup>
                    <col />
                    <col className="w-20 sm:w-28" />
                    <col className="w-28 sm:w-36" />
                    <col className="w-6" />
                  </colgroup>
                  <thead className="text-xs text-zinc-600">
                    <tr>
                      <th scope="col" className="pb-1.5 font-medium">Project</th>
                      <th scope="col" className="pb-1.5 font-medium">Original</th>
                      <th scope="col" className="pb-1.5 font-medium">Current</th>
                      <th scope="col" aria-label="Open project" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {shown.map((p) => (
                      <tr key={p.id} onClick={onRowClick(() => openProject(p))} className="group cursor-pointer leading-snug hover:bg-ipn-light/60">
                        <td className="py-2 pr-3">
                          <button type="button" onClick={() => openProject(p)} className="rounded text-left font-medium text-plum group-hover:text-ipn">
                            {p.name}
                          </button>
                        </td>
                        <td className="py-2 tabular-nums text-zinc-600">{formatDate(p.originalTargetDate, false)}</td>
                        <td className="py-2 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            {formatDate(p.targetDate, false)}
                            <SlipBadge days={slipDays(p)} />
                          </span>
                        </td>
                        <td>
                          <RowCue />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Top>
          )}
          {undated > 0 && <p className="mt-2 text-[13px] text-zinc-600">{plural(undated, "project has", "projects have")} no target date.</p>}
        </Panel>
      </div>

      <div className="grid gap-3 lg:auto-cols-fr lg:grid-flow-col">
        {accomplishments.length > 0 && (
          <Panel title="Accomplishments">
            <Top items={accomplishments} limit={3} what="accomplishments">
              {(shown) => (
                <ul className="space-y-3">
                  {shown.map((a) => (
                    <li key={a.text} className="text-sm leading-snug text-zinc-900">
                      {a.text}
                      <span className="mt-0.5 block text-[13px]">
                        <ProjectButton project={a.project} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Top>
          </Panel>
        )}
        {risks.length > 0 && (
          <Panel title="Risks and mitigations">
            <Top items={risks} limit={3} what="risks">
              {(shown) => (
                <ul className="space-y-3">
                  {shown.map((r) => (
                    <li key={r.risk} className="text-sm leading-snug">
                      <p className="font-medium text-zinc-900">{r.risk}</p>
                      <p className="mt-0.5 text-zinc-700">Plan: {r.mitigation}</p>
                      <p className="mt-0.5 text-[13px]">
                        <ProjectButton project={r.project} />
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Top>
          </Panel>
        )}
        {metrics.length > 0 && (
          <Panel title="Success metrics">
            <Top items={metrics} limit={3} what="metrics">
              {(shown) => (
                <table className="w-full text-left text-sm leading-snug">
                  <thead className="text-xs text-zinc-600">
                    <tr>
                      <th scope="col" className="pb-1.5 font-medium">Metric</th>
                      <th scope="col" className="pb-1.5 pl-3 font-medium">Now</th>
                      <th scope="col" className="pb-1.5 pl-3 font-medium">Target</th>
                    </tr>
                  </thead>
                  <tbody className="align-top">
                    {shown.map((m) => (
                      <tr key={m.label}>
                        <td className="py-1.5">{m.label}</td>
                        <td className="py-1.5 pl-3">{m.current}</td>
                        <td className="py-1.5 pl-3 font-medium text-plum">{m.target}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Top>
          </Panel>
        )}
      </div>
    </div>
  )
}

function DecisionsPage({ taskForce, projects, dependencies }: { taskForce: TaskForce; projects: Project[]; dependencies: Dependency[] }) {
  const state = useTracker()
  const cross = dependencies.filter((d) => d.crossTaskForce && (d.waiting.taskForce === taskForce || d.upstream?.taskForce === taskForce))
  const byNeed = sortProjects(projects, "health").sort((a, b) => Number(needsAttention(state, b)) - Number(needsAttention(state, a)))

  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
      <DecisionsPanel projects={projects} />
      <div className="min-w-0 space-y-5 lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1">
        {cross.length > 0 && (
          <Panel title="Dependencies between task forces" note={<ConflictNote dependencies={cross} />}>
            <Top items={cross} limit={3} what="dependencies">
              {(shown) => <DependencyList dependencies={shown} />}
            </Top>
          </Panel>
        )}
        {projects.length > 0 && (
          <section>
            <h2 className="mb-2 text-base font-semibold text-plum">Projects</h2>
            <Top items={byNeed} limit={6} what="open projects">
              {(shown) => <ProjectTable headless readOnly lens={taskForce} only={["name", "status", "health", "owner", "target", "flag", "open"]} groups={[{ key: "open", label: "Projects", items: shown }]} />}
            </Top>
          </section>
        )}
      </div>
      <SupportAsks projects={projects} limit={3} />
    </div>
  )
}

const STATS = [
  { key: "decisions", label: "Decisions needed" },
  { key: "waiting", label: "Waiting on others" },
  { key: "holding", label: "Others waiting on it" },
  { key: "slipped", label: "Targets slipped" },
] as const

function Rollup({ projects, dependencies }: { projects: Project[]; dependencies: Dependency[] }) {
  const { decisions } = useTracker()
  const cross = dependencies.filter((d) => d.crossTaskForce)
  const within = dependencies.filter((d) => !d.crossTaskForce)
  const rows = TASK_FORCES.map((tf) => {
    const mine = projects.filter((p) => p.taskForce === tf.name)
    return {
      ...tf,
      mine,
      decisions: openDecisions(decisions, mine).length,
      waiting: cross.filter((d) => d.waiting.taskForce === tf.name).length,
      holding: cross.filter((d) => d.upstream?.taskForce === tf.name).length,
      slipped: mine.filter((p) => slipDays(p) > 0).length,
    }
  })
  const row = "lg:grid-cols-[1.5fr_1.5fr_repeat(4,0.6fr)_1rem]"
  const openBrief = (taskForce: TaskForce) => changeTaskForce(taskForce, { page: 1 })

  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
      <DecisionsPanel projects={projects} showTaskForce />
      <div className="min-w-0 space-y-3 lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1">
        <Panel title="Task forces">
          <div className={`hidden items-end gap-3 pb-1.5 text-xs leading-tight text-zinc-600 lg:grid ${row}`}>
            <span>Task force</span>
            <span className="flex items-end gap-1">
              Health of open projects
              <HealthInfo />
            </span>
            {STATS.map((s) => <span key={s.key}>{s.label}</span>)}
          </div>
          <ul className="divide-y divide-zinc-200">
            {rows.map((r) => (
              <li key={r.slug} onClick={onRowClick(() => openBrief(r.name))} className={`group grid cursor-pointer grid-cols-2 gap-x-3 gap-y-2 py-3 hover:bg-ipn-light/60 lg:items-center lg:py-2.5 ${row}`}>
                <button type="button" onClick={() => openBrief(r.name)} className="col-span-2 rounded text-left text-sm font-semibold leading-snug text-plum group-hover:text-ipn lg:col-span-1">
                  {r.name}
                </button>
                <div className="col-span-2 lg:col-span-1">
                  <HealthCounts projects={r.mine} />
                </div>
                {STATS.map((s) => (
                  <p key={s.key} className={`text-sm tabular-nums ${r[s.key] ? "font-semibold text-plum" : "text-zinc-500"}`}>
                    {r[s.key]} <span className="text-[13px] font-normal text-zinc-600 lg:sr-only">{s.label.toLowerCase()}</span>
                  </p>
                ))}
                <span className="hidden lg:block">
                  <RowCue />
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        {dependencies.length > 0 && (
          <Panel title="Dependencies between task forces" note={<ConflictNote dependencies={cross} />}>
            {cross.length ? <DependencyList dependencies={cross} /> : <p className="text-sm text-zinc-600">No task force is waiting on another.</p>}
            {within.length > 0 && (
              <details className="mt-3">
                <summary className="w-fit cursor-pointer rounded text-[13px] font-semibold text-ipn hover:underline">{within.length} more inside one task force</summary>
                <div className="mt-3">
                  <DependencyList dependencies={within} />
                </div>
              </details>
            )}
          </Panel>
        )}
      </div>
      <SupportAsks projects={projects} showTaskForce limit={5} />
    </div>
  )
}

type Slide = { taskForce: TaskForce | null; page: 1 | 2 }
const SLIDES: Slide[] = [{ taskForce: null, page: 1 }, ...TASK_FORCES.flatMap((tf) => [{ taskForce: tf.name, page: 1 as const }, { taskForce: tf.name, page: 2 as const }])]

export default function BoardMode({ ui, presenting, setPresenting }: { ui: UiState; presenting: boolean; setPresenting: (on: boolean) => void }) {
  const state = useTracker()
  const stageRef = useRef<HTMLDivElement>(null)
  const index = Math.max(0, SLIDES.findIndex((s) => s.taskForce === ui.taskForce && (s.taskForce === null || s.page === ui.page)))
  const drawerOpen = ui.open !== null
  const go = (next: number) => {
    if (!SLIDES[next]) return
    changeTaskForce(SLIDES[next].taskForce, { page: SLIDES[next].page })
    stageRef.current?.scrollTo({ top: 0 })
  }

  useEffect(() => {
    if (!presenting || drawerOpen) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    function onKeyDown(event: KeyboardEvent) {
      if ((event.target as HTMLElement).closest("select, input, textarea")) return
      const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key]
      if (event.key === "Escape") setPresenting(false)
      else if (step && SLIDES[index + step]) {
        event.preventDefault()
        const { taskForce, page } = SLIDES[index + step]
        changeTaskForce(taskForce, { page })
        stageRef.current?.scrollTo({ top: 0 })
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.body.style.overflow = overflow
    }
  }, [presenting, drawerOpen, index, setPresenting])

  const all = state.projects.filter((p) => !ui.taskForce || p.taskForce === ui.taskForce)
  const openProjects = all.filter((p) => isOpen(p.status))
  const dependencies = allDependencies(state)
  /* A page with little on it can use bigger type, which helps on a shared screen. */
  const roomy = presenting && ui.taskForce !== null && openProjects.length <= 3

  return (
    <div ref={stageRef} data-stage className={presenting ? "fixed inset-0 z-50 overflow-y-auto bg-zinc-50" : ""}>
      <div className={presenting ? "sticky top-0 z-10 bg-plum" : "rounded-2xl bg-plum"}>
        <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 text-white ${presenting ? "mx-auto max-w-[1440px] px-4 py-2.5 sm:px-6" : "px-5 py-4 sm:px-6"}`}>
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="text-xl font-semibold leading-tight">{ui.taskForce ?? "All Task Forces"}</h1>
            {ui.taskForce && <p className="mt-0.5 text-sm text-white/75">Led by {directorsOf(ui.taskForce).join(" and ")}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ui.taskForce && (
              <div role="group" aria-label="Page" className="flex rounded-xl bg-white/10 p-1">
                {([1, 2] as const).map((page) => (
                  <button key={page} type="button" aria-current={ui.page === page ? "page" : undefined} onClick={() => setUi({ page })} className={`h-8 rounded-lg px-3 text-sm font-medium transition focus-visible:outline-white ${ui.page === page ? "bg-sun text-plum" : "text-white hover:bg-white/10"}`}>
                    {page === 1 ? "Brief" : "Decisions and projects"}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-1">
              <button type="button" disabled={index === 0} onClick={() => go(index - 1)} aria-label="Previous page" className="btn btn-sm btn-on-dark focus-visible:outline-white">
                <ArrowLeftIcon aria-hidden="true" />
              </button>
              <span className="min-w-14 text-center text-sm tabular-nums text-white/80">
                {index + 1} of {SLIDES.length}
              </span>
              <button type="button" disabled={index === SLIDES.length - 1} onClick={() => go(index + 1)} aria-label="Next page" className="btn btn-sm btn-on-dark focus-visible:outline-white">
                <ArrowRightIcon aria-hidden="true" />
              </button>
            </div>
            <button type="button" onClick={() => setPresenting(!presenting)} className="btn btn-sm btn-on-dark focus-visible:outline-white">
              {presenting ? <ArrowsPointingInIcon aria-hidden="true" /> : <ArrowsPointingOutIcon aria-hidden="true" />}
              {presenting ? "Exit" : "Full screen"}
            </button>
          </div>
        </div>
      </div>

      <div key={index} className={`mt-3 ${presenting ? "mx-auto max-w-[1440px] px-4 pb-3 sm:px-6" : ""} ${roomy ? "lg:[zoom:1.15]" : ""}`}>
        {!ui.taskForce ? (
          <Rollup projects={openProjects} dependencies={dependencies} />
        ) : ui.page === 1 ? (
          <ExecutiveBrief projects={openProjects} all={all} />
        ) : (
          <DecisionsPage taskForce={ui.taskForce} projects={openProjects} dependencies={dependencies} />
        )}
        {presenting && <p className="mt-3 text-xs text-zinc-600">Prototype. Everything except names, owners, and statuses is sample content.</p>}
      </div>
    </div>
  )
}
