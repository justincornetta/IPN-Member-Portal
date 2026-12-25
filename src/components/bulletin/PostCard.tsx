import Link from "next/link"
import { CalendarDaysIcon } from "@heroicons/react/24/outline"
import { formatDay, KIND_COPY, postedLabel, type BulletinAuthor, type BulletinKind, type BulletinPost } from "@/lib/bulletin/posts"

export function BulletinAvatar({ author, className = "h-10 w-10 text-sm" }: { author: Pick<BulletinAuthor, "name" | "avatarUrl">; className?: string }) {
  const parts = author.name.split(/\s+/)
  const initials = `${parts[0]?.[0] ?? ""}${parts.length > 1 ? parts.at(-1)![0] : ""}`.toUpperCase()
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center overflow-hidden rounded-full bg-ipn font-semibold text-white ${className}`}>
      {author.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={author.avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : initials}
    </span>
  )
}

export function KindTag({ kind }: { kind: BulletinKind }) {
  return <span className="flex-none rounded-md bg-ipn-light px-2 py-1 text-xs font-semibold text-ipn">{KIND_COPY[kind].label}</span>
}

export function Byline({ author, detail }: { author: Pick<BulletinAuthor, "name" | "avatarUrl" | "context">; detail?: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <BulletinAvatar author={author} />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold leading-5 text-zinc-900">{author.name}</p>
        <p className="flex text-sm leading-5 text-zinc-500">
          {author.context && <span className="truncate">{author.context}</span>}
          {detail && <span className="flex-none whitespace-pre">{author.context && " · "}{detail}</span>}
        </p>
      </div>
    </div>
  )
}

export const closingLabel = (post: Pick<BulletinPost, "kind" | "closes_on">) =>
  post.closes_on ? `${post.kind === "opportunity" ? "Deadline" : "Open until"} ${formatDay(post.closes_on)}` : null

/** One post in a list. The title link covers the card, so the whole card is one target. */
export default function PostCard({ post, status }: {
  post: Pick<BulletinPost, "id" | "kind" | "title" | "body" | "closes_on" | "published_at" | "created_at"> & { author: BulletinAuthor }
  status?: React.ReactNode
}) {
  const closing = closingLabel(post)
  return (
    <article className="relative rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-ipn/30 hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <Byline author={post.author} detail={postedLabel(post.published_at ?? post.created_at)} />
        <KindTag kind={post.kind} />
      </div>
      <h2 className="mt-3.5 text-lg font-semibold leading-snug text-zinc-950 [text-wrap:balance]">
        <Link
          href={`/dashboard/bulletin/${post.id}`}
          data-analytics-event="curated_click"
          data-analytics-id="bulletin-post-card"
          data-analytics-label={KIND_COPY[post.kind].label}
          className="break-words after:absolute after:inset-0 after:rounded-2xl"
        >
          {post.title}
        </Link>
      </h2>
      <p className="mt-1.5 line-clamp-3 whitespace-pre-line break-words text-[15px] leading-6 text-zinc-600">{post.body}</p>
      {(closing || status) && (
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-500">
          {status}
          {closing && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
              {closing}
            </span>
          )}
        </div>
      )}
    </article>
  )
}
