import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline"
import { formatDay, KIND_COPY, type BulletinPost } from "@/lib/bulletin/posts"

/** The post itself: story, facts and link. Shared by the post page and the review queue. */
export default function PostContent({ post }: {
  post: Pick<BulletinPost, "kind" | "body" | "link_url" | "who_can_join" | "time_needed" | "ethics_approval" | "closes_on">
}) {
  const facts = [
    ["Who can join", post.who_can_join],
    ["Time needed", post.time_needed],
    ["Ethics approval", post.ethics_approval],
    [post.kind === "opportunity" ? "Deadline" : "Open until", post.closes_on ? formatDay(post.closes_on) : null],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]))

  return (
    <>
      <p className="whitespace-pre-line break-words text-base leading-7 text-zinc-700">{post.body}</p>
      {facts.length > 0 && (
        <dl className="mt-5 divide-y divide-zinc-100 rounded-xl border border-zinc-200 px-4">
          {facts.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:gap-4">
              <dt className="text-sm leading-6 text-zinc-500 sm:w-36 sm:flex-none">{label}</dt>
              <dd className="min-w-0 break-words text-[15px] font-medium leading-6 text-zinc-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {post.link_url && (
        <a
          href={post.link_url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          data-analytics-event="curated_click"
          data-analytics-id="bulletin-post-link"
          data-analytics-label={KIND_COPY[post.kind].label}
          className="mt-5 flex min-h-14 items-center justify-between gap-3 rounded-xl border border-zinc-200 px-4 py-2.5 transition hover:border-ipn/40 hover:bg-ipn-light/40"
        >
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ipn">{KIND_COPY[post.kind].linkAction}</span>
            <span className="block truncate text-sm text-zinc-500">{post.link_url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
          </span>
          <ArrowTopRightOnSquareIcon className="h-5 w-5 flex-none text-ipn" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </>
  )
}
