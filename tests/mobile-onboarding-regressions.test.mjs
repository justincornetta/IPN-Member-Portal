import assert from "node:assert/strict"
import test from "node:test"
import { readFile } from "node:fs/promises"

const root = new URL("../", import.meta.url)

async function source(path) {
  return readFile(new URL(path, root), "utf8")
}

test("registration step changes reset scroll and focus an announced step heading", async () => {
  const register = await source("src/app/register/RegistrationForm.tsx")

  assert.match(register, /contentRef\.current\?\.scrollIntoView\(\{[\s\S]*?block: "start"/)
  assert.match(register, /prefers-reduced-motion: reduce/)
  assert.match(register, /stepHeadingRef\.current\?\.focus\(\{ preventScroll: true \}\)/)
  assert.match(register, /Step \{step\} of \{STEPS\.length\}: \{STEPS\[step - 1\]\}/)
})

test("registration school guidance uses readable spacing and secondary contrast", async () => {
  const register = await source("src/app/register/RegistrationForm.tsx")

  assert.match(register, /mt-1\.5 text-sm leading-5 text-zinc-600[^>]*>Showing schools/)
})

test("mobile profile owns one save action and reserves space for it", async () => {
  const profile = await source("src/app/dashboard/profile/ProfileForm.tsx")

  assert.match(profile, /flex flex-col gap-8 pb-28 sm:pb-0/)
  assert.match(profile, /max-sm:fixed max-sm:inset-x-3 max-sm:bottom-\[calc\(5rem\+env\(safe-area-inset-bottom\)\)\]/)
  assert.match(profile, /hasSaveStatus \? "" : "max-sm:hidden"/)
  assert.equal(profile.match(/"Save changes"/g)?.length, 1)
})

test("profile crop dialog keeps visible context, square crop area, and touch-safe controls", async () => {
  const profile = await source("src/app/dashboard/profile/ProfileForm.tsx")

  assert.match(profile, /max-h-\[calc\(100dvh-2rem\)\]/)
  assert.match(profile, /id="crop-dialog-title" className="text-base font-semibold text-white"/)
  assert.match(profile, /relative aspect-square w-full flex-none bg-zinc-950/)
  assert.match(profile, /paddingBottom: "max\(1rem, env\(safe-area-inset-bottom\)\)"/)
  assert.match(profile, /min-h-11 flex-1[^>]*>[\s\S]*?Cancel/)
  assert.match(profile, /min-h-11 flex-1[^>]*>[\s\S]*?Save photo/)
})

test("feedback tour step opens the form below a top-positioned prompt with resilient controls", async () => {
  const [tour, feedback] = await Promise.all([
    source("src/components/product-tour/ProductTourProvider.tsx"),
    source("src/components/FeedbackFooter.tsx"),
  ])

  assert.match(tour, /CustomEvent\("ipn:open-feedback", \{ detail: \{ guided: true \} \}\)/)
  assert.match(tour, /window\.scrollTo\(\{ top: 0, behavior: reduceMotion \? "auto" : "smooth" \}\)/)
  assert.match(tour, /fixed inset-0 z-\[70\]/)
  assert.match(tour, /step\.id === "feedback"/)
  assert.match(tour, /top-\[calc\(1rem\+env\(safe-area-inset-top\)\)\]/)
  assert.ok((tour.match(/min-h-11 min-w-11/g) ?? []).length >= 2)
  assert.match(feedback, /data-tour-guided-feedback=\{guided \? "true" : undefined\}/)
  assert.match(feedback, /max-h-\[calc\(100dvh-18rem\)\]/)
  assert.doesNotMatch(feedback, /hidden md:block/)
  assert.match(feedback, /<FeedbackForm onComplete=\{onClose\} autoFocus=\{!guided\} \/>/)
})

test("welcome lists what membership includes and shows Continue without waiting on an animation", async () => {
  const [page, frame, features] = await Promise.all([
    source("src/app/onboarding/welcome/page.tsx"),
    source("src/components/onboarding/OnboardingFrame.tsx"),
    source("src/components/onboarding/PortalFeatureGrid.tsx"),
  ])

  assert.match(page, /title="Welcome to IPN"/)
  assert.ok(page.indexOf("<PortalFeatureGrid") < page.indexOf("<WelcomeContinue"))
  assert.equal(features.match(/label: "/g)?.length, 5)
  assert.match(frame, /min-h-svh/)
  assert.doesNotMatch(frame + features, /animate|animation|overflow-y-hidden/)
})

test("WhatsApp onboarding uses one channel picker with concise join actions at every width", async () => {
  const [landing, channels] = await Promise.all([
    source("src/components/onboarding/WhatsAppLanding.tsx"),
    source("src/components/onboarding/channels.ts"),
  ])

  assert.doesNotMatch(landing, /on this device/)
  assert.doesNotMatch(landing, /Finish joining channels/)
  assert.match(await source("src/app/onboarding/whatsapp/page.tsx"), /Meet the community on WhatsApp/)
  assert.equal(landing.match(/role="radiogroup"/g)?.length, 1)
  assert.match(landing, /`Join \$\{selected\.name\}`/)
  assert.match(landing, /md:grid-cols-\[minmax\(0,1fr\)_19rem\]/)
  assert.match(landing, /"mobile_direct" : "desktop_direct"/)
  assert.match(landing, /\{channel\.description\}/)
  assert.equal(channels.match(/prompt:/g)?.length, 3)
})
