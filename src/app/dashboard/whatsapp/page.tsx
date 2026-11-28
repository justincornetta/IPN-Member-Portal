import type { Metadata } from "next"
import { WhatsAppLanding } from "@/components/onboarding/WhatsAppLanding"
import styles from "@/components/onboarding/onboarding.module.css"

export const metadata: Metadata = {
  title: "WhatsApp | IPN Member Portal",
  description: "Join the IPN WhatsApp channels.",
}

// Members can come back to the channels any time from the sidebar, without
// re-entering the onboarding steps.
export default function DashboardWhatsAppPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-8">
      <div className={`${styles.onboardingShell} ${styles.whatsappShell} ${styles.portalShell}`}>
        <div className={styles.whatsappFrame}>
          <WhatsAppLanding mode="portal" />
        </div>
      </div>
    </div>
  )
}
