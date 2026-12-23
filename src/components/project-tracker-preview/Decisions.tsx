"use client"

import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react"
import { formatDate, localDate, oneLine, plural } from "@/lib/project-tracker-preview/format"
import { flagAfterDecision } from "@/lib/project-tracker-preview/edits"
import { personName } from "@/lib/project-tracker-preview/seed"
import { reopenSavedDecision, saveDecision, setDraftText, useDraftText, useTracker } from "@/lib/project-tracker-preview/store"
import type { Decision } from "@/lib/project-tracker-preview/types"
import { notifySaved } from "./toast"
import { Field, inputClass, useSignature } from "./ui"

export const MAX_OUTCOME = 140
export const outcomeKey = (decisionId: string) => `decision:${decisionId}`

/** After a form closes, send focus to its section title so the keyboard does not start over. */
const focusSection = (from: HTMLElement) => from.closest("section")?.querySelector<HTMLElement>("h2, h3")?.focus()

function OutcomeForm({ decision, focus, close }: { decision: Decision; focus: boolean; close: () => void }) {
  const state = useTracker()
  const text = useDraftText(outcomeKey(decision.id))
  const { sign, field } = useSignature("Recorded by")
  const clean = oneLine(text)
  const flag = state.projects.find((p) => p.id === decision.projectId)?.flag ?? null
  const flagNext = flagAfterDecision(state, decision.id)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!clean) return
    const by = sign()
    if (!by) return
    focusSection(event.currentTarget)
    notifySaved(saveDecision(decision.id, clean, by), "Decision resolved")
    setDraftText(outcomeKey(decision.id), "")
    close()
  }
  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Escape") return
    /* Leave full screen on, and never throw away typed text. */
    event.stopPropagation()
    if (!text) close()
  }

  return (
    <form onSubmit={onSubmit} onKeyDown={onKeyDown} className="mt-2 rounded-xl border border-zinc-200 bg-white p-3">
      <Field label="Outcome" note={<span className="text-xs tabular-nums text-zinc-500">{text.length}/{MAX_OUTCOME}</span>}>
        {(id) => <input id={id} autoFocus={focus} value={text} maxLength={MAX_OUTCOME} onChange={(event) => setDraftText(outcomeKey(decision.id), event.target.value)} placeholder="What the BoD decided" autoComplete="off" className={inputClass} />}
      </Field>
      <div className="mt-2">{field}</div>
      <p className="mt-2 text-[13px] text-zinc-600">
        Joins the project&apos;s Updates Log.
        {flag !== flagNext && (flagNext ? ` The flag changes to ${flagNext}, because the project is still waiting on other work.` : ` Clears the ${flag} flag.`)}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button type="submit" disabled={!clean} className="btn btn-sm btn-primary">
          Mark resolved
        </button>
        <button
          type="button"
          className="btn btn-sm btn-quiet"
          onClick={(event) => {
            focusSection(event.currentTarget)
            setDraftText(outcomeKey(decision.id), "")
            close()
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

/** One open decision. `children` is the line under the question, such as the project it belongs to. */
export function OpenDecision({ decision, children }: { decision: Decision; children?: ReactNode }) {
  const [asked, setAsked] = useState(false)
  const typed = useDraftText(outcomeKey(decision.id)) !== ""
  const recording = asked || typed
  return (
    <>
      <p className="text-[15px] font-medium leading-snug text-plum">{decision.question}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[13px] text-zinc-700">
        <p className="min-w-0 flex-1 basis-40">
          <span className="font-semibold">{decision.neededBy ? `By ${formatDate(decision.neededBy, false)}` : "No date set"}</span>
          {children}
        </p>
        {!recording && (
          <button type="button" onClick={() => setAsked(true)} className="shrink-0 rounded font-semibold text-ipn underline decoration-ipn-rule underline-offset-4 hover:decoration-ipn">
            Record decision
            <span className="sr-only">: {decision.question}</span>
          </button>
        )}
      </div>
      {recording && <OutcomeForm decision={decision} focus={asked} close={() => setAsked(false)} />}
    </>
  )
}

function ResolvedDecision({ decision, children }: { decision: Decision; children?: ReactNode }) {
  const { sign, field, viewer } = useSignature("Reopened by")
  const [asked, setAsked] = useState(false)
  const { at, outcome, byId } = decision.closed!
  const reopen = (from: HTMLElement) => {
    const by = sign()
    if (!by) return
    focusSection(from)
    notifySaved(reopenSavedDecision(decision.id, by), "Decision reopened")
  }
  return (
    <>
      <p className="text-sm text-zinc-700">{decision.question}</p>
      <p className="mt-0.5 text-sm font-medium text-zinc-900 [overflow-wrap:anywhere]">{outcome ? `Outcome: ${outcome}` : "Flag cleared. No outcome was recorded."}</p>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 text-[13px] text-zinc-600">
        <p className="min-w-0 flex-1 basis-40">
          Resolved {formatDate(localDate(new Date(at)), false)}
          {byId && ` by ${personName(byId)}`}
          {children}
        </p>
        <button type="button" onClick={(event) => (viewer || asked ? reopen(event.currentTarget) : setAsked(true))} className="shrink-0 rounded font-semibold text-ipn underline decoration-ipn-rule underline-offset-4 hover:decoration-ipn">
          Reopen
          <span className="sr-only">: {decision.question}</span>
        </button>
      </div>
      {asked && !viewer && <div className="mt-2">{field}</div>}
    </>
  )
}

/** Settled decisions, folded away until someone wants to check or reopen one. */
export function ResolvedDecisions<D extends Decision>({ decisions, context }: { decisions: D[]; context?: (decision: D) => ReactNode }) {
  if (!decisions.length) return null
  return (
    <details className="mt-3 border-t border-sun-dark/50 pt-2.5">
      <summary className="w-fit cursor-pointer rounded text-[13px] font-semibold text-zinc-700 hover:text-ipn">{plural(decisions.length, "resolved decision")}</summary>
      <ul className="mt-2 space-y-3">
        {decisions.map((d) => (
          <li key={d.id}>
            <ResolvedDecision decision={d}>{context?.(d)}</ResolvedDecision>
          </li>
        ))}
      </ul>
    </details>
  )
}
