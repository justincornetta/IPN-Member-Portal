import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeftIcon, UserCircleIcon } from "@heroicons/react/24/outline"
import { BulletinAvatar, Byline, KindTag } from "@/components/bulletin/PostCard"
import { InterestButton, OwnPostActions, ReportPost, ShareOnWhatsApp } from "@/components/bulletin/PostActions"
import PostContent from "@/components/bulletin/PostContent"
import StatusTag from "@/components/bulletin/StatusTag"
import { isPortalAdminRole } from "@/lib/admin/leadership"
import { bulletinBroadcastEnabled } from "@/lib/bulletin/config"
import { loadInterestedMembers, loadPost } from "@/lib/bulletin/load"
import { isClosed, postedLabel } from "@/lib/bulletin/posts"
import { getDashboardProfile, getDashboardViewer } from "@/lib/supabase/dashboard-viewer"

export const metadata = { title: "Bulletin post | IPN Member Portal" }

export default async function BulletinPostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> }) {
  const { supabase, user } = await getDashboardViewer()
  if (!user) redirect("/login")
  const [{ id }, { sent }, profile] = await Promise.all([params, searchParams, getDashboardProfile(user.id)])
  const isAdmin = isPortalAdminRole(profile.data?.role)
  const post = await loadPost(supabase, id, isAdmin)
  if (!post) notFound()

  const mine = post.author_id === user.id
  const published = post.status === "published"
  const closed = isClosed(post)
  const [interest, interested] = await Promise.all([
    !mine && post.kind === "study" && published
      ? supabase.from("bulletin_interests").select("post_id").eq("post_id", id).eq("user_id", user.id).maybeSingle()
      : null,
    mine && post.kind === "study" ? loadInterestedMembers(supabase, id) : null,
  ])
  const url = `${(process.env.NEXT_PUBLIC_SITE_URL ?? "https://members.intercollegiatepsychedelics.net").replace(/\/$/, "")}/dashboard/bulletin/${post.id}`

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-3 sm:px-6 sm:py-6">
      <Link href={mine ? "/dashboard/bulletin?view=mine" : "/dashboard/bulletin"} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ipn hover:underline">
        <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />{mine ? "Your posts" : "Community bulletin"}
      </Link>

      {mine && sent === "1" && post.status === "pending" && (
        <div role="status" className="mt-2 rounded-xl border border-[#b7e2c7] bg-[#effaf3] px-4 py-3 text-[15px] leading-6 text-[#17633a]">
          <p className="font-semibold">Sent for review</p>
          <p>We’ll email you when IPN leadership has read it. {bulletinBroadcastEnabled() && !post.broadcast_at ? "Once approved, it goes on the bulletin and out to members by email." : "Once approved, it goes on the bulletin."}</p>
        </div>
      )}

      <article className="mt-2 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <Byline author={post.author} detail={postedLabel(post.published_at ?? post.created_at)} />
          <KindTag kind={post.kind} />
        </div>
        {mine && <div className="mt-4"><StatusTag post={post} /></div>}
        <h1 className="mb-3 mt-4 break-words text-2xl font-bold leading-tight text-zinc-950 [text-wrap:balance] sm:text-[1.75rem]">{post.title}</h1>
        {mine && post.review_note && (post.status === "declined" || post.status === "removed") && (
          <div className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-[15px] leading-6 text-red-900">
            <h2 className="text-sm font-semibold">Note from IPN leadership</h2>
            <p className="mt-1 whitespace-pre-line break-words">{post.review_note}</p>
          </div>
        )}
        <PostContent post={post} />

        {!mine && published && (
          <div className="mt-6 flex flex-col gap-3">
            {post.kind === "study" && (closed
              ? <p className="rounded-xl bg-zinc-100 px-4 py-3 text-[15px] text-zinc-700">This study is no longer taking participants.</p>
              : <InterestButton postId={post.id} authorFirstName={post.author.firstName} initial={Boolean(interest?.data)} />)}
            {post.author.isDiscoverable && (
              <Link href={`/dashboard/directory?q=${encodeURIComponent(post.author.name)}`} className="btn btn-quiet btn-block"><UserCircleIcon aria-hidden="true" />Find {post.author.firstName} in the directory</Link>
            )}
          </div>
        )}
      </article>

      {interested && (published || interested.length > 0) && (
        <section aria-labelledby="interested-members" className="mt-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-7">
          <h2 id="interested-members" className="text-lg font-semibold text-zinc-950">Interested members{interested.length > 0 && ` (${interested.length})`}</h2>
          {interested.length ? (
            <ul className="mt-2 divide-y divide-zinc-100">
              {interested.map((member) => (
                <li key={member.id} className="flex items-center gap-3 py-3">
                  <BulletinAvatar author={member} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-zinc-900">{member.name}</p>
                    {member.context && <p className="truncate text-sm text-zinc-500">{member.context}</p>}
                  </div>
                  {member.email && <a href={`mailto:${member.email}`} aria-label={`Email ${member.name}`} className="btn btn-secondary btn-sm min-h-11">Email</a>}
                </li>
              ))}
            </ul>
          ) : <p className="mt-1 text-[15px] leading-6 text-zinc-600">When someone taps “I’m interested”, you’ll see them here and get an email.</p>}
        </section>
      )}

      <div className="mt-5 grid gap-5 pb-4 sm:grid-cols-2">
        {published && !closed && <ShareOnWhatsApp post={post} authorName={post.author.name} url={url} />}
        {mine ? <OwnPostActions postId={post.id} canEdit={post.status !== "removed"} isPublished={published} />
          : published && <div className="flex justify-center sm:justify-end"><ReportPost postId={post.id} /></div>}
      </div>
    </div>
  )
}
