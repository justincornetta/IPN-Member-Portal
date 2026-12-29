import Link from "next/link"
import { redirect } from "next/navigation"
import { PlusIcon } from "@heroicons/react/24/outline"
import EmailSettings from "@/components/bulletin/EmailSettings"
import PostCard from "@/components/bulletin/PostCard"
import ReviewQueue from "@/components/bulletin/ReviewQueue"
import StatusTag from "@/components/bulletin/StatusTag"
import { isPortalAdminRole } from "@/lib/admin/leadership"
import { bulletinBroadcastEnabled } from "@/lib/bulletin/config"
import { loadEmailKinds, loadOwnPosts, loadPublishedPosts, loadReviewQueue } from "@/lib/bulletin/load"
import { BULLETIN_KINDS, isBulletinKind, KIND_COPY } from "@/lib/bulletin/posts"
import { getDashboardProfile, getDashboardViewer } from "@/lib/supabase/dashboard-viewer"

export const metadata = { title: "Community bulletin | IPN Member Portal" }

type View = "all" | "mine" | "review"

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-5 py-12 text-center">
      <h2 className="text-lg font-semibold text-zinc-950">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-[15px] leading-6 text-zinc-600">{children}</p>
      <Link href="/dashboard/bulletin/new" className="btn btn-secondary mt-5">Write a post</Link>
    </div>
  )
}

export default async function BulletinPage({ searchParams }: { searchParams: Promise<{ view?: string; kind?: string }> }) {
  const { supabase, user } = await getDashboardViewer()
  if (!user) redirect("/login")
  const [params, profile] = await Promise.all([searchParams, getDashboardProfile(user.id)])
  const isAdmin = isPortalAdminRole(profile.data?.role)
  const view: View = params.view === "mine" ? "mine" : params.view === "review" && isAdmin ? "review" : "all"
  const kind = isBulletinKind(params.kind) ? params.kind : null
  const emailsMembers = bulletinBroadcastEnabled()

  const data = await Promise.all([
    view === "all" ? loadPublishedPosts(supabase, { kind }) : view === "mine" ? loadOwnPosts(supabase, user.id) : [],
    isAdmin ? loadReviewQueue() : null,
    emailsMembers ? loadEmailKinds(supabase, user.id) : null,
  ]).catch((error: unknown) => {
    console.error("[bulletin] page failed:", error instanceof Error ? error.message : error)
    return null
  })

  const reviewCount = data?.[1] ? data[1].pending.length + data[1].reported.length : 0
  const tabs: { view: View; label: string; href: string }[] = [
    { view: "all", label: "All posts", href: "/dashboard/bulletin" },
    { view: "mine", label: "Your posts", href: "/dashboard/bulletin?view=mine" },
    ...(isAdmin ? [{ view: "review" as const, label: "Review", href: "/dashboard/bulletin?view=review" }] : []),
  ]

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 sm:text-4xl">Community bulletin</h1>
          <p className="mt-2 text-base leading-7 text-zinc-600">Studies, research and opportunities from IPN members.</p>
        </div>
        <div className="flex flex-none gap-2.5">
          {data?.[2] && <EmailSettings initial={data[2]} />}
          <Link href="/dashboard/bulletin/new" data-analytics-event="curated_click" data-analytics-id="bulletin-new-post" data-analytics-label="Post" className="btn btn-primary">
            <PlusIcon strokeWidth={2.2} aria-hidden="true" />Post
          </Link>
        </div>
      </header>

      <nav aria-label="Bulletin views" className="mt-5 flex gap-6 border-b border-zinc-200">
        {tabs.map((tab) => (
          <Link
            key={tab.view}
            href={tab.href}
            aria-current={view === tab.view ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 text-[15px] font-semibold transition ${view === tab.view ? "border-ipn text-ipn" : "border-transparent text-zinc-600 hover:text-zinc-900"}`}
          >
            {tab.label}
            {tab.view === "review" && reviewCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ipn px-1.5 text-xs font-semibold text-white">{reviewCount}</span>}
          </Link>
        ))}
      </nav>

      {view === "all" && (
        <nav aria-label="Filter posts" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {[null, ...BULLETIN_KINDS].map((value) => (
            <Link
              key={value ?? "all"}
              href={value ? `/dashboard/bulletin?kind=${value}` : "/dashboard/bulletin"}
              aria-current={kind === value ? "true" : undefined}
              className={`inline-flex min-h-11 flex-none items-center rounded-full border px-4 text-sm font-semibold transition ${kind === value ? "border-ipn bg-ipn text-white" : "border-zinc-200 bg-white text-zinc-700 hover:border-ipn/40"}`}
            >
              {value ? KIND_COPY[value].plural : "All"}
            </Link>
          ))}
        </nav>
      )}

      <div className="mt-4 flex flex-col gap-3 pb-4">
        {!data ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
            <h2 className="text-base font-semibold text-red-900">The bulletin couldn’t load</h2>
            <p className="mt-1 text-sm leading-6 text-red-800">Refresh the page to try again. If it keeps happening, send us a note from Feedback in the menu.</p>
          </div>
        ) : view === "review" && data[1] ? (
          <ReviewQueue pending={data[1].pending} reported={data[1].reported} emailsMembers={emailsMembers} />
        ) : data[0].length ? (
          data[0].map((post) => <PostCard key={post.id} post={post} status={view === "mine" ? <StatusTag post={post} /> : undefined} />)
        ) : view === "mine" ? (
          <Empty title="You haven’t posted yet">Recruiting for a study, sharing a paper or hiring? Tell other members.</Empty>
        ) : (
          <Empty title={kind ? `No ${KIND_COPY[kind].plural.toLowerCase()}${kind === "community" ? " posts" : ""} right now` : "Nothing posted yet"}>Have something to share? Your post reaches members across IPN.</Empty>
        )}
      </div>
    </div>
  )
}
