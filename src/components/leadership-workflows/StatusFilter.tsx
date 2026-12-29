"use client"
import { useEffect, useRef, useState } from "react"
import { STATUS_LABELS, type Status } from "@/lib/leadership-workflows/domain"

export default function StatusFilter({
  statuses,
  selected,
  onChange
}: {
  statuses: readonly Status[]
  selected: string[]
  onChange: (next: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", close)
    return () => document.removeEventListener("pointerdown", close)
  }, [open])

  const summary = !selected.length
    ? "All statuses"
    : selected.length === 1
      ? STATUS_LABELS[selected[0] as Status]
      : `${selected.length} statuses`
  const row =
    "flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-sm text-zinc-900 hover:bg-ipn-light"
  const box = "size-4 shrink-0 accent-ipn"

  return (
    <div
      ref={root}
      className="relative w-full max-w-xs"
      onBlur={(event) => {
        // Tabbing out closes the list; clicks inside it have no new focus target.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return
        event.stopPropagation()
        setOpen(false)
        button.current?.focus()
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label={`Filter by status: ${summary}`}
        aria-expanded={open}
        aria-controls="media-status-filter"
        className="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-left text-sm text-zinc-900 outline-none focus-visible:border-ipn focus-visible:ring-2 focus-visible:ring-ipn/15"
        onClick={() => setOpen(!open)}
      >
        <span className="truncate">{summary}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        id="media-status-filter"
        role="group"
        aria-label="Statuses"
        hidden={!open}
        className="absolute inset-x-0 top-full z-20 mt-1 max-h-[30rem] overflow-y-auto rounded-lg border border-zinc-200 bg-white p-1 shadow-lg"
      >
        <label className={row}>
          <input type="checkbox" className={box} checked={!selected.length} onChange={() => onChange([])} />
          All statuses
        </label>
        {statuses.map((status) => (
          <label key={status} className={row}>
            <input
              type="checkbox"
              className={box}
              checked={selected.includes(status)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, status]
                    : selected.filter((item) => item !== status)
                )
              }
            />
            {STATUS_LABELS[status]}
          </label>
        ))}
      </div>
    </div>
  )
}
