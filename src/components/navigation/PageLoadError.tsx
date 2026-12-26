"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"

export default function PageLoadError({ title, reset }: { title: string; reset?: () => void }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const retry = () => startTransition(() => {
    if (reset) reset()
    else router.refresh()
  })
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">{title}</h1>
      <div role="alert" className="mt-4">
        <p className="text-base text-zinc-700">We couldn’t load this page.</p>
        <button type="button" onClick={retry} disabled={pending} className="btn btn-primary mt-4">{pending ? "Trying again…" : "Try again"}</button>
      </div>
    </section>
  )
}
