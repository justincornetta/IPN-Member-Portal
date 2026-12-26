import Link from "next/link"

export type OnboardingStep = "welcome" | "whatsapp"

/** Where the member is in the two onboarding steps. The finished step links back. */
export function OnboardingProgress({ current }: { current: OnboardingStep }) {
  return (
    <nav aria-label="Onboarding progress">
      <ol className="flex items-center gap-2 text-sm text-white/80">
        <li aria-current={current === "welcome" ? "step" : undefined} className={current === "welcome" ? "font-semibold text-white" : ""}>
          {current === "whatsapp" ? (
            <Link href="/onboarding/welcome" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
              Welcome
            </Link>
          ) : "Welcome"}
        </li>
        <li aria-hidden="true">/</li>
        <li aria-current={current === "whatsapp" ? "step" : undefined} className={current === "whatsapp" ? "font-semibold text-white" : ""}>
          WhatsApp
        </li>
        <li aria-hidden="true">/</li>
        <li>Portal</li>
      </ol>
    </nav>
  )
}
