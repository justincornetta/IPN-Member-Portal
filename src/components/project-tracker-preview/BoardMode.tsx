"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowLeftIcon, ArrowRightIcon, ArrowsPointingInIcon, ArrowsPointingOutIcon } from "@heroicons/react/16/solid"
import { formatDate, plural, slipDays } from "@/lib/project-tracker-preview/format"
import { FLAGS, isOpen, TASK_FORCES, taskForceShort } from "@/lib/project-tracker-preview/model"
import { directorsOf, notesFor } from "@/lib/project-tracker-preview/seed"
import { needsAttention, sortProjects } from "@/lib/project-tracker-preview/selectors"
import { allDependencies, openDecisions, resolvedDecisions, signalsFor, type Dependency, type ProjectDecision } from "@/lib/project-tracker-preview/signals"
import { setUi, useTracker } from "@/lib/project-tracker-preview/store"
import type { Project, TaskForce } from "@/lib/project-tracker-preview/types"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import { OpenDecision, ResolvedDecisions } from "./Decisions"
import { DependencyList, ProjectButton } from "./Dependencies"
import { HealthBar, HealthLegend } from "./health"
import { changeTaskForce, DECISIONS_ID } from "./navigate"
import ProjectTable from "./ProjectTable"
import { FlagPill, HealthPill } from "./ui"

type Tone = "plain" | "decision" | "quiet"

function Panel({ title, note, tone = "plain", id, className = "", children }: { title: string; note?: ReactNode; tone?: Tone; id?: string; className?: string; children: ReactNode }) {
  const box = { plain: "border-zinc-200 bg-white", decision: "border-sun-dark bg-[#fff8df]", quiet: "border-dashed border-zinc-300 bg-zinc-50" }[tone]
  return (
    <section className={`min-w-0 rounded-2xl border p-4 ${box} ${className}`}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id={id} tabIndex={-1} className="scroll-mt-24 text-base font-semibold text-plum outline-none">
          {title}
        </h2>
        {note && <p className="text-[13px] text-zinc-600">{note}</p>}
      </div>
      <div className="mt-2.5">{children}</div>
    </section>
  )
}

const Nothing = ({ children }: { children: ReactNode }) => <p className="text-sm text-zinc-600">{children}</p>

/** Shows what matters most first, so a slide fits one screen. The rest is one click away. */
function Top<T>({ items, limit, what, children }: { items: T[]; limit: number; what: string; children: (shown: T[]) => ReactNode }) {
  const [all, setAll] = useState(false)
  return (
    <>
      {children(all ? items : items.slice(0, limit))}
      {items.length > limit && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-2 rounded text-[13px] font-semibold text-ipn hover:underline">
          {all ? `Show the first ${limit}` : `Show all ${items.length} ${what}`}
        </button>
      )}
    </>
  )
}

function DecisionsPanel({ projects, showTaskForce = false, className }: { projects: Project[]; showTaskForce?: boolean; className?: string }) {
  const { decisions } = useTracker()
  const open = openDecisions(decisions, projects)
  const from = (d: ProjectDecision) => (
    <>
      . <ProjectButton project={d.project} />
      {showTaskForce && !d.project.name.includes(taskForceShort(d.project.taskForce)) && `, ${taskForceShort(d.project.taskForce)}`}
    </>
  )
  return (
    <Panel id={DECISIONS_ID} tone="decision" title="BoD Decisions Needed" note={open.length ? `${open.length} open. Settle these in the meeting.` : undefined} className={className}>
      {open.length ? (
        <ol className="divide-y divide-sun-dark/40">
          {open.map((d) => (
            <li key={d.id} className="py-2 first:pt-0 last:pb-0">
              <OpenDecision decision={d}>{from(d)}</OpenDecision>
            </li>
          ))}
        </ol>
      ) : (
        <Nothing>No decisions are waiting on the BoD.</Nothing>
      )}
      <ResolvedDecisions decisions={resolvedDecisions(decisions, projects)} context={from} />
    </Panel>
  )
}

