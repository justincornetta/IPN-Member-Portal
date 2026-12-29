// Find the Instagram post for a media request, so nobody has to paste its link.
// Posts come from the daily analytics refresh; nothing here calls Instagram.
import type { WorkflowRequest } from "./domain"

export type InstagramPost = { url: string; date: string; caption: string }
// "title": the caption shares the request's title words. "date": the only post
// that day, which is worth suggesting but not strong enough to fill in.
export type PostMatch = { post: InstagramPost; by: "title" | "date" }

const WINDOW_DAYS = 7
const TITLE_SHARE = 0.75
const FILLER = new Set(
  "a an and are at by for from in into is it of on or our the this to we with you your ig instagram ipn".split(" ")
)

function words(value: string) {
  return new Set(
    value
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word && !FILLER.has(word))
  )
}
const day = (value: string) => Date.parse(`${value}T12:00:00Z`) / 86_400_000

// Instagram reports UTC; IPN records posting dates in Eastern time.
export function instagramPosts(
  rows: { date: string | null; caption: string; permalink: string }[]
): InstagramPost[] {
  return rows.flatMap((row) => {
    const at = Date.parse(row.date ?? "")
    return Number.isFinite(at) && row.permalink.startsWith("https://")
      ? [
          {
            url: row.permalink,
            date: new Date(at).toLocaleDateString("en-CA", {
              timeZone: "America/New_York"
            }),
            caption: row.caption
          }
        ]
      : []
  })
}

export function matchInstagramPost(
  request: Pick<WorkflowRequest, "id" | "title" | "media">,
  posts: InstagramPost[],
  requests: Pick<WorkflowRequest, "id" | "media">[] = []
): PostMatch | null {
  const media = request.media
  if (
    !media ||
    media.assetOnly ||
    !media.platforms.some((p) => p === "Instagram" || p === "Media to advise")
  )
    return null
  const saved = media.deliverables[0]
  const target = saved?.postedDate || saved?.scheduledDate || media.postedBy
  if (!target) return null
  // A post already recorded on another request is not this one.
  const taken = new Set(
    requests
      .filter((r) => r.id !== request.id)
      .flatMap((r) => r.media?.deliverables.map((d) => d.publishedUrl) ?? [])
  )
  const title = words(request.title)
  const nearby = posts
    .filter((post) => !taken.has(post.url))
    .map((post) => {
      const caption = words(post.caption)
      const shared = [...title].filter((word) => caption.has(word)).length
      return {
        post,
        gap: Math.abs(day(post.date) - day(target)),
        shared,
        share: title.size ? shared / title.size : 0
      }
    })
    .filter((item) => item.gap <= WINDOW_DAYS)
  const [best] = nearby
    .filter((item) => item.shared >= 2 && item.share >= TITLE_SHARE)
    .sort((a, b) => b.share - a.share || a.gap - b.gap)
  if (best) return { post: best.post, by: "title" }
  // A request's deadline is not a posting day, so only use a set date here.
  const sameDay = nearby.filter((item) => item.gap === 0)
  return sameDay.length === 1 && (saved?.postedDate || saved?.scheduledDate)
    ? { post: sameDay[0].post, by: "date" }
    : null
}
