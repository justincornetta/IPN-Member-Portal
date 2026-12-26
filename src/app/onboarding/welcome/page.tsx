import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame"
import { PortalFeatureGrid } from "@/components/onboarding/PortalFeatureGrid"
import { WelcomeContinue } from "@/components/onboarding/WelcomeContinue"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Welcome to IPN | Member Portal",
  description: "Meet the IPN Member Portal and continue to community onboarding.",
}

export default async function WelcomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  return (
    <OnboardingFrame
      current="welcome"
      title="Welcome to IPN"
      intro="You’ve joined a global, student-led community in the psychedelic field. Here’s what your membership includes."
    >
      <div className="rounded-2xl bg-white p-5 sm:p-7">
        <PortalFeatureGrid />
        <div className="mt-6">
          <WelcomeContinue />
        </div>
      </div>
    </OnboardingFrame>
  )
}
