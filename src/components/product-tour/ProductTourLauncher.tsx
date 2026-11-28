"use client"

import { useProductTour } from "./ProductTourProvider"

export default function ProductTourLauncher({ className = "btn btn-secondary" }: { className?: string } = {}) {
  const { ready, progress, startOrResume } = useProductTour()
  if (!ready) return null

  const label = progress?.status === "paused" || progress?.status === "active"
    ? "Resume portal tour"
    : progress?.status === "completed"
      ? "Retake portal tour"
      : "Take a portal tour"

  return (
    <button
      type="button"
      data-tour-launcher
      onClick={startOrResume}
      className={className}
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 18 6-6-6-6M4.5 4.5v15h15" />
      </svg>
      {label}
    </button>
  )
}
