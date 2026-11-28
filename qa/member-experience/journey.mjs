// Walks the member journey a real person takes, saving a screenshot at each step:
// register -> welcome -> WhatsApp -> home -> RSVP -> conference RSVP -> profile.
//   node qa/member-experience/journey.mjs http://127.0.0.1:4370 out/journey [desktop|mobile]
import { chromium } from "playwright"
import { mkdirSync } from "node:fs"
import { resolve } from "node:path"

const base = process.argv[2] || "http://127.0.0.1:4370"
const out = resolve(process.argv[3] || "qa-journey")
const mode = process.argv[4] || "desktop"
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: mode === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  isMobile: mode === "mobile", hasTouch: mode === "mobile",
  timezoneId: "America/New_York", locale: "en-US",
})
const outbound = []
await context.route(/chat\.whatsapp\.com|zoom\.us|partiful\.com|example\.org|linkedin\.com|youtube\.com|api\.mapbox\.com|mcusercontent\.com/, route => {
  outbound.push(route.request().url())
  return route.fulfill({ status: 200, contentType: "text/html", body: "<h1>External site (blocked in preview)</h1>" })
})
const page = await context.newPage()
const errors = []
page.on("pageerror", error => errors.push(error.message))
let step = 0
async function shot(label) {
  step += 1
  await page.waitForTimeout(600)
  const file = `${String(step).padStart(2, "0")}-${label}-${mode}.png`
  await page.screenshot({ path: resolve(out, file) })
  console.log("step", file, page.url().replace(base, ""))
}
async function attempt(label, action) {
  try {
    await action()
  } catch (error) {
    console.log("FAILED", label, String(error.message).split("\n")[0])
    await shot(`failed-${label}`)
  }
}

await page.goto(`${base}/api/qa/login?reset=1&next=/register`, { waitUntil: "networkidle" })
await shot("register-account")
await attempt("register", async () => {
  await page.fill("#first_name", "Riley")
  await page.fill("#last_name", "Park")
  await page.fill("#email", "riley.park@example.test")
  await page.fill("#password", "preview-only-123")
  await page.fill("#confirm_password", "preview-only-123")
  await page.getByRole("button", { name: /^next/i }).click()
  await shot("register-location")
  await page.selectOption("#country", "United States")
  await page.waitForTimeout(300)
  if (await page.locator("#state").count()) await page.selectOption("#state", "Massachusetts")
  await page.locator("#city").fill("Boston")
  await page.waitForTimeout(1500)
  const suggestion = page.locator("[role=listbox] [role=option]").first()
  if (await suggestion.count()) await suggestion.click()
  else await page.locator("#city").press("Enter").catch(() => {})
  await page.selectOption("#persona", "Undergraduate student")
  await page.locator("#school").fill("Boston Univ")
  await page.waitForTimeout(500)
  const school = page.locator("[role=listbox] [role=option]").first()
  if (await school.count()) await school.click()
  await shot("register-location-filled")
  await page.getByRole("button", { name: /^next/i }).click()
  await shot("register-background")
  await page.getByLabel("Science, Technology, Engineering, Mathematics (STEM)").check()
  await page.getByLabel(/Not yet/).check()
  const barrier = page.getByLabel(/still a student/)
  if (await barrier.count()) await barrier.check()
  await page.getByRole("button", { name: /^next/i }).click()
  await shot("register-about")
  await page.fill("#role_and_goals", "Neuroscience student hoping to work in a psychedelic research lab.")
  await page.fill("#inspiration", "An IPN Lab on psilocybin trials.")
  await page.fill("#support_needs", "Finding research positions.")
  await page.getByLabel("Friend / Colleague").check()
  await shot("register-about-filled")
  await page.getByRole("button", { name: /create account/i }).click()
  await page.waitForURL(/onboarding|dashboard/, { timeout: 30_000 })
  await page.waitForLoadState("networkidle")
  await shot("after-register")
})

await attempt("welcome", async () => {
  if (!page.url().includes("/onboarding/welcome")) await page.goto(`${base}/onboarding/welcome?motion=editorial`, { waitUntil: "networkidle" })
  await page.getByRole("button", { name: /continue/i }).first().click().catch(() => page.getByRole("link", { name: /continue/i }).first().click())
  await page.waitForLoadState("networkidle")
  await shot("whatsapp-step")
})

await attempt("whatsapp-join", async () => {
  const join = page.getByRole("button", { name: /join/i }).or(page.getByRole("link", { name: /join/i })).first()
  const [popup] = await Promise.all([context.waitForEvent("page", { timeout: 5000 }).catch(() => null), join.click()])
  await page.waitForTimeout(1500)
  if (popup) { console.log("whatsapp opened", popup.url()); await popup.close() }
  await shot("whatsapp-after-join")
  const proceed = page.getByRole("link", { name: /continue to member portal|member portal|continue/i }).or(page.getByRole("button", { name: /continue to member portal|continue/i })).first()
  await proceed.click()
  await page.waitForURL(/dashboard/, { timeout: 20_000 })
  await page.waitForLoadState("networkidle")
  await shot("first-home")
})

await attempt("home-rsvp", async () => {
  await page.goto(`${base}/dashboard`, { waitUntil: "networkidle" })
  const rsvp = page.getByRole("button", { name: /^rsvp|reserve|save my spot|i'm going/i }).first()
  if (await rsvp.count()) {
    await rsvp.click()
    await shot("home-rsvp-clicked")
  } else console.log("NOTE home has no RSVP button")
})

await attempt("events-rsvp", async () => {
  await page.goto(`${base}/dashboard/events`, { waitUntil: "networkidle" })
  await shot("events")
  const card = page.locator("article, li, div").filter({ hasText: "Connectedness and mental health" }).last()
  const rsvp = page.getByRole("button", { name: /^rsvp$/i }).first()
  await rsvp.click()
  await shot("events-rsvp-dialog")
  const confirm = page.getByRole("dialog").getByRole("button", { name: /confirm|rsvp|yes|save my spot/i }).first()
  if (await confirm.count()) {
    await confirm.click()
    await shot("events-rsvp-confirmed")
  }
  void card
})

await attempt("add-to-calendar", async () => {
  const dialog = page.getByRole("dialog")
  if (await dialog.count()) await page.keyboard.press("Escape")
  await page.goto(`${base}/dashboard/events/connectedness-and-mental-health`, { waitUntil: "networkidle" })
  await shot("event-detail")
  await page.getByRole("button", { name: /add to calendar/i }).first().click()
  await shot("calendar-menu")
})

await attempt("conference-rsvp", async () => {
  await page.goto(`${base}/dashboard/conferences/northeast-psychedelic-research-symposium`, { waitUntil: "networkidle" })
  await shot("conference")
  await page.getByRole("button", { name: /i'm going|rsvp|attending/i }).first().click()
  await shot("conference-rsvp")
})

await attempt("profile", async () => {
  await page.goto(`${base}/dashboard/profile`, { waitUntil: "networkidle" })
  await shot("profile")
})

console.log("outbound", JSON.stringify(outbound))
console.log("page errors", JSON.stringify(errors))
await browser.close()
