"use client"

import { useEffect, type ReactNode } from "react"
import { recordDecision, toggleDependency } from "@/lib/bod-task-force/actions"
import { formatDate, formatShortDate } from "@/lib/bod-task-force/dates"
import {
  dependencyLabel,
  findTaskForce,
  projectsFor,
  taskForceSignals,
  upcomingLaunches,
} from "@/lib/bod-task-force/derive"
import type { DemoState, TaskForceId } from "@/lib/bod-task-force/types"
import { OwnerList, RagPill, SectionTitle, TargetRange, cx } from "./ui"
import { TF_IDS, TfBadge } from "./Workspace"

export type Slide =
  | { kind: "summary"; tfId: TaskForceId }
  | { kind: "projects"; tfId: TaskForceId }
  | { kind: "deps" }

export const SLIDES: Slide[] = [
  ...TF_IDS.flatMap((tfId): Slide[] => [
    { kind: "summary", tfId },
    { kind: "projects", tfId },
  ]),
  { kind: "deps" },
]

function slideTitle(state: DemoState, slide: Slide) {
  if (slide.kind === "deps") return "Cross-TF dependencies rollup"
  const tf = findTaskForce(state, slide.tfId)
  return `Task Force ${tf.id}: ${tf.name}, ${slide.kind === "summary" ? "summary" : "project updates"}`
}

/* ------------------------------------------------------------------ */

function SlideHeader({
  state,
  tfId,
  page,
}: {
  state: DemoState
  tfId: TaskForceId
  page: string
}) {
  const tf = findTaskForce(state, tfId)
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 bg-plum px-5 py-4 text-white sm:px-8 sm:py-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white/12 font-display text-lg font-bold text-white ring-1 ring-white/25">
          {tfId}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-white/70 uppercase">
            Task Force {tfId} · {page}
          </p>
          <h2 className="font-display text-xl leading-tight font-semibold sm:text-2xl">{tf.name}</h2>
          <p className="mt-1 text-sm text-white/80">
            Accountable Director: <span className="font-semibold text-white">{tf.accountable}</span>
            {tf.supportingRoles ? <span className="text-white/70"> · {tf.supportingRoles}</span> : null}
          </p>
        </div>
      </div>
      <p className="rounded-full bg-white/10 px-3 py-1 text-xs whitespace-nowrap text-white/85 ring-1 ring-white/15">
        Updated {formatDate(tf.updated)}
      </p>
    </header>
  )
}

function Block({
  title,
  children,
  className,
  testId,
}: {
  title: string
  children: ReactNode
  className?: string
  testId?: string
}) {
  return (
    <section data-testid={testId} className={cx("min-w-0 space-y-2", className)}>
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  )
}

function SignalTile({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("min-w-0 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5", className)}>
      <div className="font-display text-xl leading-none font-semibold text-plum">{children}</div>
      <p className="mt-1.5 text-[11px] leading-tight text-zinc-500">{label}</p>
    </div>
  )
}

