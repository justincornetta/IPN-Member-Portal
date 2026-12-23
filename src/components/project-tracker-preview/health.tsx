"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { InformationCircleIcon } from "@heroicons/react/16/solid"
import { HEALTHS, healthTitle } from "@/lib/project-tracker-preview/model"
import { healthCounts } from "@/lib/project-tracker-preview/selectors"
import type { Project } from "@/lib/project-tracker-preview/types"
import { HealthIcon } from "./ui"

const BAR = [
  { key: "Green", color: "bg-emerald-500", label: "Green" },
  { key: "Yellow", color: "bg-amber-400", label: "Yellow" },
  { key: "Red", color: "bg-rose-600", label: "Red" },
  { key: "none", color: "bg-zinc-300", label: "Not set" },
] as const

const Meanings = () =>
  HEALTHS.map((h) => {
    const [name, meaning] = healthTitle(h.name).split(": ")
    return (
      <li key={h.name} className="flex items-start gap-1.5">
        <span className="mt-[3px] shrink-0">
          <HealthIcon health={h.name} />
        </span>
        <span>
          <span className="font-semibold">{name}</span>: {meaning}
        </span>
      </li>
    )
  })

/** The three definitions, in the open. */
export function HealthLegend({ className = "" }: { className?: string }) {
  return (
    <ul aria-label="What the Health colors mean" className={`flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-zinc-600 ${className}`}>
      <Meanings />
    </ul>
  )
}

const TIP_WIDTH = 304
const TIP_HEIGHT = 104

/** The same definitions behind an info button. Opens on hover, focus, or tap. */
export function HealthInfo() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const isOpen = at !== null

  const show = () => {
    const box = buttonRef.current?.getBoundingClientRect()
    if (!box) return
    const left = Math.max(12, Math.min(box.left + box.width / 2 - TIP_WIDTH / 2, window.innerWidth - TIP_WIDTH - 12))
    const below = box.bottom + 8
    setAt({ left, top: below + TIP_HEIGHT > window.innerHeight ? box.top - TIP_HEIGHT - 8 : below })
  }

  useEffect(() => {
    if (!isOpen) return
    const close = () => setAt(null)
    const onPointerDown = (event: PointerEvent) => {
      if (!buttonRef.current?.contains(event.target as Node)) close()
    }
    window.addEventListener("scroll", close, true)
    window.addEventListener("resize", close)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      window.removeEventListener("scroll", close, true)
      window.removeEventListener("resize", close)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [isOpen])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={show}
        onFocus={show}
        onBlur={() => setAt(null)}
        onPointerEnter={(event) => event.pointerType === "mouse" && show()}
        onPointerLeave={(event) => event.pointerType === "mouse" && setAt(null)}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !isOpen) return
          event.stopPropagation()
          setAt(null)
        }}
        className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full align-middle text-zinc-500 after:absolute after:-inset-2.5 hover:text-ipn"
      >
        <InformationCircleIcon className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">What the Health colors mean. {HEALTHS.map((h) => healthTitle(h.name)).join(". ")}.</span>
      </button>
      {at &&
        createPortal(
          <ul aria-hidden="true" data-health-tip style={{ ...at, width: TIP_WIDTH }} className="pointer-events-none fixed z-[70] space-y-1 rounded-xl border border-zinc-200 bg-white p-3 font-sans text-[13px] leading-snug text-zinc-800 shadow-lg">
            <Meanings />
          </ul>,
          document.body,
        )}
    </>
  )
}

/** Share of projects in each color. `counts` adds the numbers underneath. */
export function HealthBar({ projects, counts: showCounts = false }: { projects: Project[]; counts?: boolean }) {
  const counts = healthCounts(projects)
  const shown = BAR.filter((h) => counts[h.key] > 0)
  return (
    <div>
      <div role="img" aria-label={shown.map((h) => `${counts[h.key]} ${h.label}`).join(", ") || "No open projects"} className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-zinc-100">
        {shown.map((h) => (
          <span key={h.key} className={h.color} style={{ flexGrow: counts[h.key] }} />
        ))}
      </div>
      {showCounts && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-700">
          {shown.map((h) => (
            <li key={h.key} className="inline-flex items-center gap-1.5 tabular-nums">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${h.color}`} />
              {counts[h.key]} {h.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
