"use client"

import { useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AcademicCapIcon, BriefcaseIcon, DocumentTextIcon, EnvelopeIcon, MegaphoneIcon } from "@heroicons/react/24/outline"
import { submitBulletinPost } from "@/lib/bulletin/actions"
import {
  BODY_MAX, broadcastTitle, BULLETIN_KINDS, KIND_COPY, TITLE_MAX, validateBulletinInput,
  type BulletinAuthor, type BulletinErrors, type BulletinInput, type BulletinKind,
} from "@/lib/bulletin/posts"
import { Byline, KindTag } from "./PostCard"
import PostContent from "./PostContent"

export const KIND_ICONS = { study: AcademicCapIcon, research: DocumentTextIcon, opportunity: BriefcaseIcon, community: MegaphoneIcon }

const INPUT = "mt-1.5 w-full rounded-xl border bg-white px-3.5 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-ipn focus:outline-none focus:ring-2 focus:ring-ipn/25 sm:text-[15px]"

function Field({ id, label, optional, error, help, children }: { id: string; label: string; optional?: boolean; error?: string; help?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-[15px] font-semibold text-zinc-900">
        {label}{optional && <span className="font-normal text-zinc-500"> (optional)</span>}
      </label>
      {children}
      {error ? <p id={`${id}-note`} className="mt-1.5 text-sm font-medium text-red-700">{error}</p>
        : help ? <p id={`${id}-note`} className="mt-1.5 text-sm text-zinc-500">{help}</p> : null}
    </div>
  )
}

