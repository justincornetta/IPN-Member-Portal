"use client"

import { useId, useState, useTransition } from "react"
import { EnvelopeIcon } from "@heroicons/react/24/outline"
import Dialog from "@/components/ui/Dialog"
import { saveBulletinEmailKinds } from "@/lib/bulletin/actions"
import { BULLETIN_KINDS, KIND_COPY, type BulletinKind } from "@/lib/bulletin/posts"

export default function EmailSettings({ initial }: { initial: BulletinKind[] }) {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(initial)
  const [kinds, setKinds] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const titleId = useId()

  return (
    <>
      <button type="button" onClick={() => { setKinds(saved); setError(null); setOpen(true) }} className="btn btn-secondary">
        <EnvelopeIcon aria-hidden="true" />Email settings
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <form
          className="p-6"
          onSubmit={(event) => {
            event.preventDefault()
            setError(null)
            startTransition(async () => {
              try {
                const result = await saveBulletinEmailKinds(kinds)
                if (result.error) return setError(result.error)
                setSaved(kinds)
                setOpen(false)
              } catch { setError("That didn't save. Check your connection and try again.") }
            })
          }}
        >
          <h2 id={titleId} className="pr-10 text-xl font-semibold text-zinc-950">Bulletin emails</h2>
          <fieldset className="mt-1.5">
            <legend className="text-[15px] leading-6 text-zinc-600">Email me when there is a new post about</legend>
            <div className="mt-2">
              {BULLETIN_KINDS.map((kind) => (
                <label key={kind} className="flex min-h-13 cursor-pointer items-center justify-between gap-3 border-b border-zinc-100 text-[15px] font-medium text-zinc-900 last:border-b-0">
                  {KIND_COPY[kind].plural}
                  <input type="checkbox" checked={kinds.includes(kind)} onChange={(event) => setKinds((current) => event.target.checked ? [...current, kind] : current.filter((value) => value !== kind))} className="h-5 w-5 accent-ipn" />
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
          <button type="submit" disabled={pending} className="btn btn-primary btn-lg btn-block mt-4">{pending ? "Saving…" : "Save"}</button>
        </form>
      </Dialog>
    </>
  )
}