function SummarySlide({ state, tfId }: { state: DemoState; tfId: TaskForceId }) {
  const tf = findTaskForce(state, tfId)
  const s = taskForceSignals(state, tfId)
  const milestones = upcomingLaunches(state, tfId).slice(0, 5)
  const deps = state.dependencies.filter(
    (d) => d.status === "Open" && (d.askingTf === tfId || d.providingTf === tfId),
  )

  return (
    <>
      <SlideHeader state={state} tfId={tfId} page="Page 1 · Summary" />
      <div className="space-y-5 px-5 py-5 sm:px-8 sm:py-6">
        <div
          data-testid="objective-signals"
          className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
          aria-label="Objective signals"
          role="group"
        >
          <SignalTile label="Project health (G / Y / R)" className="col-span-2 sm:col-span-1">
            <span className="text-emerald-700">{s.rag.Green}</span>
            <span className="px-1 text-zinc-300">/</span>
            <span className="text-amber-600">{s.rag.Yellow}</span>
            <span className="px-1 text-zinc-300">/</span>
            <span className="text-red-700">{s.rag.Red}</span>
          </SignalTile>
          <SignalTile label="Slipping projects">
            <span className={s.slipping > 0 ? "text-red-700" : undefined}>{s.slipping}</span>
          </SignalTile>
          <SignalTile label="Launches next 60 days">{s.launches}</SignalTile>
          <SignalTile label="Open cross-TF dependencies">{s.openDeps}</SignalTile>
          <SignalTile label="Open roles">{s.openRoles}</SignalTile>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5">
            <Block title="Key accomplishments">
              <ul className="space-y-1.5 text-sm text-zinc-800">
                {tf.accomplishments.map((a) => (
                  <li key={a} className="flex gap-2">
                    <span aria-hidden className="mt-0.5 text-emerald-600">✓</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </Block>
            <Block title="Upcoming milestones">
              {milestones.length === 0 ? (
                <p className="text-sm text-zinc-500">None in the next 60 days.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {milestones.map((m) => (
                    <li key={m.id} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-2">
                      <span className="font-semibold text-plum">{formatShortDate(m.date)}</span>
                      <span className="text-zinc-800">{m.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Block>
          </div>

          <div className="space-y-5">
            <Block title="Risks & mitigations">
              <ul className="space-y-2 text-sm">
                {tf.risks.map((r) => (
                  <li key={r.id} className="rounded-lg border border-zinc-200 px-3 py-2">
                    <p className="text-zinc-900">{r.risk}</p>
                    <p className="mt-0.5 text-zinc-600">
                      <span aria-hidden className="text-ipn">→ </span>
                      <span className="sr-only">Mitigation: </span>
                      {r.mitigation}
                    </p>
                  </li>
                ))}
              </ul>
            </Block>
            <Block title="Cross-TF dependencies">
              {deps.length === 0 ? (
                <p className="text-sm text-zinc-500">No open dependencies.</p>
              ) : (
                <ul className="space-y-1.5 text-sm text-zinc-800">
                  {deps.map((d) => {
                    const l = dependencyLabel(state, d)
                    const asking = d.askingTf === tfId
                    return (
                      <li key={d.id} className="flex gap-2">
                        <span
                          className={cx(
                            "mt-0.5 h-fit rounded px-1.5 text-[10px] font-semibold uppercase",
                            asking ? "bg-ipn-soft text-ipn-dark" : "bg-zinc-100 text-zinc-600",
                          )}
                        >
                          {asking ? "Needs" : "Gives"}
                        </span>
                        <span>
                          {asking
                            ? `${l.asking} needs ${d.need} from TF ${d.providingTf} by ${formatShortDate(d.by)}`
                            : `TF ${d.askingTf} / ${l.asking} needs ${d.need} from ${l.providing} by ${formatShortDate(d.by)}`}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Block>
          </div>

          <div className="space-y-5">
            <section
              data-testid="decisions-needed"
              aria-labelledby={`decisions-${tfId}`}
              className="rounded-xl border-2 border-sun-dark bg-sun/15 p-3.5"
            >
              <div className="flex flex-col items-start gap-1.5 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between">
                <h3 id={`decisions-${tfId}`} className="font-display text-sm font-semibold text-plum">
                  Decisions needed from BoD
                </h3>
                <span
                  data-testid="resolve-on-call"
                  className="rounded-full bg-plum px-2 py-0.5 text-[10px] font-semibold tracking-wide text-sun uppercase whitespace-nowrap"
                >
                  Resolve on call
                </span>
              </div>
              {tf.decisions.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-600">No decisions needed.</p>
              ) : (
                <ol className="mt-2 space-y-2.5">
                  {tf.decisions.map((d, i) => (
                    <li key={d.id} data-testid="decision-item" className="rounded-lg bg-white/80 p-2.5">
                      <p className="text-sm font-semibold text-zinc-900">
                        {i + 1}. {d.question}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600">{d.context}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Record decision: ${d.question}`}>
                        {d.options.map((option) => {
                          const chosen = d.resolution === option
                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={chosen}
                              onClick={() => recordDecision(tfId, d.id, chosen ? undefined : option)}
                              className={cx(
                                "rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                                chosen
                                  ? "border-plum bg-plum text-white"
                                  : "border-zinc-300 bg-white text-zinc-800 hover:border-ipn hover:text-ipn",
                              )}
                            >
                              {chosen ? "✓ " : ""}
                              {option}
                            </button>
                          )
                        })}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <Block title="Support needed">
              <ul className="list-disc space-y-1 pl-4 text-sm text-zinc-800 marker:text-ipn">
                {tf.support.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </Block>
          </div>
        </div>

        <Block title="Success metrics" testId="success-metrics">
          <div className="grid gap-2 sm:grid-cols-3">
            {tf.metrics.slice(0, 3).map((m) => (
              <div key={m.id} className="rounded-xl border border-zinc-200 px-3 py-2.5">
                <p className="text-sm font-semibold text-zinc-900">{m.name}</p>
                <dl className="mt-1.5 grid grid-cols-3 gap-1 text-xs">
                  <div>
                    <dt className="text-zinc-500">Baseline</dt>
                    <dd className="font-medium text-zinc-700">{m.baseline}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Target</dt>
                    <dd className="font-medium text-zinc-700">{m.target}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Current</dt>
                    <dd className="font-display text-sm font-semibold text-ipn">{m.current}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </Block>
      </div>
    </>
  )
}

function ProjectsSlide({
  state,
  tfId,
  onOpenProject,
}: {
  state: DemoState
  tfId: TaskForceId
  onOpenProject: (projectId: string) => void
}) {
  const projects = projectsFor(state, tfId)
  return (
    <>
      <SlideHeader state={state} tfId={tfId} page="Page 2 · Project updates" />
      <div className="px-3 py-4 sm:px-6 sm:py-5">
        <p className="mb-3 px-2 text-xs text-zinc-500">
          Select a project to open its tasks in the Leadership Workspace.
        </p>
        <ul className="grid gap-2.5 sm:hidden">
          {projects.map((p) => (
            <li
              key={p.id}
              data-testid="slide-project-row"
              data-project-id={p.id}
              className="rounded-2xl border border-zinc-200 bg-white"
            >
              <button
                type="button"
                onClick={() => onOpenProject(p.id)}
                className="w-full rounded-2xl p-3.5 text-left transition hover:bg-ipn-light/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipn"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 font-display text-[15px] leading-snug font-semibold text-plum">
                    {p.name}
                    <span className="sr-only">, open tasks in workspace</span>
                  </h3>
                  <span className="shrink-0" data-testid="card-rag">
                    <span className="sr-only">RAG Health: </span>
                    <RagPill rag={p.rag} size="sm" />
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
                  <div className="col-span-2 min-w-0" data-testid="card-lead">
                    <dt className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">Lead</dt>
                    <dd className="mt-0.5 min-w-0 flex flex-wrap break-words text-zinc-700">
                      <OwnerList owners={p.owners} />
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">Start</dt>
                    <dd className="mt-0.5 text-zinc-600">{p.start.label}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">Orig to current end</dt>
                    <dd className="mt-0.5"><TargetRange project={p} /></dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">Latest status</dt>
                    <dd className="mt-0.5 text-zinc-800">{p.status}</dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">Upcoming deliverables</dt>
                    <dd className="mt-0.5 text-zinc-700">{p.deliverables}</dd>
                  </div>
                </dl>
              </button>
            </li>
          ))}
        </ul>
        <div className="relative hidden overflow-x-auto rounded-xl border border-zinc-200 sm:block">
          <table className="w-full min-w-[56rem] border-collapse text-left text-[13px]">
            <thead className="bg-zinc-50 text-[11px] tracking-wider text-zinc-500 uppercase">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold">Project</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Lead</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">RAG Health</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Start</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Orig → Current End</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Latest Status</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Upcoming Deliverables</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr
                  key={p.id}
                  data-testid="slide-project-row"
                  data-project-id={p.id}
                  onClick={() => onOpenProject(p.id)}
                  className="cursor-pointer border-t border-zinc-100 align-top transition hover:bg-ipn-light/60"
                >
                  <th scope="row" className="px-3 py-2.5 font-normal">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenProject(p.id)
                      }}
                      className="text-left font-display font-semibold text-plum underline-offset-2 hover:text-ipn hover:underline"
                    >
                      {p.name}
                      <span className="sr-only">, open tasks in workspace</span>
                    </button>
                  </th>
                  <td className="px-3 py-2.5 text-zinc-700">
                    <OwnerList owners={p.owners} />
                  </td>
                  <td className="px-3 py-2.5">
                    <RagPill rag={p.rag} size="sm" />
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-zinc-600">{p.start.label}</td>
                  <td className="px-3 py-2.5">
                    <TargetRange project={p} />
                  </td>
                  <td className="max-w-[16rem] px-3 py-2.5 text-zinc-800">
                    <span className="line-clamp-2" title={p.status}>{p.status}</span>
                  </td>
                  <td className="max-w-[14rem] px-3 py-2.5 text-zinc-700">
                    <span className="line-clamp-2" title={p.deliverables}>{p.deliverables}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

function DepsSlide({ state }: { state: DemoState }) {
  const deps = [...state.dependencies].sort((a, b) =>
    a.status === b.status ? a.by.localeCompare(b.by) : a.status === "Open" ? -1 : 1,
  )
  const open = deps.filter((d) => d.status === "Open").length
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3 bg-plum px-5 py-4 text-white sm:px-8 sm:py-5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-white/70 uppercase">
            All task forces · Rollup
          </p>
          <h2 className="font-display text-xl leading-tight font-semibold sm:text-2xl">
            Cross-TF dependencies
          </h2>
          <p className="mt-1 text-sm text-white/80">
            {open} open {open === 1 ? "dependency" : "dependencies"} across {TF_IDS.length} task forces
          </p>
        </div>
      </header>
      <ul className="grid gap-2.5 px-4 py-5 sm:px-8">
        {deps.map((d) => {
          const l = dependencyLabel(state, d)
          const resolved = d.status === "Resolved"
          return (
            <li
              key={d.id}
              data-testid="dependency-row"
              className={cx(
                "grid items-center gap-3 rounded-xl border px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)_auto_minmax(0,1fr)_auto]",
                resolved ? "border-zinc-200 bg-zinc-50 opacity-70" : "border-zinc-200 bg-white",
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <TfBadge id={d.askingTf} />
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-500">Task Force {d.askingTf} asks</p>
                  <p className="truncate font-semibold text-plum">{l.asking}</p>
                </div>
              </div>
              <span aria-hidden className="hidden text-ipn md:block">→</span>
              <p className={cx("text-sm text-zinc-800", resolved && "line-through")}>
                needs <span className="font-semibold">{d.need}</span>
              </p>
              <span aria-hidden className="hidden text-ipn md:block">←</span>
              <div className="flex min-w-0 items-center gap-2">
                <TfBadge id={d.providingTf} />
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-500">from Task Force {d.providingTf}</p>
                  <p className="truncate font-semibold text-plum">{l.providing}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 md:flex-col md:items-end">
                <span className="text-sm font-semibold whitespace-nowrap text-zinc-900">
                  by {formatShortDate(d.by)}
                </span>
                <button
                  type="button"
                  onClick={() => toggleDependency(d.id)}
                  aria-pressed={resolved}
                  className="rounded-full border border-zinc-300 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 hover:border-ipn hover:text-ipn"
                >
                  {resolved ? "Resolved ✓" : "Mark resolved"}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/* ------------------------------------------------------------------ */

export default function PresentMode({
  state,
  index,
  onIndexChange,
  onOpenProject,
}: {
  state: DemoState
  index: number
  onIndexChange: (index: number) => void
  onOpenProject: (projectId: string) => void
}) {
  const slide = SLIDES[index] ?? SLIDES[0]
  const last = SLIDES.length - 1

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return
      if (document.querySelector("dialog[open]")) return
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault()
        onIndexChange(Math.min(last, index + 1))
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault()
        onIndexChange(Math.max(0, index - 1))
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, last, onIndexChange])

  const activeTf = slide.kind === "deps" ? "deps" : slide.tfId

  return (
    <div className="mx-auto grid w-full max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-3 px-3 py-4 sm:px-6 sm:py-5">
      <nav
        aria-label="Slide navigation"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-2"
      >
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => onIndexChange(Math.max(0, index - 1))}
          disabled={index === 0}
          className="btn btn-secondary btn-sm"
        >
          <svg aria-hidden viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          <span className="hidden sm:inline">Prev</span>
        </button>
        <div className="order-last flex w-full flex-wrap gap-1.5 sm:order-none sm:w-auto sm:flex-1 sm:justify-center">
          {TF_IDS.map((tfId) => (
            <button
              key={tfId}
              type="button"
              aria-current={activeTf === tfId ? "true" : undefined}
              aria-label={`Jump to Task Force ${tfId}`}
              data-testid={`slide-nav-${tfId}`}
              data-active={activeTf === tfId ? "true" : "false"}
              onClick={() => onIndexChange(SLIDES.findIndex((s) => s.kind === "summary" && s.tfId === tfId))}
              className={cx(
                "rounded-full px-3 py-1.5 text-xs font-semibold transition",
                activeTf === tfId ? "bg-ipn text-white" : "bg-zinc-100 text-zinc-700 hover:bg-ipn-soft",
              )}
            >
              TF {tfId}
              <span className="hidden lg:inline"> · {findTaskForce(state, tfId).shortName}</span>
            </button>
          ))}
          <button
            type="button"
            aria-current={activeTf === "deps" ? "true" : undefined}
            aria-label="Jump to Cross-TF dependencies"
            data-testid="slide-nav-deps"
            data-active={activeTf === "deps" ? "true" : "false"}
            onClick={() => onIndexChange(last)}
            className={cx(
              "rounded-full px-3 py-1.5 text-xs font-semibold transition",
              activeTf === "deps" ? "bg-ipn text-white" : "bg-zinc-100 text-zinc-700 hover:bg-ipn-soft",
            )}
          >
            Dependencies
          </button>
        </div>
        <p className="ml-auto text-xs font-semibold text-zinc-500 tabular-nums sm:ml-0" aria-hidden>
          {index + 1} / {SLIDES.length}
        </p>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => onIndexChange(Math.min(last, index + 1))}
          disabled={index === last}
          className="btn btn-primary btn-sm"
        >
          <span className="hidden sm:inline">Next</span>
          <svg aria-hidden viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
      </nav>

      <p className="sr-only" aria-live="polite">
        Slide {index + 1} of {SLIDES.length}: {slideTitle(state, slide)}
      </p>

      <section
        key={index}
        data-testid="bod-slide"
        data-slide-kind={slide.kind}
        data-slide-index={index}
        data-tf={slide.kind === "deps" ? undefined : slide.tfId}
        aria-roledescription="slide"
        aria-label={`Slide ${index + 1} of ${SLIDES.length}: ${slideTitle(state, slide)}`}
        className={cx(
          "relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_2px_6px_rgb(43_26_64/0.06),0_18px_40px_-24px_rgb(43_26_64/0.35)]",
          slide.kind !== "deps" && "lg:min-h-[44rem]",
        )}
      >
        {slide.kind === "summary" ? (
          <SummarySlide state={state} tfId={slide.tfId} />
        ) : slide.kind === "projects" ? (
          <ProjectsSlide state={state} tfId={slide.tfId} onOpenProject={onOpenProject} />
        ) : (
          <DepsSlide state={state} />
        )}
      </section>
      <p className="text-center text-[11px] text-zinc-400">
        Use ← and → keys to move between slides.
      </p>
    </div>
  )
}
