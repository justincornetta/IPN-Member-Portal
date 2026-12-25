import { isClosed, type BulletinPost } from "@/lib/bulletin/posts"

/** Where an author's own post stands, in words. */
export default function StatusTag({ post }: { post: Pick<BulletinPost, "status" | "closes_on"> }) {
  const [label, tone] = post.status === "pending" ? ["Waiting for review", "bg-[#fff6d6] text-[#6b5200]"]
    : post.status === "declined" ? ["Needs a change", "bg-red-50 text-red-800"]
    : post.status === "removed" ? ["Taken down", "bg-red-50 text-red-800"]
    : isClosed(post) ? ["Closed", "bg-zinc-100 text-zinc-700"]
    : ["On the bulletin", "bg-[#effaf3] text-[#17633a]"]
  return <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tone}`}>{label}</span>
}
