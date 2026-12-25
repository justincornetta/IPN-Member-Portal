import { redirect } from "next/navigation"
import PostForm from "@/components/bulletin/PostForm"
import { bulletinBroadcastEnabled } from "@/lib/bulletin/config"
import { bulletinAuthors } from "@/lib/bulletin/load"
import { EMPTY_INPUT } from "@/lib/bulletin/posts"
import { getDashboardViewer } from "@/lib/supabase/dashboard-viewer"

export const metadata = { title: "New post | IPN Member Portal" }

export default async function NewBulletinPost() {
  const { user } = await getDashboardViewer()
  if (!user) redirect("/login")
  const author = (await bulletinAuthors([user.id])).get(user.id)
  if (!author) redirect("/dashboard/profile")
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="mb-6 text-3xl font-bold text-zinc-900">New post</h1>
      <PostForm initial={EMPTY_INPUT} author={author} emailsMembers={bulletinBroadcastEnabled()} />
    </div>
  )
}
