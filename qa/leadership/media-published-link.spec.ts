import { randomUUID } from "node:crypto"
import { expect, test, type APIRequestContext, type Page } from "@playwright/test"

async function open(page: Page, request: APIRequestContext, title: string, scheduledDate: string) {
  const media = { type: "announcement", team: "Media", brief: "Share it", postedBy: "2026-10-20", platforms: ["Instagram", "LinkedIn"], needsCopyHelp: true, reference: "https://www.instagram.com/p/example/ same layout" }
  const created = (await (await request.post("/api/admin/workflows", { data: { id: randomUUID(), kind: "media", title, media } })).json()).data
  const { data } = await (await request.get("/api/admin/workflows")).json()
  const saved = await request.patch(`/api/admin/workflows/${created.id}`, { data: {
    action: "media_save", revision: created.revision, ownerId: data.user.id, status: "assigned",
    publication: { scheduledDate, assetUrl: "https://canva.link/example" }
  } })
  expect(saved.ok()).toBeTruthy()
  await page.goto("/workflow-preview/media")
  await page.getByRole("button", { name: `Open media request: ${title}`, exact: true }).click()
}

for (const width of [1440, 390])
  test(`Published fills in the matching Instagram link and date at ${width}px`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 1000 })
    await open(page, request, `PsychedelX Talk Coach Applications ${width === 390 ? "2027" : ""}`.trim(), "2026-10-19")
    const stage = page.getByLabel("Move request to")
    const link = page.getByLabel("Published link (optional)")
    const date = page.getByLabel("Actual posting date")
    await expect(page.getByRole("group", { name: "Instagram post" })).toContainText("Instagram post found, Oct 19")
    await stage.selectOption("posted")
    await expect(link).toHaveValue("https://www.instagram.com/p/demo-talk-coach/")
    await expect(date).toHaveValue("2026-10-19")
    await page.screenshot({ path: `/tmp/media-link-filled-${width}.png` })
    // Moving away clears only what was filled in, so the request can still be saved.
    await stage.selectOption("cancelled")
    await expect(link).toHaveValue("")
    await expect(date).toHaveValue("")
    await stage.selectOption("posted")
    await link.fill("")
    await page.getByRole("button", { name: "Save", exact: true }).click()
    // Published without a saved link: the found post is still shown.
    await expect(page.getByText("Published", { exact: true }).first()).toBeVisible()
    await expect(stage).toBeDisabled()
    await expect(page.getByRole("link", { name: "View post" })).toHaveAttribute("href", "https://www.instagram.com/p/demo-talk-coach/")
    await page.getByRole("group", { name: "Instagram post" }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `/tmp/media-link-published-${width}.png` })
  })

test("a same-day post is offered, never filled in, and no link is needed to publish", async ({ page, request }) => {
  await open(page, request, "Annual recruitment", "2026-10-14")
  await expect(page.getByRole("region", { name: "Example of the look you want" }).getByRole("link")).toHaveAttribute("href", "https://www.instagram.com/p/example/")
  const match = page.getByRole("group", { name: "Instagram post" })
  await expect(match).toContainText("Possible Instagram post, Oct 14")
  await page.getByLabel("Move request to").selectOption("posted")
  await expect(page.getByLabel("Published link (optional)")).toHaveValue("")
  await expect(page.getByLabel("Actual posting date")).toHaveValue("2026-10-14")
  await page.getByRole("button", { name: "Use this link and date" }).click()
  await expect(page.getByLabel("Published link (optional)")).toHaveValue("https://www.instagram.com/p/demo-leadership/")
  await page.getByLabel("Published link (optional)").fill("")
  const linkedin = page.getByLabel("LinkedIn post link (optional)")
  await linkedin.fill("https://example.com/post")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByText("The LinkedIn post link must be a linkedin.com address.").first()).toBeVisible()
  await linkedin.fill("https://www.linkedin.com/feed/update/urn:li:share:1/")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByLabel("Move request to")).toBeDisabled()
  await expect(linkedin).toHaveValue("https://www.linkedin.com/feed/update/urn:li:share:1/")
})

test("review notes and comments say they post to Slack only while a draft is in review", async ({ page, request }) => {
  await open(page, request, "Review note request", "2026-10-14")
  const hint = page.getByText("During review, this also posts to the request’s Slack thread.")
  await expect(page.getByLabel("Review notes")).toBeVisible()
  await expect(hint).toHaveCount(0)
  await page.getByLabel("Move request to").selectOption("director_review")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(hint.first()).toBeVisible()
  await page.getByLabel("Review notes").scrollIntoViewIfNeeded()
  await page.screenshot({ path: "/tmp/media-review-hint.png" })
})
