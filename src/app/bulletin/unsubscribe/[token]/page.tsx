import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { isBulletinUnsubscribeLink, unsubscribeFromBulletin } from "@/lib/bulletin/unsubscribe"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Bulletin emails | IPN", robots: { index: false, follow: false }, referrer: "no-referrer" }

export default async function UnsubscribePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }> }) {
  const [{ token }, { done }] = await Promise.all([params, searchParams])
  if (!(await isBulletinUnsubscribeLink(token))) notFound()

  async function stop() {
    "use server"
    if (!(await unsubscribeFromBulletin(token))) notFound()
    redirect(`/bulletin/unsubscribe/${token}?done=1`)
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-zinc-950">{done ? "You’re unsubscribed" : "Stop bulletin emails?"}</h1>
        <p className="mt-2 text-base leading-7 text-zinc-600">
          {done ? "We won’t email you new bulletin posts. You can turn them back on from Email settings on the bulletin." : "You’ll still get emails about your events and connections."}
        </p>
        {done ? <Link href="/dashboard/bulletin" className="btn btn-secondary btn-lg btn-block mt-6">Go to the bulletin</Link>
          : <form action={stop} className="mt-6"><button type="submit" className="btn btn-primary btn-lg btn-block">Unsubscribe</button></form>}
      </div>
    </main>
  )
}
