import Link from "next/link"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { BulletinAvatar } from "@/components/bulletin/PostCard"
import { KIND_COPY, postedLabel, type BulletinPostWithAuthor } from "@/lib/bulletin/posts"

/** The newest posts on Home. Hidden until there is something to show. */
export default function BulletinPreview({ posts }: { posts: BulletinPostWithAuthor[] }) {
  if (!posts.length) return null
  return (
    <section aria-labelledby="from-the-bulletin" className="border-b border-zinc-200 pb-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id="from-the-bulletin" className="text-xl font-semibold text-zinc-900">From the bulletin</h2>
        <Link href="/dashboard/bulletin" className="inline-flex min-h-11 items-center text-sm font-semibold text-ipn hover:underline">
          View all<span className="sr-only"> bulletin posts</span><ArrowRightIcon className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-1 divide-y divide-zinc-100 md:grid md:grid-cols-3 md:gap-6 md:divide-y-0">
        {posts.map((post) => (
          <li key={post.id} className="min-w-0">
            <Link href={`/dashboard/bulletin/${post.id}`} data-analytics-event="curated_click" data-analytics-id="home-bulletin-post" data-analytics-label={KIND_COPY[post.kind].label} className="group flex min-h-16 items-start gap-3 py-3">
              <BulletinAvatar author={post.author} />
              <span className="min-w-0">
                <span className="line-clamp-2 break-words text-[15px] font-semibold leading-5 text-zinc-900 group-hover:text-ipn">{post.title}</span>
                <span className="mt-1 block truncate text-sm text-zinc-500">{post.author.name} · {KIND_COPY[post.kind].label} · {postedLabel(post.published_at!)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
