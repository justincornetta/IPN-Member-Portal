"use client"

import Link from "next/link"
import { saveOnboardingFlowProgress } from "@/lib/onboarding/actions"

export function WelcomeContinue() {
  function saveWelcomeProgress() {
    void saveOnboardingFlowProgress({
      flow: "welcome",
      currentStep: "complete",
      complete: true,
    })
  }

  return (
    <Link href="/onboarding/whatsapp" className="btn btn-primary w-full sm:w-auto sm:min-w-48" onClick={saveWelcomeProgress}>
      Continue
    </Link>
  )
}