export default function PostForm({ initial, author, postId, wasPublished = false, alreadyEmailed = false, emailsMembers }: {
  initial: BulletinInput
  author: BulletinAuthor
  postId?: string
  wasPublished?: boolean
  alreadyEmailed?: boolean
  emailsMembers: boolean
}) {
  const router = useRouter()
  const [input, setInput] = useState(initial)
  const [errors, setErrors] = useState<BulletinErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [pending, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const copy = KIND_COPY[input.kind]
  const willEmail = emailsMembers && !alreadyEmailed

  const set = (name: keyof BulletinInput, value: string) => {
    setInput((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  function showErrors(next: BulletinErrors) {
    setErrors(next)
    setPreviewing(false)
    const first = ["title", "body", ...copy.fields.map((field) => field.name)].find((name) => next[name as keyof BulletinInput])
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`#bulletin-${first}`)?.focus())
  }

  function goToPreview(event: React.FormEvent) {
    event.preventDefault()
    const { errors: found, row } = validateBulletinInput(input)
    if (!row) return showErrors(found)
    setErrors({})
    setFormError(null)
    setPreviewing(true)
    requestAnimationFrame(() => {
      headingRef.current?.focus()
      headingRef.current?.scrollIntoView({ block: "center" })
    })
  }

  function send() {
    setFormError(null)
    startTransition(async () => {
      try {
        const result = await submitBulletinPost(input, postId)
        if ("id" in result) router.push(`/dashboard/bulletin/${result.id}?sent=1`)
        else if (result.fields) showErrors(result.fields)
        else setFormError(result.error ?? "That didn't save. Please try again.")
      } catch {
        setFormError("That didn't save. Check your connection and try again. Your post is still here.")
      }
    })
  }

  const described = (name: keyof BulletinInput, hasHelp = false) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] || hasHelp ? `bulletin-${name}-note` : undefined,
    className: `${INPUT} ${errors[name] ? "border-red-400" : "border-zinc-300"}`,
  })

  if (previewing) {
    const { row } = validateBulletinInput(input)
    return (
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold text-zinc-950 outline-none">Check your post</h2>
        {willEmail && (
          <section className="mt-5" aria-labelledby="preview-email">
            <h3 id="preview-email" className="text-[15px] font-semibold text-zinc-900">In members’ inboxes</h3>
            <div className="mt-2 flex items-center gap-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-ipn-light text-ipn"><EnvelopeIcon className="h-5 w-5" aria-hidden="true" /></span>
              <p className="min-w-0 text-[15px] leading-6 text-zinc-700">
                <span className="block break-words font-semibold text-zinc-900">{broadcastTitle(input.kind, author.name)}</span>
                <span className="block break-words">{input.title}</span>
              </p>
            </div>
          </section>
        )}
        <section className="mt-5" aria-labelledby="preview-post">
          <h3 id="preview-post" className="text-[15px] font-semibold text-zinc-900">On the bulletin</h3>
          <div className="mt-2 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3"><Byline author={author} /><KindTag kind={input.kind} /></div>
            <p className="mb-2 mt-4 break-words font-display text-xl font-semibold leading-snug text-zinc-950">{input.title}</p>
            {row && <PostContent post={row} />}
          </div>
        </section>
        <p className="mt-5 text-[15px] leading-6 text-zinc-600">
          IPN leadership reads every post first. {willEmail ? "Once it’s approved, it goes on the bulletin and is emailed to members." : "Once it’s approved, it goes on the bulletin."}
          {wasPublished && " Your post comes off the bulletin until the new version is approved."}
        </p>
        {formError && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{formError}</p>}
        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setPreviewing(false)} disabled={pending} className="btn btn-secondary btn-lg">Keep editing</button>
          <button type="button" onClick={send} disabled={pending} className="btn btn-primary btn-lg">{pending ? "Sending…" : "Send for review"}</button>
        </div>
      </div>
    )
  }

  return (
    <form ref={formRef} onSubmit={goToPreview} noValidate className="flex flex-col gap-6">
      <fieldset>
        <legend className="text-[15px] font-semibold text-zinc-900">What are you sharing?</legend>
        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
          {BULLETIN_KINDS.map((kind: BulletinKind) => {
            const Icon = KIND_ICONS[kind]
            return (
              <label key={kind} className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 transition hover:border-ipn/40 has-[:checked]:border-ipn has-[:checked]:bg-ipn-light has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ipn/40">
                <input type="radio" name="kind" value={kind} checked={input.kind === kind} onChange={() => { setInput((current) => ({ ...current, kind })); setErrors({}) }} className="sr-only" />
                <Icon className="h-6 w-6 flex-none text-ipn" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-5 text-zinc-900">{KIND_COPY[kind].prompt}</span>
                  <span className="mt-0.5 block text-sm leading-5 text-zinc-600">{KIND_COPY[kind].hint}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <Field id="bulletin-title" label={copy.titleLabel} error={errors.title}>
        <input id="bulletin-title" value={input.title} maxLength={TITLE_MAX} onChange={(event) => set("title", event.target.value)} autoComplete="off" {...described("title")} className={`${described("title").className} h-12`} />
      </Field>
      <Field id="bulletin-body" label="Tell members about it" error={errors.body}>
        <textarea id="bulletin-body" value={input.body} maxLength={BODY_MAX} rows={7} onChange={(event) => set("body", event.target.value)} {...described("body")} className={`${described("body").className} py-3 leading-6`} />
      </Field>
      {copy.fields.map((field) => {
        const help = field.name === "closesOn" ? "The post leaves the bulletin after this day." : undefined
        return (
          <Field key={field.name} id={`bulletin-${field.name}`} label={field.label} optional={!field.required} error={errors[field.name]} help={help}>
            <input
              id={`bulletin-${field.name}`}
              type={field.type === "date" ? "date" : "text"}
              inputMode={field.type === "url" ? "url" : undefined}
              autoComplete="off"
              maxLength={field.type === "url" ? 500 : 200}
              placeholder={field.placeholder}
              required={field.required}
              value={input[field.name]}
              onChange={(event) => set(field.name, event.target.value)}
              {...described(field.name, Boolean(help))}
              className={`${described(field.name).className} h-12`}
            />
          </Field>
        )
      })}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href={postId ? `/dashboard/bulletin/${postId}` : "/dashboard/bulletin"} className="btn btn-secondary btn-lg">Cancel</Link>
        <button type="submit" className="btn btn-primary btn-lg">Preview</button>
      </div>
    </form>
  )
}