function SupportAsks({ projects, showTaskForce = false, limit, wide = false, className }: { projects: Project[]; showTaskForce?: boolean; limit: number; wide?: boolean; className?: string }) {
  const asks = projects.flatMap((project) => (notesFor(project.id).supportAsks ?? []).map((ask) => ({ project, ask })))
  return (
    <Panel tone="quiet" title="General Support Asks" note="No BoD decision needed." className={className}>
      {asks.length ? (
        <Top items={asks} limit={limit} what="asks">
          {(shown) => (
            <ul className={wide ? "grid gap-x-8 gap-y-2 md:grid-cols-2" : "space-y-2"}>
              {shown.map(({ project, ask }) => (
                <li key={ask} className="text-sm leading-snug text-zinc-800">
                  {ask}
                  <span className="block text-[13px] text-zinc-600">
                    <ProjectButton project={project} className="font-normal!" />
                    {showTaskForce && !project.name.includes(taskForceShort(project.taskForce)) && `, ${taskForceShort(project.taskForce)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Top>
      ) : (
        <Nothing>No support asks right now.</Nothing>
      )}
    </Panel>
  )
}

const conflictCount = (dependencies: Dependency[]) => dependencies.filter((d) => d.lateDays > 0).length

function ExecutiveBrief({ projects, all }: { projects: Project[]; all: Project[] }) {
  const watch = sortProjects(projects.filter((p) => p.health === "Red" || p.health === "Yellow"), "health")
  const unrated = projects.filter((p) => !p.health).length
  const accomplishments = all.filter((p) => p.status !== "Archived").flatMap((project) => (notesFor(project.id).accomplishments ?? []).map((text) => ({ project, text })))
  const launches = sortProjects(projects.filter((p) => p.targetDate), "slip")
  const undated = projects.length - launches.length
  const slipped = launches.filter((p) => slipDays(p) > 0).length
  const risks = sortProjects(projects, "health").flatMap((project) => (notesFor(project.id).risks ?? []).map((r) => ({ project, ...r })))
  const metrics = projects.flatMap((project) => (notesFor(project.id).metrics ?? []).map((m) => ({ project, ...m })))

  return (
    <div className="grid gap-3 lg:grid-cols-12">
      <Panel title="Health snapshot" note={`${plural(projects.length, "open project")}${unrated ? `, ${unrated} not rated yet` : ""}`} className="lg:col-span-5">
        <HealthBar projects={projects} counts />
        <HealthLegend className="mt-2 border-t border-zinc-100 pt-2" />
        {watch.length > 0 && (
          <div className="mt-2.5 border-t border-zinc-100 pt-2.5">
            <Top items={watch} limit={4} what="Red and Yellow projects">
              {(shown) => (
                <ul className="space-y-2">
                  {shown.map((p) => (
                    <li key={p.id} className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-2 text-sm leading-snug">
                      <HealthPill health={p.health!} />
                      <div className="min-w-0">
                        <ProjectButton project={p} />
                        {p.latestUpdate && <p className="truncate text-[13px] text-zinc-600" title={p.latestUpdate}>{p.latestUpdate}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Top>
          </div>
        )}
      </Panel>

      <Panel title="Upcoming launches and target dates" note={`${slipped ? `${slipped} slipped, biggest first.` : "All on plan."}${undated ? ` ${undated} without a date.` : ""}`} className="lg:col-span-7">
        {launches.length ? (
          <Top items={launches} limit={8} what="target dates">
            {(shown) => (
              <table className="w-full table-fixed text-left text-sm">
                <colgroup>
                  <col />
                  <col className="w-[4.25rem] sm:w-24" />
                  <col className="w-[4.25rem] sm:w-24" />
                  <col className="w-[5.25rem] sm:w-28" />
                </colgroup>
                <thead className="text-xs text-zinc-500">
                  <tr>
                    <th scope="col" className="pb-1.5 font-medium">Project</th>
                    <th scope="col" className="pb-1.5 font-medium">Original</th>
                    <th scope="col" className="pb-1.5 font-medium">Current</th>
                    <th scope="col" className="pb-1.5 font-medium">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {shown.map((p) => {
                    const slip = slipDays(p)
                    return (
                      <tr key={p.id} className="align-top leading-snug">
                        <td className="py-1.5 pr-3"><ProjectButton project={p} /></td>
                        <td className={`py-1.5 tabular-nums ${slip ? "text-zinc-500 line-through" : "text-zinc-700"}`}>{formatDate(p.originalTargetDate, false)}</td>
                        <td className="py-1.5 font-semibold tabular-nums text-plum">{formatDate(p.targetDate, false)}</td>
                        <td className="py-1.5">
                          {slip ? <span className="whitespace-nowrap rounded-md bg-amber-100 px-1.5 py-0.5 text-[13px] font-semibold tabular-nums text-amber-900">+{plural(slip, "day")}</span> : <span className="text-[13px] text-zinc-600">On plan</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </Top>
        ) : (
          <Nothing>No target dates are set.</Nothing>
        )}
      </Panel>

      <Panel title="Accomplishments" className="lg:col-span-4">
        {accomplishments.length ? (
          <Top items={accomplishments} limit={3} what="accomplishments">
            {(shown) => (
              <ul className="space-y-2">
                {shown.map((a) => (
                  <li key={a.text} className="text-sm leading-snug text-zinc-900">
                    {a.text}
                    <span className="block text-[13px] text-zinc-600">{a.project.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </Top>
        ) : (
          <Nothing>None recorded yet.</Nothing>
        )}
      </Panel>

      <Panel title="Risks and mitigations" className="lg:col-span-5">
        {risks.length ? (
          <Top items={risks} limit={3} what="risks">
            {(shown) => (
              <ul className="divide-y divide-zinc-100">
                {shown.map((r) => (
                  <li key={r.risk} className="grid gap-x-4 gap-y-1 py-2 text-sm leading-snug first:pt-0 last:pb-0 sm:grid-cols-2">
                    <div>
                      <p className="font-medium text-zinc-900">{r.risk}</p>
                      <p className="text-[13px] text-zinc-600">{r.project.name}</p>
                    </div>
                    <p className="text-zinc-700">
                      <span className="font-medium text-zinc-900">Plan:</span> {r.mitigation}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Top>
        ) : (
          <Nothing>None recorded yet.</Nothing>
        )}
      </Panel>

      <Panel title="Success metrics" className="lg:col-span-3">
        {metrics.length ? (
          <Top items={metrics} limit={3} what="metrics">
            {(shown) => (
              <dl className="space-y-2 text-sm leading-snug">
                {shown.map((m) => (
                  <div key={m.label} className="min-w-0">
                    <dt className="text-zinc-800">{m.label}</dt>
                    <dd className="flex flex-wrap gap-x-4 font-semibold text-plum">
                      <span><span className="mr-1 text-[13px] font-normal text-zinc-600">Now</span>{m.current}</span>
                      <span><span className="mr-1 text-[13px] font-normal text-zinc-600">Target</span>{m.target}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </Top>
        ) : (
          <Nothing>None recorded yet.</Nothing>
        )}
      </Panel>
    </div>
  )
}

function DecisionsPage({ taskForce, projects, dependencies }: { taskForce: TaskForce; projects: Project[]; dependencies: Dependency[] }) {
  const state = useTracker()
  const cross = dependencies.filter((d) => d.crossTaskForce && (d.waiting.taskForce === taskForce || d.upstream?.taskForce === taskForce))
  const conflicts = conflictCount(cross)
  const flagged = FLAGS.map((f) => ({ flag: f.name, items: projects.filter((p) => signalsFor(state, p).includes(f.name)) })).filter((group) => group.items.length)
  const byNeed = sortProjects(projects, "health").sort((a, b) => Number(needsAttention(state, b)) - Number(needsAttention(state, a)))

  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
      <DecisionsPanel projects={projects} className="lg:col-span-4" />
      <div className="min-w-0 space-y-3 lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1">
        <Panel title="Flags & Cross-Task-Force Dependencies" note={conflicts ? <span className="font-semibold text-rose-700">{plural(conflicts, "date conflict")}</span> : undefined}>
          {flagged.length > 0 && (
            <ul className="mb-2.5 space-y-1.5 border-b border-zinc-200 pb-2.5">
              {flagged.map((group) => (
                <li key={group.flag} className="grid gap-x-3 gap-y-1 text-[13px] leading-snug sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                  <span><FlagPill flag={group.flag} /></span>
                  <span className="pt-0.5">
                    {group.items.map((p, index) => (
                      <span key={p.id}>
                        {index > 0 && ", "}
                        <ProjectButton project={p} />
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {cross.length ? (
            <Top items={cross} limit={3} what="dependencies">
              {(shown) => <DependencyList dependencies={shown} />}
            </Top>
          ) : (
            <Nothing>No cross-task-force dependencies.</Nothing>
          )}
        </Panel>

        <section>
          <div className="mb-1.5 flex flex-wrap items-baseline gap-x-3">
            <h2 className="text-base font-semibold text-plum">Projects</h2>
            <p className="text-[13px] text-zinc-600">Read-only here. Select a project to open it.</p>
          </div>
          {projects.length ? (
            <Top items={byNeed} limit={6} what="open projects">
              {(shown) => <ProjectTable headless readOnly lens={taskForce} only={["name", "status", "health", "owner", "target", "flag"]} groups={[{ key: "open", label: "Projects", items: shown }]} />}
            </Top>
          ) : (
            <Nothing>No open projects.</Nothing>
          )}
        </section>
      </div>
      <SupportAsks projects={projects} limit={3} className="self-start lg:col-span-4 lg:row-start-2" />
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
  const conflicts = conflictCount(cross)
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
  const row = "lg:grid-cols-[1.5fr_1.3fr_repeat(4,0.7fr)]"

  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
      <DecisionsPanel projects={projects} showTaskForce className="lg:col-span-4" />
      <div className="min-w-0 space-y-3 lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1">
        <Panel title="All five task forces" note="Select one to open its brief">
          <ul className="divide-y divide-zinc-200">
            <li aria-hidden="true" className={`hidden items-end gap-3 pb-1.5 text-xs leading-tight text-zinc-500 lg:grid ${row}`}>
              <span>Task force</span>
              <span>Health of open projects</span>
              {STATS.map((s) => <span key={s.key}>{s.label}</span>)}
            </li>
            {rows.map((r) => (
              <li key={r.slug} className={`grid grid-cols-2 gap-x-3 gap-y-3 py-4 lg:items-center lg:py-2 ${row}`}>
                <div className="col-span-2 lg:col-span-1">
                  <button type="button" onClick={() => changeTaskForce(r.name, { page: 1 })} className="rounded text-left text-sm font-semibold leading-snug text-plum underline decoration-zinc-300 underline-offset-4 hover:text-ipn hover:decoration-ipn">
                    {r.name}
                  </button>
                  <p className="text-[13px] text-zinc-600">{plural(r.mine.length, "open project")}</p>
                </div>
                <div className="col-span-2 lg:col-span-1">
                  <HealthBar projects={r.mine} counts />
                </div>
                {STATS.map((s) => (
                  <p key={s.key} className={`text-lg font-semibold tabular-nums ${r[s.key] ? "text-plum" : "text-zinc-400"}`}>
                    {r[s.key]}
                    <span className="block text-xs font-normal text-zinc-600 lg:sr-only">{s.label}</span>
                  </p>
                ))}
              </li>
            ))}
          </ul>
          <HealthLegend className="border-t border-zinc-200 pt-2.5" />
        </Panel>

        <Panel
          title="Cross-Task-Force Dependency Rollup"
          note={conflicts ? <><span className="font-semibold text-rose-700">{plural(conflicts, "date conflict")}</span>, listed first. The work is due after it is needed.</> : "Soonest first"}
        >
          {cross.length ? <DependencyList dependencies={cross} /> : <Nothing>No task force is waiting on another.</Nothing>}
          {within.length > 0 && (
            <details className="mt-3 border-t border-zinc-200 pt-2.5">
              <summary className="w-fit cursor-pointer rounded text-[13px] font-semibold text-ipn hover:underline">{within.length} more inside one task force</summary>
              <div className="mt-2.5">
                <DependencyList dependencies={within} />
              </div>
            </details>
          )}
        </Panel>
      </div>
      <SupportAsks projects={projects} showTaskForce limit={5} className="self-start lg:col-span-4 lg:row-start-2" />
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
  const directors = ui.taskForce ? directorsOf(ui.taskForce).join(" and ") : null

  return (
    <div ref={stageRef} data-stage className={presenting ? "fixed inset-0 z-50 overflow-y-auto bg-zinc-50" : ""}>
      <div className={presenting ? "sticky top-0 z-10 bg-plum" : "rounded-2xl bg-plum"}>
        <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 text-white ${presenting ? "mx-auto max-w-[1440px] px-4 py-2.5 sm:px-6" : "px-5 py-4 sm:px-6"}`}>
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="text-xl font-semibold leading-tight">{ui.taskForce ?? "All Task Forces"}</h1>
            <p className="mt-0.5 text-sm text-white/75">
              {ui.taskForce ? `${ui.page === 1 ? "Executive Brief" : "Decisions, Dependencies & Projects"}. Led by ${directors}.` : "What the BoD (Board of Directors) needs to decide, and who is waiting on whom."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ui.taskForce && (
              <div role="group" aria-label="Page" className="flex rounded-xl bg-white/10 p-1">
                {([1, 2] as const).map((page) => (
                  <button key={page} type="button" aria-current={ui.page === page ? "page" : undefined} onClick={() => setUi({ page })} className={`h-8 rounded-lg px-3 text-sm font-medium transition focus-visible:outline-white ${ui.page === page ? "bg-sun text-plum" : "text-white hover:bg-white/10"}`}>
                    {page === 1 ? "1. Brief" : "2. Decisions & Projects"}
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
        {!presenting && (ui.team || ui.owner) && <p className="mb-3 rounded-lg bg-ipn-soft px-3 py-2 text-[13px] text-ipn-dark">BoD Present Mode always shows the full picture. Your Team and Owner filters are not applied here.</p>}
        {!ui.taskForce ? (
          <Rollup projects={openProjects} dependencies={dependencies} />
        ) : ui.page === 1 ? (
          <ExecutiveBrief projects={openProjects} all={all} />
        ) : (
          <DecisionsPage taskForce={ui.taskForce} projects={openProjects} dependencies={dependencies} />
        )}
        <p className="mt-2.5 text-xs text-zinc-600">
          Sample content: health, targets, accomplishments, risks, metrics, asks, and decisions are placeholders for testing. Names, owners, and starting statuses come from Notion.
        </p>
      </div>
    </div>
  )
}
