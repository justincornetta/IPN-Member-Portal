"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { isSlipped } from "@/lib/bod-task-force/dates"
import type { Owner, Project, Rag, Stage } from "@/lib/bod-task-force/types"
import { RAGS } from "@/lib/bod-task-force/types"

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ")
}

const RAG_STYLE: Record<Rag, { pill: string; dot: string }> = {
  Green: {
    pill: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
  },
  Yellow: {
    pill: "border-amber-200 bg-amber-50 text-amber-900",
    dot: "bg-amber-400",
  },
  Red: {
    pill: "border-red-200 bg-red-50 text-red-800",
    dot: "bg-red-500",
  },
}

export function RagPill({ rag, size = "md" }: { rag: Rag; size?: "sm" | "md" }) {
  return (
    <span
      data-testid="rag-pill"
      data-rag={rag}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs",
        RAG_STYLE[rag].pill,
      )}
    >
      <span aria-hidden className={cx("h-2 w-2 rounded-full", RAG_STYLE[rag].dot)} />
      {rag}
    </span>
  )
}

/** Inline-editable RAG pill: a native select styled as the pill. */
export function RagSelect({
  rag,
  label,
  onChange,
}: {
  rag: Rag
  label: string
  onChange: (rag: Rag) => void
}) {
  return (
    <span className="relative inline-flex">
      <select
        data-testid="rag-pill"
        data-rag={rag}
        aria-label={label}
        value={rag}
        onChange={(e) => onChange(e.target.value as Rag)}
        className={cx(
          "cursor-pointer appearance-none rounded-full border py-0.5 pr-6 pl-5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipn",
          RAG_STYLE[rag].pill,
        )}
      >
        {RAGS.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <span
        aria-hidden
        className={cx(
          "pointer-events-none absolute top-1/2 left-2 h-2 w-2 -translate-y-1/2 rounded-full",
          RAG_STYLE[rag].dot,
        )}
      />
      <svg
        aria-hidden
        viewBox="0 0 12 12"
        className="pointer-events-none absolute top-1/2 right-2 h-2.5 w-2.5 -translate-y-1/2 opacity-60"
      >
        <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  )
}

const STAGE_STYLE: Record<Stage, string> = {
  "Define & Validate": "bg-zinc-100 text-zinc-700",
  "Review & Approve": "bg-ipn-soft text-ipn-dark",
  Pilot: "bg-sky-50 text-sky-800",
  "Active / Rollout": "bg-plum text-white",
  "On Hold": "bg-zinc-200 text-zinc-600",
}

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span
      className={cx(
        "inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        STAGE_STYLE[stage],
      )}
    >
      {stage}
    </span>
  )
}

export function OpenBadge() {
  return (
    <span className="ml-1 inline-flex rounded border border-dashed border-ipn/60 bg-ipn-light px-1 text-[10px] font-semibold tracking-wide text-ipn uppercase">
      open
    </span>
  )
}

export function OwnerList({ owners }: { owners: Owner[] }) {
  return (
    <span className="inline">
      {owners.map((owner, i) => (
        <span key={`${owner.name}-${i}`} className="whitespace-nowrap">
          {owner.name}
          {owner.open ? <OpenBadge /> : null}
          {i < owners.length - 1 ? <span className="text-zinc-400">; </span> : null}
        </span>
      ))}
    </span>
  )
}

/** Original -> Current target, with the current date in red when it slipped. */
export function TargetRange({ project }: { project: Project }) {
  const slipped = isSlipped(project)
  const same = project.originalTarget.label === project.currentTarget.label
  if (same && !slipped) {
    return <span className="text-zinc-700">{project.currentTarget.label}</span>
  }
  return (
    <span className="text-zinc-700">
      <span className={slipped ? "text-zinc-500 line-through decoration-zinc-400" : ""}>
        {project.originalTarget.label}
      </span>
      <span aria-hidden className="px-1 text-zinc-400">
        →
      </span>
      <span className="sr-only"> to </span>
      <span
        data-testid={slipped ? "slipped-date" : undefined}
        className={slipped ? "font-semibold text-red-700" : ""}
      >
        {project.currentTarget.label}
      </span>
      {slipped ? <span className="sr-only"> (slipped)</span> : null}
    </span>
  )
}

/**
 * Native <dialog> wrapper: gives focus trapping, Escape to close and focus
 * return for free. Used for the modal and the slide-over drawer.
 */
export function Dialog({
  open,
  onClose,
  labelledBy,
  variant = "modal",
  testId,
  children,
}: {
  open: boolean
  onClose: () => void
  labelledBy: string
  variant?: "modal" | "drawer"
  testId?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      data-testid={testId}
      onClose={() => {
        if (open) onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={cx(
        "overflow-hidden bg-white p-0 text-zinc-800 shadow-2xl backdrop:bg-plum-deep/55 backdrop:backdrop-blur-[2px]",
        variant === "modal"
          ? "m-auto max-h-[calc(100dvh-1.5rem)] w-[min(60rem,calc(100vw-1.5rem))] max-w-none rounded-2xl"
          : "my-0 mr-0 ml-auto h-dvh max-h-dvh w-[min(34rem,100vw)] max-w-none rounded-none sm:rounded-l-2xl",
      )}
    >
      {open ? children : null}
    </dialog>
  )
}

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h3 id={id} className="text-[11px] font-semibold tracking-[0.08em] text-ipn uppercase">
      {children}
    </h3>
  )
}
