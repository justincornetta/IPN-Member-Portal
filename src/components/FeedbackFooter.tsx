"use client"

import { XMarkIcon } from "@heroicons/react/24/outline"
import { useState, useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { trackPortalEvent } from "@/lib/portal-analytics/client"

type FeedbackType = "bug" | "feedback" | "suggestion"

const TYPE_OPTIONS: { id: FeedbackType; label: string }[] = [
  { id: "bug", label: "Problem" },
  { id: "suggestion", label: "Idea" },
  { id: "feedback", label: "Other" },
]

export function FeedbackForm({
  onComplete,
  embedded = false,
  autoFocus = true,
}: {
  onComplete?: () => void
  embedded?: boolean
  autoFocus?: boolean
}) {
  const pathname = usePathname()
  const [type, setType] = useState<FeedbackType>("feedback")
  const [message, setMessage] = useState("")
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (embedded || !autoFocus) return
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 50)
    return () => window.clearTimeout(timer)
  }, [autoFocus, embedded, type])

  async function handleSubmit() {
    if (!message.trim()) return
    setStatus("submitting")
    setErrorMsg(null)

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, message: message.trim(), page: pathname }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error((data as { error?: string }).error ?? "Something went wrong")
      }
      trackPortalEvent("curated_click", {
        targetId: "feedback-submitted",
        targetLabel: "Feedback submitted",
        metadata: { feedbackType: type },
      })
      setStatus("success")
    } catch (err) {
      setStatus("error")
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong")
    }
  }

  if (status === "success") {
    return (
      <div className={`flex flex-col items-center gap-3 text-center ${embedded ? "py-6" : "px-6 py-10"}`}>
            <p role="status" className="text-base font-semibold text-zinc-900">Thanks, we got your feedback.</p>
            {onComplete && (
              <button type="button" onClick={onComplete}
                className="btn btn-secondary mt-2">
                Close
              </button>
            )}
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-4 ${embedded ? "" : "px-5 py-5"}`}>
            <div role="group" aria-label="What is this about?" className="flex flex-wrap gap-2">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={type === opt.id}
                  onClick={() => setType(opt.id)}
                  className="chip"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Message */}
            <textarea
              ref={textareaRef}
              aria-label="Your feedback"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                type === "bug"
                  ? "What happened? What did you expect?"
                  : type === "suggestion"
                    ? "What would make the portal better?"
                    : "What's on your mind?"
              }
              rows={5}
              className="w-full resize-none rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-ipn focus:ring-2 focus:ring-ipn/20"
            />

            {errorMsg && (
              <p className="text-sm text-red-700" role="alert">{errorMsg}</p>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!message.trim() || status === "submitting"}
                className="btn btn-primary disabled:opacity-50"
              >
                {status === "submitting" ? "Sending…" : "Send feedback"}
              </button>
            </div>
    </div>
  )
}

function FeedbackModal({ onClose, guided = false }: { onClose: () => void; guided?: boolean }) {
  useEffect(() => {
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = "" }
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/40 md:items-center md:px-4" onClick={onClose}>
      <div
        data-tour-guided-feedback={guided ? "true" : undefined}
        role={guided ? "region" : "dialog"}
        aria-label="Share feedback"
        aria-modal={guided ? undefined : true}
        className={`${guided ? "max-h-[calc(100dvh-18rem)]" : "max-h-[calc(100dvh-1rem)]"} w-full max-w-md overflow-y-auto rounded-t-2xl bg-white md:max-h-[calc(100dvh-1rem)] md:rounded-2xl`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }} onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-lg font-semibold text-zinc-900">Share feedback</h2>
          <button type="button" onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100"
            aria-label="Close">
            <XMarkIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <FeedbackForm onComplete={onClose} autoFocus={!guided} />
      </div>
    </div>
  )
}

export default function FeedbackFooter() {
  const [open, setOpen] = useState(false)
  const [guidedOpen, setGuidedOpen] = useState(false)
  useEffect(() => {
    function handleOpenFeedback(event: Event) {
      setGuidedOpen(event instanceof CustomEvent && event.detail?.guided === true)
      setOpen(true)
    }
    function handleCloseFeedback() {
      setOpen(false)
      setGuidedOpen(false)
    }

    window.addEventListener("ipn:open-feedback", handleOpenFeedback)
    window.addEventListener("ipn:close-feedback", handleCloseFeedback)
    return () => {
      window.removeEventListener("ipn:open-feedback", handleOpenFeedback)
      window.removeEventListener("ipn:close-feedback", handleCloseFeedback)
    }
  }, [])

  return open ? (
    <FeedbackModal onClose={() => {
      setOpen(false)
      setGuidedOpen(false)
    }} guided={guidedOpen} />
  ) : null
}
