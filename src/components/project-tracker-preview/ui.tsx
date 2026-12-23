"use client"

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import {
  ArrowRightIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  FireIcon,
  HandRaisedIcon,
  LinkIcon,
  PlusIcon,
  XCircleIcon,
} from "@heroicons/react/16/solid"
import { ChevronDownIcon, XMarkIcon } from "@heroicons/react/20/solid"
import { formatDate, initials, shortName } from "@/lib/project-tracker-preview/format"
import { healthTitle, TEAMS } from "@/lib/project-tracker-preview/model"
import { ROSTER } from "@/lib/project-tracker-preview/notion-seed"
import { personById, personName } from "@/lib/project-tracker-preview/seed"
import { setViewer, useViewer } from "@/lib/project-tracker-preview/store"
import type { FieldChange, Flag, Health, Priority, Project, ProjectStatus, TaskStatus } from "@/lib/project-tracker-preview/types"

const pill = "inline-flex h-6 max-w-full items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-medium"

/* Status stays in the IPN violets and neutrals. Traffic-light color means Health only. */
const STATUS_STYLE: Record<ProjectStatus | TaskStatus, string> = {
  Draft: "border-dashed border-zinc-400 bg-white text-zinc-600",
  Backlog: "border-zinc-300 bg-zinc-100 text-zinc-700",
  "In Review": "border-ipn-rule bg-ipn-soft text-ipn-dark",
  Active: "border-ipn bg-ipn text-white",
  "On Hold": "border-zinc-300 bg-zinc-200 text-zinc-800",
  Complete: "border-plum bg-plum text-white",
  Archived: "border-zinc-200 bg-white text-zinc-500",
  "To Do": "border-dashed border-zinc-400 bg-white text-zinc-600",
  "In Progress": "border-ipn bg-ipn text-white",
  Blocked: "border-rose-200 bg-rose-50 text-rose-800",
  Done: "border-plum bg-plum text-white",
}

export function StatusPill({ status }: { status: ProjectStatus | TaskStatus }) {
  return <span className={`${pill} ${STATUS_STYLE[status]}`}>{status}</span>
}

const HEALTH_STYLE: Record<Health, { icon: typeof CheckCircleIcon; color: string; box: string }> = {
  Green: { icon: CheckCircleIcon, color: "text-emerald-600", box: "border-emerald-200 bg-emerald-50 text-emerald-900" },
  Yellow: { icon: ExclamationTriangleIcon, color: "text-amber-500", box: "border-amber-200 bg-amber-50 text-amber-900" },
  Red: { icon: XCircleIcon, color: "text-rose-600", box: "border-rose-200 bg-rose-50 text-rose-900" },
}

export function HealthIcon({ health }: { health: Health }) {
  const { icon: Icon, color } = HEALTH_STYLE[health]
  return <Icon className={`h-3.5 w-3.5 shrink-0 ${color}`} aria-hidden="true" />
}

export function HealthPill({ health }: { health: Health }) {
  return (
    <span title={healthTitle(health)} className={`${pill} ${HEALTH_STYLE[health].box}`}>
      <HealthIcon health={health} />
      {health}
    </span>
  )
}

const FLAG_STYLE: Record<Flag, { icon: typeof LinkIcon; box: string }> = {
  "Decision Needed": { icon: HandRaisedIcon, box: "border-sun-dark bg-sun/30 text-plum" },
  Escalation: { icon: FireIcon, box: "border-rose-200 bg-rose-50 text-rose-900" },
  Dependency: { icon: LinkIcon, box: "border-ipn-rule bg-white text-ipn-dark" },
}

export function FlagPill({ flag }: { flag: Flag }) {
  const { icon: Icon, box } = FLAG_STYLE[flag]
  return (
    <span className={`${pill} ${box}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {flag}
    </span>
  )
}

/** Flags that are also true of a project. Notion's Flag field holds only one. */
export function AlsoFlagged({ flags }: { flags: Flag[] }) {
  return flags.map((flag) => {
    const { icon: Icon } = FLAG_STYLE[flag]
    return (
      <span key={flag} title={`Also: ${flag}`} className="inline-flex shrink-0 text-ipn-dark">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">Also: {flag}</span>
      </span>
    )
  })
}

export function PriorityMark({ priority }: { priority: Priority }) {
  const bars = { High: 3, Medium: 2, Low: 1 }[priority]
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px]">
      <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <rect key={i} x={i * 4.5} y={8 - i * 4} width="3" height={4 + i * 4} rx="1" className={i < bars ? "fill-ipn" : "fill-zinc-300"} />
        ))}
      </svg>
      {priority}
    </span>
  )
}

export function Avatar({ id, large = false }: { id: string | null; large?: boolean }) {
  const person = personById(id)
  const size = large ? "h-12 w-12 text-base" : "h-6 w-6 text-[10px]"
  if (!person) return <span aria-hidden="true" className={`${size} shrink-0 rounded-full border border-dashed border-zinc-400`} />
  return (
    <span aria-hidden="true" className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-ipn-soft font-semibold text-ipn-dark`}>
      {initials(person.name)}
    </span>
  )
}

export function OwnerName({ id }: { id: string | null }) {
  const person = personById(id)
  return (
    <span className="flex min-w-0 max-w-full items-center gap-1.5 text-[13px]" title={person?.name}>
      <Avatar id={id} />
      <span className={`truncate ${person ? "" : "text-zinc-500"}`}>{person ? shortName(person.name) : "Unassigned"}</span>
    </span>
  )
}

/** True while a table is for looking only. Menus become plain values. */
export const ReadOnlyContext = createContext(false)

export function Blank() {
  if (useContext(ReadOnlyContext)) return <span className="text-[13px] text-zinc-500">None</span>
  return <PlusIcon aria-hidden="true" className="h-4 w-4 text-zinc-400 transition group-hover/pick:text-ipn" />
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

/** Sits beside the actions that only a director should have once people can sign in. */
export const DirectorNote = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <p className={`text-[13px] leading-snug text-zinc-600 ${className}`}>
    <span className="font-semibold text-zinc-700">Director action.</span> {children}
  </p>
)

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
  <span title="Placeholder value for this prototype. It is blank in Notion today." className="rounded bg-zinc-100 px-1.5 py-px text-[11px] font-medium text-zinc-600">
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
export function Drawer({ label, labelledBy, onClose, children, footer }: { label: string; labelledBy: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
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
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 pl-5 pr-3 sm:pl-7">
          <p className="truncate text-[13px] text-zinc-600">{label}</p>
          <button type="button" onClick={onClose} aria-label="Close panel" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900">
            <XMarkIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-5 sm:px-7">{children}</div>
        {footer && <div className="border-t border-zinc-200 bg-white px-5 py-3 sm:px-7">{footer}</div>}
      </div>
      <style>{"@keyframes tracker-drawer{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}"}</style>
    </div>,
    document.body,
  )
}
