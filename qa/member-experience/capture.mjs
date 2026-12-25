// Captures every member page at desktop and phone width.
//   node qa/member-experience/capture.mjs http://127.0.0.1:4370 out/after
import { chromium } from "playwright"
import { mkdirSync } from "node:fs"
import { resolve } from "node:path"

const base = process.argv[2] || "http://127.0.0.1:4370"
const out = resolve(process.argv[3] || "qa-screenshots")
const only = process.argv[4] ? new RegExp(process.argv[4]) : null
mkdirSync(out, { recursive: true })
const newsletterCover = resolve(process.cwd(), "public/newsletters/2026/september.png")

const NEW = "00000000-0000-4000-8000-a00000000001"
const ACTIVE = "00000000-0000-4000-8000-a00000000002"

export const PAGES = [
  ["01-landing", "/", null],
  ["02-register", "/register", null],
  ["03-login", "/login", null],
  ["04-welcome", "/onboarding/welcome?motion=editorial", NEW],
  ["05-whatsapp-onboarding", "/onboarding/whatsapp?motion=editorial", NEW],
  ["06-home-new-member", "/dashboard?onboarding=1", NEW],
  ["07-home-active-member", "/dashboard", ACTIVE],
  ["08-events", "/dashboard/events", ACTIVE],
  ["09-event-detail", "/dashboard/events/mapping-the-qualia-of-consciousness", ACTIVE],
  ["10-event-detail-not-registered", "/dashboard/events/connectedness-and-mental-health", ACTIVE],
  ["11-recordings", "/dashboard/events?tab=recordings", ACTIVE],
  ["12-conferences", "/dashboard/conferences", ACTIVE],
  ["13-conference-detail", "/dashboard/conferences/northeast-psychedelic-research-symposium", ACTIVE],
  ["14-directory", "/dashboard/directory", ACTIVE],
  ["15-profile-new-member", "/dashboard/profile", NEW],
  ["16-profile-active-member", "/dashboard/profile", ACTIVE],
  ["17-resources", "/dashboard/resources", ACTIVE],
  ["18-whatsapp-member", "/dashboard/whatsapp", ACTIVE],
  ["19-bulletin", "/dashboard/bulletin", ACTIVE],
  ["20-bulletin-post", "/dashboard/bulletin/00000000-0000-4000-8000-900000000001", ACTIVE],
  ["21-bulletin-new", "/dashboard/bulletin/new", ACTIVE],
  ["22-bulletin-review", "/dashboard/bulletin?view=review", "00000000-0000-4000-8000-b00000000001"],
]

const browser = await chromium.launch()
for (const [viewportName, viewport, mobile] of [["desktop", { width: 1440, height: 900 }, false], ["mobile", { width: 390, height: 844 }, true]]) {
  for (const [name, path, user] of PAGES) {
    if (only && !only.test(name)) continue
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, timezoneId: "America/New_York", locale: "en-US" })
    // Newsletter covers live on Mailchimp's CDN, which this sandbox cannot reach.
    await context.route(/mcusercontent\.com/, route => route.fulfill({ path: newsletterCover }))
    await context.route(/chat\.whatsapp\.com|zoom\.us|partiful\.com|example\.org|linkedin\.com|youtube\.com|api\.mapbox\.com/, route => route.abort())
    if (user) await context.addCookies([{ name: "qa-user", value: user, url: base }])
    const page = await context.newPage()
    try {
      await page.goto(base + path, { waitUntil: "networkidle", timeout: 90_000 })
    } catch {
      await page.waitForTimeout(3000)
    }
    await page.waitForTimeout(1200)
    await page.screenshot({ path: resolve(out, `${name}-${viewportName}.png`) })
    // The portal scrolls inside an app shell, so grow the viewport to the
    // tallest scroll container for a full-length capture.
    const height = await page.evaluate(() => {
      let tallest = document.documentElement.scrollHeight
      for (const element of document.querySelectorAll("*")) {
        const style = getComputedStyle(element)
        if (/(auto|scroll)/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 4)
          tallest = Math.max(tallest, element.scrollHeight + element.getBoundingClientRect().top + (window.innerHeight - element.getBoundingClientRect().bottom))
      }
      return Math.ceil(tallest)
    })
    if (height > viewport.height + 4) {
      await page.setViewportSize({ width: viewport.width, height: Math.min(height, 9000) })
      await page.waitForTimeout(700)
    }
    await page.screenshot({ path: resolve(out, `${name}-${viewportName}-full.png`), fullPage: true })
    console.log("captured", name, viewportName, page.url().replace(base, ""))
    await context.close()
  }
}
await browser.close()
