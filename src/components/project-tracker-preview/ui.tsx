"use client"

import { createContext, useContext, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { ArrowRightIcon, ArrowTopRightOnSquareIcon, ChevronRightIcon, ChevronUpDownIcon, PlusIcon } from "@heroicons/react/16/solid"
import { ChevronDownIcon, XMarkIcon } from "@heroicons/react/20/solid"
import { formatDate, plural, shortName } from "@/lib/project-tracker-preview/format"
import { healthTitle, TEAMS } from "@/lib/project-tracker-preview/model"
import { ROSTER } from "@/lib/project-tracker-preview/notion-seed"
import { personById, personName } from "@/lib/project-tracker-preview/seed"
import { setViewer, useViewer } from "@/lib/project-tracker-preview/store"
import type { FieldChange, Flag, Health, Project, ProjectStatus, TaskStatus } from "@/lib/project-tracker-preview/types"

const pill = "inline-flex h-6 max-w-full items-center whitespace-nowrap rounded-full px-2 text-xs font-medium"

/** Plain text, because every record has a status. Only Blocked stands out. */
export function StatusLabel({ status }: { status: ProjectStatus | TaskStatus }) {
  return status === "Blocked" ? <span className={`${pill} bg-rose-100 text-rose-900`}>Blocked</span> : <span className="whitespace-nowrap text-[13px]">{status}</span>
}

/** Green is the normal case, so it stays plain. */
export function HealthLabel({ health }: { health: Health }) {
  const style = { Green: "text-[13px]", Yellow: `${pill} bg-amber-100 text-amber-900`, Red: `${pill} bg-rose-100 text-rose-900` }[health]
  return (
    <span title={healthTitle(health)} className={style}>
      {health}
    </span>
  )
}

const FLAG_STYLE: Record<Flag, string> = {
  "Decision Needed": "bg-sun/40 text-plum",
  Escalation: "bg-rose-100 text-rose-900",
  Dependency: "bg-ipn-soft text-ipn-dark",
}

export const FlagPill = ({ flag }: { flag: Flag }) => <span className={`${pill} ${FLAG_STYLE[flag]}`}>{flag}</span>

/** "+1", with the rest of the list in a tooltip and for screen readers. */
export function More({ names }: { names: string[] }) {
  if (!names.length) return null
  return (
    <span title={names.join(", ")} className="shrink-0 text-xs font-medium text-ipn-dark">
      +{names.length}
      <span className="sr-only"> more: {names.join(", ")}</span>
    </span>
  )
}

export function SlipBadge({ days }: { days: number }) {
  if (days <= 0) return null
  return (
    <span title={`${plural(days, "day")} later than the original target`} className="whitespace-nowrap rounded bg-amber-100 px-1 text-xs font-medium tabular-nums text-amber-900">
      +{days}d<span className="sr-only"> later than the original target</span>
    </span>
  )
}

/** Shows that a row opens something, before anyone hovers it. */
export const RowCue = () => <ChevronRightIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400 group-hover:text-ipn" />

/** Lets a whole row open its record without stealing clicks from the controls inside it. */
export const onRowClick = (open: () => void) => (event: MouseEvent<HTMLElement>) => {
  if (!(event.target as HTMLElement).closest("select, a, button")) open()
}

/** Stands in for a value the group heading already shows, so the row can still be changed. */
export const ChangeIcon = () => <ChevronUpDownIcon aria-hidden="true" className="h-4 w-4 text-zinc-400 transition group-hover/pick:text-ipn" />

export function OwnerName({ id }: { id: string | null }) {
  const person = personById(id)
  return (
    <span className={`truncate text-[13px] ${person ? "" : "text-zinc-500"}`} title={person?.name}>
      {person ? shortName(person.name) : "Unassigned"}
    </span>
  )
}

/** True while a table is for looking only. Menus become plain values. */
export const ReadOnlyContext = createContext(false)

/** An empty value. The plus shows on row hover, on keyboard focus, and always on touch screens. */
export function Blank() {
  if (useContext(ReadOnlyContext)) return <span className="sr-only">None</span>
  return <PlusIcon aria-hidden="true" className="h-4 w-4 text-zinc-500 opacity-0 transition group-focus-within/pick:opacity-100 group-hover:opacity-100 group-hover/pick:text-ipn [@media(hover:none)]:opacity-100" />
}

export type Option = { value: string; label: string }

export const NONE: Option = { value: "", label: "None" }
export const toOptions = (names: readonly string[]): Option[] => names.map((name) => ({ value: name, label: name }))

export function OwnerOptions({ withoutBlank = false }: { withoutBlank?: boolean }) {
  return (
    <>
      {!withoutBlank && <option value="">Unassigned</option>}
      {TEAMS.map((team) => (
        <optgroup key={team.name} label={team.name}>
          {ROSTER.filter((person) => person.team === team.name).map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}

/** Shows any content, with a native menu on top. Works by mouse, touch, and keyboard. */
export function Pick({
  label,
  value,
  options,
  onChange,
  children,
  className = "",
}: {
  label: string
  value: string
  options: Option[] | "owners"
  onChange: (value: string) => void
  children: ReactNode
  className?: string
}) {
  if (useContext(ReadOnlyContext)) return <span className={`flex min-h-7 w-fit max-w-full items-center px-1 ${className}`}>{children}</span>
  return (
    <span
      className={`group/pick relative flex min-h-7 w-fit min-w-7 max-w-full items-center rounded-lg px-1 transition hover:bg-ipn-soft has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-ipn ${className}`}
    >
      {children}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
      >
        {options === "owners" ? <OwnerOptions /> : options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  )
}

export const inputClass =
  "h-10 w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none transition hover:border-zinc-400 focus:border-ipn focus:ring-2 focus:ring-ipn/20"

export function SelectBox({ children, className = "", ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative block min-w-0">
      <select {...props} className={`${inputClass} appearance-none truncate pr-8 ${className}`}>
        {children}
      </select>
      <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
    </span>
  )
}

export function Field({ label, note, children }: { label: string; note?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-zinc-700">
          {label}
        </label>
        {note}
      </div>
      {children(id)}
    </div>
  )
}

/**
 * Who signs a log entry. It starts blank and is remembered in this browser, so
 * nobody posts under another person's name by accident. `sign` returns the
 * viewer's id, or points at the empty field and returns null.
 */
export function useSignature(label = "Your name") {
  const viewer = useViewer()
  const [missing, setMissing] = useState(false)
  const selectRef = useRef<HTMLSelectElement>(null)
  const errorId = useId()
  const error = missing && !viewer
  const sign = () => {
    if (!viewer) {
      setMissing(true)
      selectRef.current?.focus()
    }
    return viewer
  }
  const field = (
    <div className="min-w-0">
      <SelectBox ref={selectRef} aria-label={label} aria-invalid={error} aria-describedby={error ? errorId : undefined} value={viewer ?? ""} onChange={(event) => setViewer(event.target.value || null)} className={error ? "border-rose-600" : ""}>
        <option value="">Select your name</option>
        <OwnerOptions withoutBlank />
      </SelectBox>
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-[13px] text-rose-700">
          Choose your name first. The log keeps it.
        </p>
      )}
    </div>
  )
  return { viewer, sign, field }
}

/** Characters left, shown only when the limit is close. */
export const CharsLeft = ({ text, max }: { text: string; max: number }) => (max - text.length <= 20 ? <span className="text-xs tabular-nums text-zinc-600">{max - text.length} left</span> : null)

export function fieldText(field: FieldChange, value: unknown, projects: Project[], withYear = true) {
  if (field.key === "ownerId") return personName(value as string | null)
  if (value === null && /Date$/.test(field.key)) return "No date"
  if (value === null || value === "" || (Array.isArray(value) && !value.length)) return "blank"
  if (field.key === "projectIds") return (value as string[]).map((id) => projects.find((p) => p.id === id)?.name ?? id).join(", ")
  if (/Date$/.test(field.key)) return formatDate(String(value), withYear)
  return Array.isArray(value) ? value.join(", ") : String(value)
}

/** "Status Draft -> Backlog", with a real arrow. */
export function FieldDiff({ field, projects, label = field.label, withYear }: { field: FieldChange; projects: Project[]; label?: string; withYear?: boolean }) {
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 text-[13px] text-zinc-700">
      <span className="font-medium text-ipn-dark">{label}</span>
      <span>{fieldText(field, field.from, projects, withYear)}</span>
      <ArrowRightIcon className="h-3 w-3 shrink-0 text-zinc-500" aria-hidden="true" />
      <span className="sr-only">to</span>
      <span className="font-semibold text-zinc-900">{fieldText(field, field.to, projects, withYear)}</span>
    </span>
  )
}

export const SampleTag = () => (
  <span title="Placeholder for this prototype. It is blank in Notion today." className="text-xs text-zinc-600">
    Sample
  </span>
)

export function NotionLink({ url, children, className = "" }: { url: string; children: ReactNode; className?: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span className="sr-only">(opens Notion in a new tab)</span>
    </a>
  )
}

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex='-1'])"

/** Slide-over panel. Full width on phones. Escape or the backdrop closes it. */
export function Drawer({ label, labelledBy, onClose, children, footer }: { label?: string; labelledBy: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    panelRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      const panel = panelRef.current
      if (event.key === "Escape") {
        event.stopImmediatePropagation()
        closeRef.current()
      } else if (event.key === "Tab" && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
        const edge = event.shiftKey ? items[0] : items.at(-1)
        const active = document.activeElement
        if (active === edge || active === panel || !panel.contains(active)) {
          event.preventDefault()
          ;(event.shiftKey ? items.at(-1) : items[0])?.focus()
        }
      }
    }
    document.addEventListener("keydown", onKeyDown, true)
    return () => {
      document.removeEventListener("keydown", onKeyDown, true)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [])

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-plum-deep/45 font-sans text-zinc-800"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="relative flex h-dvh w-full max-w-xl flex-col bg-white shadow-2xl outline-none motion-safe:animate-[tracker-drawer_200ms_ease-out]"
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 pl-5 pr-3 sm:pl-7">
          <p className="truncate text-[13px] text-zinc-600">{label}</p>
          <button type="button" onClick={onClose} aria-label="Close panel" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900">
            <XMarkIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-1 sm:px-7">{children}</div>
        {footer && <div className="border-t border-zinc-200 bg-white px-5 py-3 sm:px-7">{footer}</div>}
      </div>
      <style>{"@keyframes tracker-drawer{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}"}</style>
    </div>,
    document.body,
  )
}
