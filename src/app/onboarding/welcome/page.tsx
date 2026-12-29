import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { BrandLockup } from "@/components/onboarding/BrandLockup"
import { OnboardingProgress } from "@/components/onboarding/OnboardingProgress"
import { PortalFeatureGrid } from "@/components/onboarding/PortalFeatureGrid"
import { WelcomeContinue } from "@/components/onboarding/WelcomeContinue"
import { createClient } from "@/lib/supabase/server"
import styles from "@/components/onboarding/onboarding.module.css"

export const metadata: Metadata = {
  title: "Welcome to IPN | Member Portal",
  description: "Meet the IPN Member Portal and continue to community onboarding.",
}

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ motion?: string | string[] }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const motion = (await searchParams).motion
  const editorialMotion = motion === "editorial"

  return (
    <main className={`${styles.onboardingShell} ${editorialMotion ? styles.motionEditorial : ""}`}>
      <section className={styles.welcomeFrame}>
        <div className={styles.welcomeHero}>
          <div className={styles.welcomeMap} aria-hidden="true" />
          <header className={styles.welcomeHeader}>
            <BrandLockup />
            <OnboardingProgress current="welcome" editorialMotion={editorialMotion} />
          </header>
          <div className={styles.welcomeCopy}>
            <h1>Welcome to IPN</h1>
            <p>
              We are a global, student-led network for students and early-career
              professionals in the psychedelic field.
            </p>
          </div>
        </div>

        <div className={styles.portalPanel}>
          <div className={styles.portalIntro}>
            <h2>What you can do in the portal</h2>
          </div>
          <PortalFeatureGrid />
          <WelcomeContinue editorialMotion={editorialMotion} />
        </div>
      </section>
    </main>
  )
}
