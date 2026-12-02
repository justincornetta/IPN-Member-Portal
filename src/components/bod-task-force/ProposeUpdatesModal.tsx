"use client"

import { useState } from "react"
import { updateDemoState } from "@/lib/bod-task-force/store"
import {
  PROPOSAL_KIND_LABEL,
  SAMPLE_NOTES,
  applyProposals,
  proposeUpdates,
  type Proposal,
} from "@/lib/bod-task-force/proposals"
import type { DemoState } from "@/lib/bod-task-force/types"
import { Dialog, cx } from "./ui"
import { TfBadge } from "./Workspace"

const KIND_STYLE: Record<Proposal["kind"], string> = {
  status: "bg-zinc-100 text-zinc-700",
  rag: "bg-amber-50 text-amber-900",
  target: "bg-red-50 text-red-800",
  stage: "bg-sky-50 text-sky-800",
  "task-add": "bg-ipn-soft text-ipn-dark",
  "task-done": "bg-emerald-50 text-emerald-800",
  risk: "bg-orange-50 text-orange-800",
  decision: "bg-sun/40 text-sun-ink",
}

export default function ProposeUpdatesModal({
  open,
  onClose,
  state,
  onApplied,
}: {
  open: boolean
  onClose: () => void
  state: DemoState
  onApplied: (count: number) => void
}) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="propose-title" testId="propose-modal">
      <ProposeBody state={state} onClose={onClose} onApplied={onApplied} />
    </Dialog>
  )
}

