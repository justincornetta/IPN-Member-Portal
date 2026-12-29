import test from "node:test"
import assert from "node:assert/strict"
import { instagramPosts, matchInstagramPost } from "../src/lib/leadership-workflows/post-match.ts"

// Real IPN captions, so the rule is held to how posts are actually written.
const posts = instagramPosts([
  { date: "2026-12-21T22:12:42+0000", caption: "PsychedelX talk coach applications are now live! As a Talk Coach, you will have a valuable opportunity", permalink: "https://www.instagram.com/p/live/" },
  { date: "2026-12-18T22:00:01+0000", caption: "PsychedelX is back for the 7th year! Applications to join as a talk coach will open soon. #psychedelx2027", permalink: "https://www.instagram.com/p/soon/" },
  { date: "2026-12-02T17:38:34+0000", caption: "Our inaugural IPN Member Office Hours are tomorrow!", permalink: "https://www.instagram.com/p/hours/" },
  { date: "2026-11-13T15:35:22+0000", caption: "Leadership applications are open!", permalink: "https://www.instagram.com/p/leaders/" },
  { date: null, caption: "No date", permalink: "https://www.instagram.com/p/none/" }
])
const request = (title, { postedBy = "", scheduledDate = "", postedDate = "", publishedUrl = "", ...media } = {}, id = "r") => ({
  id, title,
  media: { platforms: ["Instagram"], postedBy, deliverables: [{ scheduledDate, postedDate, publishedUrl }], ...media }
})
const found = (...args) => {
  const match = matchInstagramPost(...args)
  return match && [match.post.url.split("/")[4], match.by]
}

test("Instagram posts use Eastern dates and skip undated rows", () => {
  assert.equal(posts.length, 4)
  assert.equal(instagramPosts([{ date: "2026-12-22T03:00:00+0000", caption: "", permalink: "https://www.instagram.com/p/x/" }])[0].date, "2026-12-21")
})

test("a caption that shares the title is matched, the teaser for it is not", () => {
  const coach = "PsychedelX 2027 Talk Coach Applications are LIVE!"
  assert.deepEqual(found(request(coach, { scheduledDate: "2026-12-21" }), posts), ["live", "title"])
  assert.equal(found(request(coach, { scheduledDate: "2026-12-20" }), posts.filter((p) => !p.url.includes("live"))), null)
  assert.deepEqual(found(request("IPN Member Office Hours", { postedBy: "2026-12-04" }), posts), ["hours", "title"])
  assert.equal(found(request("IPN Member Office Hours", { postedBy: "2027-01-08" }), posts), null)
})

test("a same-day post with other wording is only a suggestion", () => {
  assert.deepEqual(found(request("IPN Recruitment 2026-2027", { scheduledDate: "2026-11-13" }), posts), ["leaders", "date"])
  assert.equal(found(request("IPN Recruitment 2026-2027", { postedBy: "2026-11-13" }), posts), null)
})

test("no match without an Instagram channel, a date, or a free post", () => {
  const dated = { scheduledDate: "2026-12-02" }
  assert.equal(found(request("Member Office Hours", { ...dated, platforms: ["LinkedIn"] }), posts), null)
  assert.equal(found(request("Member Office Hours", { ...dated, assetOnly: true }), posts), null)
  assert.equal(found(request("Member Office Hours"), posts), null)
  const other = request("Earlier request", { publishedUrl: "https://www.instagram.com/p/hours/" }, "other")
  assert.equal(found(request("Member Office Hours", dated), posts, [other]), null)
})
