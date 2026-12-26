import type { ReactNode } from "react"
import { BrandLockup } from "./BrandLockup"
import { OnboardingProgress, type OnboardingStep } from "./OnboardingProgress"

/** The plum page both onboarding steps share: logo and progress, a title, then the step itself. */
export function OnboardingFrame({
  current,
  title,
  intro,
  children,
}: {
  current: OnboardingStep
  title: string
  intro: string
  children: ReactNode
}) {
  return (
    <main className="relative isolate min-h-svh w-full overflow-x-clip bg-plum-deep">
      <div
        aria-hidden="true"
        className="absolute right-0 top-0 -z-10 h-80 w-full bg-[url('/onboarding/global-network.png')] bg-cover bg-center opacity-50 [mask-image:linear-gradient(to_bottom,black_45%,transparent)] md:w-3/4 md:opacity-60 md:[mask-composite:intersect] md:[mask-image:linear-gradient(to_bottom,black_45%,transparent),linear-gradient(to_right,transparent,black_45%)]"
      />
      <div className="mx-auto w-full max-w-5xl px-4 pb-8 pt-5 sm:px-6 sm:pt-8">
        <header className="flex items-center justify-between gap-4">
          <BrandLockup />
          <OnboardingProgress current={current} />
        </header>
        <h1 className="mt-8 text-3xl font-bold text-white sm:mt-12 sm:text-4xl">{title}</h1>
        <p className="mb-6 mt-2 max-w-xl text-base leading-6 text-white/90">{intro}</p>
        {children}
      </div>
    </main>
  )
}
