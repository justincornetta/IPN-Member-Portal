// Walks the community bulletin end to end: post, review, approve, broadcast
// queue, interest, report, email settings, unsubscribe, edit and delete.
//   node qa/member-experience/bulletin.mjs http://127.0.0.1:4370 out/bulletin [desktop|mobile]
import assert from "node:assert/strict"
import { mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { chromium } from "playwright"

const base = process.argv[2] || "http://127.0.0.1:4370"
const out = resolve(process.argv[3] || "qa-bulletin")
const mobile = process.argv[4] === "mobile"
mkdirSync(out, { recursive: true })
const id = (prefix, n) => `00000000-0000-4000-8000-${prefix}${n.toString(16).padStart(11, "0")}`
const JORDAN = id("a", 2), PRIYA = id("b", 1), MAYA = id("a", 1)

const browser = await chromium.launch()
const errors = []
async function signIn(user) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, timezoneId: "America/New_York", locale: "en-US" })
  await context.addCookies([{ name: "qa-user", value: user, url: base }])
  const page = await context.newPage()
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()) })
  return page
}
const open = (page, path) => page.goto(base + path, { waitUntil: "networkidle", timeout: 90_000 })
let step = 0
async function shot(page, label) {
  await page.waitForTimeout(400)
  await page.screenshot({ path: resolve(out, `${String(++step).padStart(2, "0")}-${label}.png`) })
}
async function rows(table, filters = []) {
  const response = await fetch(`${base}/api/qa/db`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ table, action: "select", fields: "*", returning: true, head: false, count: false, filters, ors: [], orders: [], order: [], payload: null, privileged: true }) })
  return (await response.json()).data
}
const check = (label) => console.log("ok", label)

await fetch(`${base}/api/qa/login?reset=1&next=/`, { redirect: "manual" })
const jordan = await signIn(JORDAN), priya = await signIn(PRIYA), maya = await signIn(MAYA)

// Jordan writes a study.
await open(jordan, "/dashboard/bulletin/new")
await jordan.getByRole("button", { name: "Preview" }).click()
await jordan.waitForFunction(() => document.activeElement?.id === "bulletin-title")
await shot(jordan, "form-errors")
check("an empty post shows what is missing and focuses the first field")
const TITLE = "How meditation experience shapes a first session"
await jordan.getByLabel("What is the study about?").fill(TITLE)
await jordan.getByLabel("Tell members about it").fill("We are asking people with a regular meditation practice about their first psychedelic session.\n\nEverything is anonymous.")
await jordan.getByLabel("Who can join").fill("Adults with a year or more of practice")
await jordan.getByLabel("Study page or sign-up form").fill("example.org/meditation")
await jordan.getByRole("button", { name: "Preview" }).click()
await jordan.waitForFunction(() => document.activeElement?.id === "bulletin-ethicsApproval")
await jordan.getByLabel("Ethics approval number").fill("IRB 2026-0902 (sample)")
await jordan.getByRole("button", { name: "Preview" }).click()
await jordan.getByText("In members’ inboxes").waitFor()
await shot(jordan, "preview")
await jordan.getByRole("button", { name: "Send for review" }).click()
await jordan.getByText("Sent for review").waitFor()
await shot(jordan, "sent")
const postId = new URL(jordan.url()).pathname.split("/").pop()
check("a study can't be sent without an ethics number, and then goes to review")

// Priya reviews. Jordan edits while Priya is reading, so the stale approval is refused.
await open(priya, "/dashboard/bulletin?view=review")
const card = priya.getByRole("article", { name: TITLE })
await jordan.getByRole("link", { name: "Edit post" }).click()
await jordan.getByLabel("Time needed").fill("One 20-minute survey")
await jordan.getByRole("button", { name: "Preview" }).click()
await jordan.getByRole("button", { name: "Send for review" }).click()
await jordan.getByText("Sent for review").waitFor()
await card.getByRole("button", { name: "Approve and email members" }).click()
await card.getByText("changed this post while you were reading").waitFor()
check("approving a version the reviewer hasn't seen is refused")
await priya.reload({ waitUntil: "networkidle" })
await card.scrollIntoViewIfNeeded()
await shot(priya, "review")
await card.getByRole("button", { name: "Send back" }).click()
await card.getByLabel("Note to Jordan").fill("Please say how long people have to take part.")
await card.getByRole("button", { name: "Send back" }).click()
await priya.getByText("Sent back to the author with your note.").waitFor()
await jordan.reload({ waitUntil: "networkidle" })
await jordan.getByText("Please say how long people have to take part.").waitFor()
await shot(jordan, "sent-back")
await jordan.getByRole("link", { name: "Edit post" }).click()
await jordan.getByLabel("Last day to join").fill(new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10))
await jordan.getByRole("button", { name: "Preview" }).click()
await jordan.getByRole("button", { name: "Send for review" }).click()
await jordan.getByText("Sent for review").waitFor()
check("a post sent back shows the note and can be fixed and sent again")

await priya.reload({ waitUntil: "networkidle" })
await card.getByRole("button", { name: "Approve and email members" }).click()
const status = priya.getByText(/^Published\. An email to \d+ members/)
await status.waitFor()
await priya.waitForTimeout(500)
assert.ok(await status.evaluate((element) => { const { top, bottom } = element.getBoundingClientRect(); return top >= 0 && bottom <= innerHeight }), "the result is on screen")
await shot(priya, "approved")
const sent = Number((await status.textContent()).match(/\d+/)[0])
const queued = (await rows("member_notification_deliveries")).filter((row) => row.kind === "bulletin_post" && row.bulletin_post_id === postId)
assert.equal(queued.length, sent)
assert.ok(sent > 5 && new Set(queued.map((row) => row.recipient_user_id)).size === sent)
assert.ok(!queued.some((row) => row.recipient_user_id === JORDAN))
check(`approval queues one email each for ${sent} members and none for the author`)

