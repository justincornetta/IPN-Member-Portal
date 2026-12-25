import { notFound, redirect } from "next/navigation"
import PostForm from "@/components/bulletin/PostForm"
import { bulletinBroadcastEnabled } from "@/lib/bulletin/config"
import { loadPost } from "@/lib/bulletin/load"
import { inputFromPost } from "@/lib/bulletin/posts"
import { getDashboardViewer } from "@/lib/supabase/dashboard-viewer"

export const metadata = { title: "Edit post | IPN Member Portal" }

export default async function EditBulletinPost({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, user } = await getDashboardViewer()
  if (!user) redirect("/login")
  const { id } = await params
  const post = await loadPost(supabase, id, false)
  if (!post || post.author_id !== user.id || post.status === "removed") notFound()
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="text-3xl font-bold text-zinc-900">Edit post</h1>
      {post.status === "declined" && post.review_note && (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-900">Note from IPN leadership</h2>
          <p className="mt-1 whitespace-pre-line break-words text-[15px] leading-6 text-zinc-700">{post.review_note}</p>
        </div>
      )}
      <div className="mt-6">
        <PostForm initial={inputFromPost(post)} author={post.author} postId={post.id} wasPublished={post.status === "published"} alreadyEmailed={Boolean(post.broadcast_at)} emailsMembers={bulletinBroadcastEnabled()} />
      </div>
    </div>
  )
}
