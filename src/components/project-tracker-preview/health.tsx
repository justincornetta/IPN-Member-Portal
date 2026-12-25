"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { InformationCircleIcon } from "@heroicons/react/16/solid"
import { HEALTHS, healthTitle } from "@/lib/project-tracker-preview/model"
import { healthCounts } from "@/lib/project-tracker-preview/selectors"
import type { Project } from "@/lib/project-tracker-preview/types"

const Meanings = () =>
  HEALTHS.map((h) => {
    const [name, meaning] = healthTitle(h.name).split(": ")
    return (
      <li key={h.name}>
        <span className="font-semibold">{name}</span>: {meaning}
      </li>
    )
  })

const TIP_WIDTH = 304
const TIP_HEIGHT = 104

/** The three definitions behind an info button. Opens on hover, focus, or tap. */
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
          <ul aria-hidden="true" data-health-tip style={{ ...at, width: TIP_WIDTH }} className="pointer-events-none fixed z-[70] space-y-1 rounded-xl bg-white p-3 font-sans text-[13px] leading-snug text-zinc-800 shadow-lg">
            <Meanings />
          </ul>,
          document.body,
        )}
    </>
  )
}

const COUNTS = [
  { key: "Red", label: "Red", style: "font-medium text-rose-700" },
  { key: "Yellow", label: "Yellow", style: "font-medium text-amber-800" },
  { key: "Green", label: "Green", style: "" },
  { key: "none", label: "not set", style: "text-zinc-500" },
] as const

/** How many projects are in each color, worst first. */
export function HealthCounts({ projects }: { projects: Project[] }) {
  const counts = healthCounts(projects)
  return (
    <ul className="flex flex-wrap gap-x-3 text-[13px] tabular-nums text-zinc-700">
      {COUNTS.filter((h) => counts[h.key] > 0).map((h) => (
        <li key={h.key} className={h.style}>
          {counts[h.key]} {h.label}
        </li>
      ))}
    </ul>
  )
}