function ProposeBody({
  state,
  onClose,
  onApplied,
}: {
  state: DemoState
  onClose: () => void
  onApplied: (count: number) => void
}) {
  const [selected, setSelected] = useState<string[]>(SAMPLE_NOTES.map((n) => n.id))
  const [pasted, setPasted] = useState("")
  const [proposals, setProposals] = useState<Proposal[] | null>(null)

  const sourceText = [
    ...SAMPLE_NOTES.filter((n) => selected.includes(n.id)).map((n) => n.body),
    pasted,
  ]
    .filter((t) => t.trim())
    .join("\n")

  const generate = () => setProposals(proposeUpdates(state, sourceText))

  const setApproved = (id: string, approved: boolean) =>
    setProposals((list) => list?.map((p) => (p.id === id ? { ...p, approved } : p)) ?? null)

  const approvedCount = proposals?.filter((p) => p.approved).length ?? 0

  const apply = () => {
    if (!proposals || approvedCount === 0) return
    updateDemoState((s) => applyProposals(s, proposals))
    onApplied(approvedCount)
  }

  return (
    <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
      <header className="flex items-start gap-3 border-b border-zinc-200 px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Demo assistant</p>
          <h2 id="propose-title" className="font-display text-lg font-semibold text-plum sm:text-xl">
            Propose updates from meeting notes
          </h2>
          <p className="mt-0.5 text-sm text-zinc-600">
            Pick sample notes or paste your own. Review each proposed change, then apply the approved ones.
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn btn-quiet btn-sm" aria-label="Close">
          ✕
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
        {proposals === null ? (
          <div className="grid gap-4">
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
                Sample meeting notes
              </legend>
              <div className="grid gap-2 md:grid-cols-2">
                {SAMPLE_NOTES.map((note) => {
                  const checked = selected.includes(note.id)
                  return (
                    <label
                      key={note.id}
                      className={cx(
                        "grid cursor-pointer gap-2 rounded-xl border p-3 transition",
                        checked ? "border-ipn bg-ipn-light/60" : "border-zinc-200 bg-white hover:border-ipn/40",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelected((list) =>
                              e.target.checked ? [...list, note.id] : list.filter((x) => x !== note.id),
                            )
                          }
                          className="h-4 w-4 accent-[#6f469f]"
                        />
                        <span className="text-sm font-semibold text-plum">{note.title}</span>
                      </span>
                      <pre className="max-h-40 overflow-y-auto rounded-lg bg-white/80 p-2 font-sans text-[12px] leading-relaxed whitespace-pre-wrap text-zinc-700 ring-1 ring-zinc-200">
                        {note.body}
                      </pre>
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <label className="grid gap-1.5">
              <span className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">
                Paste meeting notes (optional)
              </span>
              <textarea
                rows={5}
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder={"Mentorship: focus group synthesis completed. Mark Green.\nAction: Luke to send pilot format to mentors by Dec 14.\nRisk: ... Mitigation: ...\nDecision needed: ...? Yes or No."}
                className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
              />
              <span className="text-xs text-zinc-500">
                Works best with lines like “Project: update”, “Action: Name to do X by Dec 12”, “Risk: ... Mitigation: ...”, and “Decision needed: ...? A or B.”
              </span>
            </label>
          </div>
        ) : proposals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center">
            <p className="font-semibold text-zinc-800">No updates found in these notes.</p>
            <p className="mt-1 text-sm text-zinc-600">
              Try naming a project at the start of a line, or use “Action:”, “Risk:” or “Decision needed:”.
            </p>
          </div>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm text-zinc-600">
              <span className="font-semibold text-zinc-900">{proposals.length} proposed updates</span> ·{" "}
              {approvedCount} approved
            </p>
            <ul className="grid gap-2" data-testid="proposal-list">
              {proposals.map((p) => (
                <li
                  key={p.id}
                  data-testid="proposal-row"
                  data-kind={p.kind}
                  data-approved={p.approved}
                  className={cx(
                    "grid gap-2 rounded-xl border px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center",
                    p.approved ? "border-zinc-200 bg-white" : "border-zinc-200 bg-zinc-50",
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <TfBadge id={p.tfId} className="h-5 w-5 text-[10px]" />
                      <span className={cx("rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase", KIND_STYLE[p.kind])}>
                        {PROPOSAL_KIND_LABEL[p.kind]}
                      </span>
                      <span className="text-[13px] font-semibold text-zinc-900">{p.title}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-zinc-700">
                      {p.before ? (
                        <>
                          <span className="text-zinc-500 line-through">{p.before}</span>
                          <span aria-hidden className="px-1 text-ipn">→</span>
                          <span className="sr-only"> becomes </span>
                        </>
                      ) : null}
                      <span className="font-medium text-zinc-900">{p.after}</span>
                    </p>
                  </div>
                  <div className="flex gap-1" role="group" aria-label={`Review: ${p.title}`}>
                    <button
                      type="button"
                      aria-pressed={p.approved}
                      data-testid="proposal-approve"
                      onClick={() => setApproved(p.id, true)}
                      className={cx(
                        "rounded-full border px-3 py-1 text-xs font-semibold",
                        p.approved
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : "border-zinc-300 bg-white text-[#4B5563] hover:border-emerald-300",
                      )}
                    >
                      {p.approved ? "✓ " : ""}Approve
                    </button>
                    <button
                      type="button"
                      aria-pressed={!p.approved}
                      data-testid="proposal-dismiss"
                      onClick={() => setApproved(p.id, false)}
                      className={cx(
                        "rounded-full border px-3 py-1 text-xs font-semibold",
                        !p.approved
                          ? "border-zinc-400 bg-zinc-200 text-zinc-800"
                          : "border-zinc-300 bg-white text-[#4B5563] hover:border-zinc-400",
                      )}
                    >
                      Dismiss
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3 sm:px-6">
        {proposals === null ? (
          <>
            <button type="button" onClick={onClose} className="btn btn-quiet btn-sm" style={{ borderColor: "#CBD5E1", borderWidth: 1, borderStyle: "solid" }}>
              Cancel
            </button>
            <button
              type="button"
              onClick={generate}
              disabled={!sourceText.trim()}
              className="btn btn-primary btn-sm"
            >
              Generate Proposed Updates
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setProposals(null)} className="btn btn-quiet btn-sm mr-auto">
              Back to notes
            </button>
            <button type="button" onClick={onClose} className="btn btn-secondary btn-sm" style={{ borderColor: "#CBD5E1" }}>
              Cancel
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={approvedCount === 0}
              className="btn btn-primary btn-sm"
            >
              Apply Approved Updates{approvedCount > 0 ? ` (${approvedCount})` : ""}
            </button>
          </>
        )}
      </footer>
    </div>
  )
}
