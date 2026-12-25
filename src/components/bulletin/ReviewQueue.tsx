"use client"

import { useEffect, useId, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { FlagIcon } from "@heroicons/react/24/outline"
import { approveBulletinPost, keepReportedPost, rejectBulletinPost, type ReviewResult } from "@/lib/bulletin/actions"
import type { ReviewItem } from "@/lib/bulletin/load"
import { postedLabel, REPORT_REASONS } from "@/lib/bulletin/posts"
import { Byline, KindTag } from "./PostCard"
import PostContent from "./PostContent"

const REASONS = Object.fromEntries(REPORT_REASONS)

function ReviewCard({ item, emailsMembers, onDone }: { item: ReviewItem; emailsMembers: boolean; onDone: (message: string) => void }) {
  const [writing, setWriting] = useState(false)
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const noteId = useId()
  const waiting = item.status === "pending"
  const sendsEmail = waiting && emailsMembers && !item.broadcast_at

  const run = (action: () => Promise<ReviewResult>) => {
    setError(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (result.error) setError(result.error)
        else onDone(result.message ?? "Done.")
      } catch { setError("Something went wrong. Check your connection and try again.") }
    })
  }

  return (
    <article aria-label={item.title} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <Byline author={item.author} detail={postedLabel(item.updated_at)} />
        <KindTag kind={item.kind} />
      </div>
      {item.reports.length > 0 && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-medium leading-6 text-red-800">
          <FlagIcon className="mt-1 h-4 w-4 flex-none" aria-hidden="true" />
          {item.reports.map(({ reason, count }) => `${REASONS[reason]} (${count})`).join(", ")}
        </p>
      )}
      <h3 className="mb-2 mt-4 break-words text-xl font-semibold leading-snug text-zinc-950">{item.title}</h3>
      <PostContent post={item} />

      {writing ? (
        <form className="mt-5 border-t border-zinc-100 pt-5" onSubmit={(event) => { event.preventDefault(); run(() => rejectBulletinPost(item.id, note)) }}>
          <label htmlFor={noteId} className="text-[15px] font-semibold text-zinc-900">Note to {item.author.firstName}</label>
          <textarea id={noteId} autoFocus rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} aria-describedby={`${noteId}-help`} className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-base leading-6 text-zinc-900 focus:border-ipn focus:outline-none focus:ring-2 focus:ring-ipn/25 sm:text-[15px]" />
          <p id={`${noteId}-help`} className="mt-1 text-sm text-zinc-500">{waiting ? "They get this by email and can edit the post and send it again." : "They get this by email. The post can’t be sent again."}</p>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Sending…" : waiting ? "Send back" : "Take down"}</button>
            <button type="button" disabled={pending} onClick={() => { setWriting(false); setError(null) }} className="btn btn-quiet">Cancel</button>
          </div>
        </form>
      ) : (
        <div className="mt-5 border-t border-zinc-100 pt-5">
          {error && <p role="alert" className="mb-3 text-sm font-medium text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            {waiting ? (
              <>
                <button type="button" disabled={pending} onClick={() => run(() => approveBulletinPost(item.id, item.updated_at))} className="btn btn-primary">{pending ? "Publishing…" : sendsEmail ? "Approve and email members" : "Approve"}</button>
                <button type="button" disabled={pending} onClick={() => setWriting(true)} className="btn btn-secondary">Send back</button>
              </>
            ) : (
              <>
                <button type="button" disabled={pending} onClick={() => setWriting(true)} className="btn btn-primary">Take down</button>
                <button type="button" disabled={pending} onClick={() => run(() => keepReportedPost(item.id))} className="btn btn-secondary">Keep it up</button>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

export default function ReviewQueue({ pending, reported, emailsMembers }: { pending: ReviewItem[]; reported: ReviewItem[]; emailsMembers: boolean }) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const statusRef = useRef<HTMLDivElement>(null)
  const done = (text: string) => { setMessage(text); router.refresh() }
  // The handled card disappears, so bring its result to the reviewer.
  useEffect(() => { if (message) statusRef.current?.scrollIntoView({ block: "center" }) }, [message])
  return (
    <div className="flex flex-col gap-6">
      <div ref={statusRef} role="status">{message && <p className="rounded-xl border border-[#b7e2c7] bg-[#effaf3] px-4 py-3 text-[15px] font-medium leading-6 text-[#17633a]">{message}</p>}</div>
      {reported.length > 0 && (
        <section aria-labelledby="reported-posts" className="flex flex-col gap-3">
          <h2 id="reported-posts" className="text-lg font-semibold text-zinc-950">Reported by members</h2>
          {reported.map((item) => <ReviewCard key={item.id} item={item} emailsMembers={emailsMembers} onDone={done} />)}
        </section>
      )}
      <section aria-labelledby="waiting-posts" className="flex flex-col gap-3">
        <h2 id="waiting-posts" className="text-lg font-semibold text-zinc-950">Waiting for review</h2>
        {pending.length ? pending.map((item) => <ReviewCard key={`${item.id}-${item.updated_at}`} item={item} emailsMembers={emailsMembers} onDone={done} />)
          : <p className="rounded-2xl border border-dashed border-zinc-300 bg-white px-5 py-8 text-center text-[15px] text-zinc-600">Nothing is waiting. New posts appear here.</p>}
      </section>
    </div>
  )
}
