"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  markGettingStartedSuccessSeen,
  saveOnboardingFlowProgress,
} from "@/lib/onboarding/actions"
import { useProductTour } from "@/components/product-tour/ProductTourProvider"
import type { OnboardingProgress } from "@/lib/onboarding/progress"
import {
  activationSummary,
  isProfileMilestoneComplete,
} from "./activation-model"

type MilestoneId = "whatsapp" | "profile" | "tour" | "participate"
type ActivationItem = {
  id: MilestoneId
  title: string
  href?: string
  completed: boolean
}

export default function ActivationChecklist({
  userId,
  progress,
  profileCompletedCount,
  profileTotalCount,
  participationCompleted,
}: {
  userId: string
  progress: OnboardingProgress | null
  profileCompletedCount: number
  profileTotalCount: number
  participationCompleted?: boolean
}) {
  const router = useRouter()
  const { progress: productTourProgress, startOrResume } = useProductTour()
  const successRecorded = useRef(false)
  const [completionError, setCompletionError] = useState(false)
  const successStorageKey = `ipn_getting_started_success_seen_${userId}`
  const [successDismissed, setSuccessDismissed] = useState(
    Boolean(progress?.getting_started_success_seen_at),
  )
  const [whatsappChoice, setWhatsappChoice] = useState<
    "self_attested" | "not_interested" | null
  >(null)
  const [whatsappConfirmationError, setWhatsappConfirmationError] = useState(false)
  const [isDismissing, startDismissal] = useTransition()
  const [isConfirmingWhatsApp, startWhatsAppConfirmation] = useTransition()
  const profileCompleted = isProfileMilestoneComplete(
    progress?.profile_completed_at,
    profileCompletedCount,
    profileTotalCount,
  )
  const participationMilestoneComplete = Boolean(
    participationCompleted
    || progress?.event_rsvp_completed_at
    || progress?.connection_request_completed_at,
  )

  const items: ActivationItem[] = [
    {
      id: "whatsapp",
      title: "Join IPN on WhatsApp",
      href: "/onboarding/whatsapp",
      completed: Boolean(progress?.whatsapp_completed_at) || whatsappChoice !== null,
    },
    {
      id: "profile",
      title: "Complete your profile",
      href: "/dashboard/profile",
      completed: profileCompleted,
    },
    {
      id: "tour",
      title: "Take the portal tour",
      completed:
        Boolean(progress?.product_tour_completed_at) ||
        productTourProgress?.status === "completed",
    },
    {
      id: "participate",
      title: "Participate in IPN",
      completed: participationMilestoneComplete,
    },
  ]
  const summary = activationSummary({
    whatsapp_completed_at:
      progress?.whatsapp_completed_at ?? (whatsappChoice ? "complete" : null),
    whatsapp_current_step: progress?.whatsapp_current_step ?? null,
    profile_completed_at: profileCompleted ? "complete" : null,
    product_tour_completed_at:
      progress?.product_tour_completed_at ??
      (productTourProgress?.status === "completed" ? "complete" : null),
    event_rsvp_completed_at:
      progress?.event_rsvp_completed_at ??
      (participationMilestoneComplete ? "complete" : null),
    connection_request_completed_at:
      progress?.connection_request_completed_at ?? null,
    participation_completed: participationMilestoneComplete,
  })
  const allCompleted = summary.completedCount === summary.totalCount
  const nextItem = items.find((item) => !item.completed) ?? items[items.length - 1]

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (
        progress?.getting_started_success_seen_at ||
        window.localStorage.getItem(successStorageKey) === "true"
      ) {
        setSuccessDismissed(true)
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [progress?.getting_started_success_seen_at, successStorageKey])

  useEffect(() => {
    if (!allCompleted || successRecorded.current) return
    successRecorded.current = true
    void markGettingStartedSuccessSeen().then((result) => {
      if (result.error) setCompletionError(true)
      else if (result.fallback) window.localStorage.setItem(successStorageKey, "true")
    })
  }, [allCompleted, successStorageKey])

  function dismissSuccess() {
    setCompletionError(false)
    startDismissal(async () => {
      const result = await markGettingStartedSuccessSeen()
      if (result.error) {
        setCompletionError(true)
        return
      }
      window.localStorage.setItem(successStorageKey, "true")
      setSuccessDismissed(true)
      router.refresh()
    })
  }

  function completeWhatsAppChoice(
    choice: "self_attested" | "not_interested",
  ) {
    if (isConfirmingWhatsApp || whatsappChoice) return
    setWhatsappConfirmationError(false)
    startWhatsAppConfirmation(async () => {
      const result = await saveOnboardingFlowProgress({
        flow: "whatsapp",
        currentStep: choice,
        complete: true,
      })
      if (result.error) {
        setWhatsappConfirmationError(true)
        return
      }
      setWhatsappChoice(choice)
      router.refresh()
    })
  }

  // Keep the guided tour as the only onboarding surface while it is active.
  // This prevents a resumed or retaken tour from reopening the checklist behind
  // the tour dialog, without changing any durable milestone completion state.
  if (productTourProgress?.status === "active") return null

  if (allCompleted && successDismissed) return null

  if (allCompleted) {
    return (
      <section
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 sm:px-5"
        aria-labelledby="getting-started-success"
      >
        <h2 id="getting-started-success" className="text-base font-semibold text-zinc-900">
          You&apos;re all set
        </h2>
        <button
          type="button"
          onClick={dismissSuccess}
          disabled={isDismissing}
          className="btn btn-secondary btn-sm"
        >
          {isDismissing ? "Saving…" : "Dismiss"}
        </button>
        {completionError && (
          <p className="w-full text-sm text-red-700" role="alert">
            We couldn&apos;t save this. Please try again.
          </p>
        )}
      </section>
    )
  }

  // The button names the next step, so nothing beside it has to.
  const actionClass = "btn btn-secondary btn-sm min-h-11 sm:min-h-9"

  return (
    <section
      className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 sm:px-5"
      aria-labelledby="activation-heading"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="w-full sm:w-52">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="activation-heading" className="text-base font-semibold text-zinc-900">
              Getting started
            </h2>
            <p className="text-sm tabular-nums text-zinc-600">
              {summary.completedCount} of {items.length}
            </p>
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ipn-soft"
            role="progressbar"
            aria-label="Getting started progress"
            aria-valuemin={0}
            aria-valuemax={items.length}
            aria-valuenow={summary.completedCount}
          >
            <div
              className="h-full rounded-full bg-ipn"
              style={{ width: `${(summary.completedCount / items.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
          {nextItem.id === "whatsapp" && (
            <>
              <button
                type="button"
                onClick={() => completeWhatsAppChoice("not_interested")}
                disabled={isConfirmingWhatsApp}
                className="btn btn-quiet btn-sm order-last min-h-11 px-2.5 sm:order-none sm:min-h-9"
              >
                Not interested
              </button>
              <button
                type="button"
                onClick={() => completeWhatsAppChoice("self_attested")}
                disabled={isConfirmingWhatsApp}
                className="btn btn-quiet btn-sm order-last min-h-11 px-2.5 sm:order-none sm:min-h-9"
              >
                {isConfirmingWhatsApp ? "Saving…" : "I’m already in"}
              </button>
            </>
          )}
          {nextItem.id === "tour" ? (
            <button type="button" onClick={startOrResume} className={actionClass}>
              {nextItem.title}
            </button>
          ) : nextItem.id === "participate" ? (
            // Any one of these finishes getting started.
            <>
              <Link href="/dashboard/events" className={actionClass}>RSVP to an event</Link>
              <Link href="/dashboard/conferences" className={actionClass}>RSVP to a conference</Link>
              <Link href="/dashboard/directory" className={actionClass}>Connect with a member</Link>
            </>
          ) : (
            <Link href={nextItem.href ?? "/dashboard"} className={`${actionClass} max-sm:w-full`}>
              {nextItem.title}
            </Link>
          )}
        </div>
      </div>
      {whatsappConfirmationError && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          We couldn’t save that confirmation. Try again.
        </p>
      )}
    </section>
  )
}