// Maya finds it, says yes, reports another post and changes email settings.
await open(maya, "/dashboard")
await maya.getByRole("heading", { name: "From the bulletin" }).scrollIntoViewIfNeeded()
await maya.getByRole("link", { name: new RegExp(TITLE) }).first().click()
await maya.getByRole("button", { name: "I’m interested" }).click()
await maya.getByText("Jordan has your name and email").waitFor()
await shot(maya, "interested")
assert.ok((await rows("member_notification_deliveries")).some((row) => row.kind === "bulletin_interest" && row.actor_user_id === MAYA && row.recipient_user_id === JORDAN))
await jordan.reload({ waitUntil: "networkidle" })
await jordan.getByRole("heading", { name: "Interested members (1)" }).scrollIntoViewIfNeeded()
await shot(jordan, "author-sees-interest")
check("the study's author gets the interested member's name and an email")

await open(maya, `/dashboard/bulletin/${id("9", 3)}`)
await maya.getByRole("button", { name: "Report this post" }).click()
await maya.getByRole("dialog").getByRole("radio").first().check()
await shot(maya, "report")
await maya.getByRole("button", { name: "Send report" }).click()
await maya.getByText("Thanks for telling us").waitFor()
assert.equal((await rows("bulletin_reports")).length, 2)
check("a member can report a post")

await open(maya, "/dashboard/bulletin")
await maya.getByRole("button", { name: "Email settings" }).click()
await maya.getByRole("checkbox", { name: "Opportunities" }).uncheck()
await shot(maya, "email-settings")
await maya.getByRole("button", { name: "Save", exact: true }).click()
await maya.getByRole("dialog").waitFor({ state: "hidden" })
assert.deepEqual((await rows("bulletin_email_preferences"))[0].kinds.sort(), ["community", "research", "study"])

await open(priya, "/dashboard/bulletin?view=review")
await priya.getByRole("article", { name: "Small grants for campus education events" }).getByRole("button", { name: "Approve and email members" }).click()
await status.waitFor()
const grants = (await rows("member_notification_deliveries")).filter((row) => row.kind === "bulletin_post" && row.bulletin_post_id === id("9", 6))
assert.ok(grants.length && !grants.some((row) => row.recipient_user_id === MAYA))
check("someone who turned off opportunities isn't emailed about one")

// Unsubscribe from an email, signed out.
const token = queued.find((row) => row.recipient_user_id === PRIYA).id
const visitor = await (await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage()
await open(visitor, `/api/bulletin/unsubscribe/${token}`)
assert.ok(!(await rows("bulletin_email_preferences")).some((row) => row.user_id === PRIYA), "opening the link changes nothing")
await visitor.getByRole("button", { name: "Unsubscribe" }).click()
await visitor.getByRole("heading", { name: "You’re unsubscribed" }).waitFor()
await shot(visitor, "unsubscribed")
assert.deepEqual((await rows("bulletin_email_preferences")).find((row) => row.user_id === PRIYA).kinds, [])
assert.equal((await fetch(`${base}/api/bulletin/unsubscribe/${queued[0].id}`, { method: "POST" })).status, 200)
assert.equal((await fetch(`${base}/api/bulletin/unsubscribe/${id("0", 1)}`, { method: "POST" })).status, 404)
check("unsubscribe works without signing in, only on the button")

// A small edit returns the post to review and never emails twice.
await open(jordan, `/dashboard/bulletin/${postId}/edit`)
await jordan.getByLabel("Time needed").fill("One 15-minute survey")
await jordan.getByRole("button", { name: "Preview" }).click()
await jordan.getByRole("button", { name: "Send for review" }).click()
await jordan.getByText("Sent for review").waitFor()
await open(maya, "/dashboard/bulletin")
assert.equal(await maya.getByText(TITLE).count(), 0)
await open(priya, "/dashboard/bulletin?view=review")
await card.getByRole("button", { name: "Approve", exact: true }).click()
await priya.getByText("no new email went out").waitFor()
assert.equal((await rows("member_notification_deliveries")).filter((row) => row.kind === "bulletin_post" && row.bulletin_post_id === postId).length, sent)
check("an edited post is reviewed again and members aren't emailed twice")

await open(jordan, `/dashboard/bulletin/${postId}`)
await jordan.getByRole("button", { name: "Delete post" }).click()
await jordan.getByRole("button", { name: "Delete", exact: true }).click()
await jordan.waitForURL(/view=mine/)
assert.equal((await rows("bulletin_posts")).some((row) => row.id === postId), false)
await open(jordan, "/dashboard/bulletin?view=review")
assert.equal(await jordan.getByRole("heading", { name: "Waiting for review" }).count(), 0)
check("the author can delete a post, and members can't open the review queue")

// No sideways scrolling anywhere.
for (const path of ["/dashboard/bulletin", `/dashboard/bulletin/${id("9", 1)}`, "/dashboard/bulletin/new", "/dashboard"]) {
  await open(maya, path)
  assert.ok(await maya.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path)
}
assert.deepEqual(errors, [])
check("no sideways scrolling and no browser errors")
await browser.close()
