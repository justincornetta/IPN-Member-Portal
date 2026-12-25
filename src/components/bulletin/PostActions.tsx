"use client"

import { useId, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckIcon, FlagIcon, PencilSquareIcon, TrashIcon } from "@heroicons/react/24/outline"
import { WhatsAppIcon } from "@/components/community/WhatsAppCommunityCard"
import Dialog from "@/components/ui/Dialog"
import { deleteBulletinPost, reportBulletinPost, setBulletinInterest } from "@/lib/bulletin/actions"
import { REPORT_REASONS, whatsappText, type ReportReason } from "@/lib/bulletin/posts"

const FAILED = "Something went wrong. Check your connection and try again."

export function InterestButton({ postId, authorFirstName, initial }: { postId: string; authorFirstName: string; initial: boolean }) {
  const [interested, setInterested] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function change(next: boolean) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await setBulletinInterest(postId, next)
        if (result.error) setError(result.error)
        else setInterested(next)
      } catch { setError(FAILED) }
    })
  }

  return (
    <div>
      {interested ? (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-[#b7e2c7] bg-[#effaf3] px-4 py-3">
          <CheckIcon className="h-5 w-5 flex-none text-[#17633a]" strokeWidth={2.4} aria-hidden="true" />
          <p className="min-w-0 flex-1 text-[15px] font-medium leading-5 text-[#17633a]">{authorFirstName} has your name and email</p>
          <button type="button" disabled={pending} onClick={() => change(false)} className="min-h-11 flex-none px-1 text-sm font-semibold text-[#17633a] underline underline-offset-2">Withdraw</button>
        </div>
      ) : (
        <>
          <button type="button" disabled={pending} onClick={() => change(true)} data-analytics-event="curated_click" data-analytics-id="bulletin-interest" data-analytics-label="I'm interested" className="btn btn-primary btn-lg btn-block">
            {pending ? "Sending…" : "I’m interested"}
          </button>
          <p className="mt-2 text-center text-sm leading-5 text-zinc-500">{authorFirstName} will get your name and email.</p>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  )
}

export function ShareOnWhatsApp({ post, authorName, url }: { post: { title: string }; authorName: string; url: string }) {
  const [copied, setCopied] = useState(false)
  const message = whatsappText(post, authorName, url)
  return (
    <div className="flex flex-col gap-2.5">
      <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" data-analytics-event="curated_click" data-analytics-id="bulletin-share-whatsapp" data-analytics-label="Share on WhatsApp" className="btn btn-secondary btn-block">
        <WhatsAppIcon className="text-[#1d9a4f]" />Share on WhatsApp
      </a>
      <button
        type="button"
        className="btn btn-quiet btn-block"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(message)
            setCopied(true)
            setTimeout(() => setCopied(false), 2500)
          } catch { window.location.assign(`https://wa.me/?text=${encodeURIComponent(message)}`) }
        }}
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy message"}</span>
      </button>
    </div>
  )
}

export function ReportPost({ postId }: { postId: string }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const titleId = useId()

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-zinc-600 hover:text-zinc-900">
        <FlagIcon className="h-4 w-4" aria-hidden="true" />Report this post
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <div className="p-6">
          <h2 id={titleId} className="pr-10 text-xl font-semibold text-zinc-950">{done ? "Thanks for telling us" : "What is wrong with this post?"}</h2>
          <p role={done ? "status" : undefined} className="mt-1.5 text-[15px] leading-6 text-zinc-600">{done ? "IPN leadership will look at it. The author won’t know who reported it." : "IPN leadership reviews every report. The author won’t see your name."}</p>
          {done ? (
            <button type="button" onClick={() => setOpen(false)} className="btn btn-primary btn-lg btn-block mt-5">Done</button>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!reason) return setError("Choose a reason.")
                setError(null)
                startTransition(async () => {
                  try {
                    const result = await reportBulletinPost(postId, reason)
                    if (result.error) setError(result.error)
                    else setDone(true)
                  } catch { setError(FAILED) }
                })
              }}
            >
              <fieldset className="mt-3">
                <legend className="sr-only">Reason</legend>
                {REPORT_REASONS.map(([value, label]) => (
                  <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-zinc-100 text-[15px] text-zinc-800 last:border-b-0">
                    <input type="radio" name="reason" checked={reason === value} onChange={() => { setReason(value); setError(null) }} className="h-5 w-5 accent-ipn" />{label}
                  </label>
                ))}
              </fieldset>
              {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
              <button type="submit" disabled={pending} className="btn btn-primary btn-lg btn-block mt-4">{pending ? "Sending…" : "Send report"}</button>
            </form>
          )}
        </div>
      </Dialog>
    </>
  )
}

export function OwnPostActions({ postId, canEdit, isPublished }: { postId: string; canEdit: boolean; isPublished: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const titleId = useId()

  return (
    <div className="flex flex-col gap-2.5">
      {canEdit && <Link href={`/dashboard/bulletin/${postId}/edit`} className="btn btn-secondary btn-block"><PencilSquareIcon aria-hidden="true" />Edit post</Link>}
      <button type="button" onClick={() => setOpen(true)} className="btn btn-quiet btn-block text-red-700 hover:bg-red-50"><TrashIcon aria-hidden="true" />Delete post</button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId} hideClose>
        <div className="p-6">
          <h2 id={titleId} className="text-xl font-semibold text-zinc-950">Delete this post?</h2>
          <p className="mt-1.5 text-[15px] leading-6 text-zinc-600">{isPublished ? "It comes off the bulletin for everyone, along with the list of interested members. You can’t undo this." : "You can’t undo this."}</p>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
          <div className="mt-5 flex gap-3">
            <button type="button" data-autofocus onClick={() => setOpen(false)} className="btn btn-secondary flex-1">Keep it</button>
            <button
              type="button"
              disabled={pending}
              onClick={() => startTransition(async () => {
                try {
                  const result = await deleteBulletinPost(postId)
                  if (result.error) setError(result.error)
                  else router.push("/dashboard/bulletin?view=mine")
                } catch { setError(FAILED) }
              })}
              className="btn flex-1 bg-red-700 text-white hover:bg-red-800"
            >
              {pending ? "Deleting…" : "Delete"}
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
