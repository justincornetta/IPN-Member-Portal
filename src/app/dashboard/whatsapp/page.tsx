import type { Metadata } from "next"
import { WhatsAppLanding } from "@/components/onboarding/WhatsAppLanding"

export const metadata: Metadata = {
  title: "WhatsApp | IPN Member Portal",
  description: "Join the IPN WhatsApp channels.",
}

// Members can come back to the channels any time from the sidebar, without
// re-entering the onboarding steps.
export default function DashboardWhatsAppPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">WhatsApp</h1>
      <p className="mb-4 mt-1 text-base leading-6 text-zinc-600">
        Pick a channel to join. You’ll be added to Announcements too.
      </p>
      <WhatsAppLanding mode="portal" />
    </div>
  )
}
