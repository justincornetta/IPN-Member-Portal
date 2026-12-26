import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame"
import { WhatsAppLanding } from "@/components/onboarding/WhatsAppLanding"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Connect on WhatsApp | IPN Member Portal",
  description: "Choose the IPN WhatsApp conversations that fit you.",
}

export default async function WhatsAppPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  return (
    <OnboardingFrame
      current="whatsapp"
      title="Meet the community on WhatsApp"
      intro="Pick a channel to join. You’ll be added to Announcements too."
    >
      <WhatsAppLanding />
    </OnboardingFrame>
  )
}
