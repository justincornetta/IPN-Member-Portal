"use client"

import { useEffect, useId, useRef, useState, type ComponentProps } from "react"
import Link from "next/link"
import { BellAlertIcon, CheckIcon, UserGroupIcon, VideoCameraIcon } from "@heroicons/react/24/outline"
import { XMarkIcon } from "@heroicons/react/24/solid"
import AddToCalendarButton, { CalendarLinks } from "./AddToCalendarButton"
import EventDateTime from "./EventDateTime"
import Dialog from "@/components/ui/Dialog"
import styles from "./EventArtworkCard.module.css"
import type { PublicRsvpResult } from "@/lib/events/public-rsvp-actions"
import { trackCalendarClick, trackRsvp } from "@/lib/portal-analytics/event-rsvp-client"
import GuestRegistrationLink from "./GuestRegistrationLink"
import { joinInstructions } from "@/lib/events/rsvp-confirmation"

type Props = {
  slug: string; title: string; date: string
  signedIn?: boolean; registered?: boolean; allowGuestRsvp?: boolean
  onMemberRsvp: () => Promise<PublicRsvpResult>
  onSignInRsvp: (credentials: { email: string; password: string }) => Promise<PublicRsvpResult>
  memberJoinUrl?: string | null; memberCalendarUrl?: string | null
  /** Calendar details without the private join link; the link is added only after an RSVP. Shown only after RSVP. */
  calendarEvent: ComponentProps<typeof AddToCalendarButton>["event"]
  countLabel?: string | null
  online?: boolean
}
type Mode = "guest" | "login" | null

export default function GuestRsvp({ slug, title, date, signedIn = false, registered = false,
  allowGuestRsvp = true, onMemberRsvp, onSignInRsvp, memberJoinUrl, memberCalendarUrl,
  calendarEvent, countLabel = null, online = true }: Props) {
  const [mode, setMode] = useState<Mode>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [authenticated, setAuthenticated] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const member = (signedIn || authenticated) && !sessionExpired
  const [identity, setIdentity] = useState({ firstName: "", lastName: "", email: "" })
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [justConfirmed, setJustConfirmed] = useState(false)
  // The "You're registered" sheet opens only after a fresh RSVP in this visit, never on a return visit.
  const [confirmationOpen, setConfirmationOpen] = useState(false)
  const confirmationTitleId = useId()
  const [success, setSuccess] = useState<{ joinUrl: string | null; calendarUrl: string } | null>(
    registered ? { joinUrl: memberJoinUrl ?? null, calendarUrl: memberCalendarUrl ?? "" } : null)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusConfirmation = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const firstNameInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!mode) return
    const element = dialog.current
    if (!element?.open) element?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    if (mode === "guest") firstNameInput.current?.focus()
    else emailInput.current?.focus()
    return () => { document.body.style.overflow = previousOverflow }
  }, [mode])

  useEffect(() => {
    // After the confirmation sheet closes, land focus on the card's "You're registered" status.
    if (!success || confirmationOpen || !focusConfirmation.current) return
    focusConfirmation.current = false
    // Wait a tick so a backdrop tap's default focus change cannot steal focus back.
    const timer = window.setTimeout(() => heading.current?.focus(), 0)
    return () => window.clearTimeout(timer)
  }, [success, confirmationOpen])

  const confirmationPath = useRef<"guest" | "member" | "member_login">(signedIn ? "member" : "guest")
  const observedView = useRef<string | null>(null)
  useEffect(() => {
    if (observedView.current !== slug) {
      observedView.current = slug
      // Logged-out visitors are always treated as not-yet-RSVPed, even if they RSVPed earlier as a guest.
      trackRsvp(slug, "view", signedIn ? "member" : "visitor", signedIn && registered ? { alreadyRsvped: true } : undefined)
    }
  }, [slug, signedIn, registered])
  function openModal(next: Exclude<Mode, null>) {
    trackRsvp(slug, "open", next === "guest" ? "guest" : "member_login")
    if (!mode) opener.current = document.activeElement as HTMLElement | null
    setError(""); setPassword(""); setMode(next)
  }
  function closeModal() {
    dialog.current?.close()
    setMode(null); setPassword("")
    opener.current?.focus()
  }
  function confirm(result: { joinUrl: string | null; calendarUrl: string }) {
    closeModal(); setError(""); setJustConfirmed(true); setSuccess(result)
    setConfirmationOpen(true); trackRsvp(slug, "modal_open", confirmationPath.current)
  }
  function closeConfirmation() {
    if (!confirmationOpen) return
    trackRsvp(slug, "modal_close", confirmationPath.current)
    focusConfirmation.current = true
    setConfirmationOpen(false)
  }
  function acceptMemberResult(result: PublicRsvpResult, path: "member" | "member_login") {
    trackRsvp(slug, result.ok ? "confirmed" : "error", path)
    if (result.needsSignIn) {
      setSessionExpired(true); setAuthenticated(false); openModal("login"); setError(result.error ?? "Please sign in again."); return
    }
    if (result.signedIn) { setAuthenticated(true); setSessionExpired(false) }
    if (result.ok && result.calendarUrl) {
      confirmationPath.current = path
      confirm({ joinUrl: result.joinUrl ?? null, calendarUrl: result.calendarUrl })
    } else {
      if (result.signedIn) closeModal()
      setError(result.error ?? "We couldn’t save your RSVP. Please try again.")
    }
  }
  async function submitGuest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (pending) return
    setPending(true); setError("")
    trackRsvp(slug, "submit", "guest")
    const form = new FormData(e.currentTarget)
    try {
      const response = await fetch("/api/events/" + encodeURIComponent(slug) + "/rsvp", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...identity, website: form.get("website") }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      trackRsvp(slug, "confirmed", "guest")
      confirmationPath.current = "guest"
      confirm(result)
    } catch (e) { trackRsvp(slug, "error", "guest"); setError(e instanceof Error ? e.message : "We couldn’t save your RSVP. Please try again.") }
    finally { setPending(false) }
  }
  async function submitLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (pending) return
    setPending(true); setError("")
    trackRsvp(slug, "submit", "member_login")
    try { acceptMemberResult(await onSignInRsvp({ email, password }), "member_login") }
    catch { trackRsvp(slug, "error", "member_login"); setError("We couldn’t sign you in and confirm your RSVP. Please try again.") }
    finally { setPassword(""); setPending(false) }
  }
  async function memberRsvp() {
    if (pending) return
    setPending(true); setError("")
    trackRsvp(slug, "submit", "member")
    try { acceptMemberResult(await onMemberRsvp(), "member") }
    catch { trackRsvp(slug, "error", "member"); setError("We couldn’t save your RSVP. Please try again.") }
    finally { setPending(false) }
  }
  const button = "btn btn-primary"
  const field = "mt-1 min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 focus:border-ipn focus:outline-none focus:ring-2 focus:ring-ipn/20"
  const attendance = countLabel && (
    <span className={styles.attendanceCount}>
      <UserGroupIcon className="h-4 w-4" aria-hidden="true" />
      {countLabel}
    </span>
  )
  const status = online ? "RSVP to get reminders and the join link." : "RSVP to save your spot and get reminders."

  return <section aria-label="Event RSVP" className={styles.eventActions}>
    {success ? <>
      <div className={styles.statusLine}>
        <h2 ref={heading} tabIndex={-1} className={`${styles.registeredStatus} outline-none`}>
          <CheckIcon className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true"/>
          You’re registered
        </h2>
        {attendance}
      </div>
      <p className={styles.actionStatus}>
        {member
          ? justConfirmed
            ? "We’ll email your confirmation now and remind you 24 hours and 1 hour before."
            : "We’ll remind you by email 24 hours and 1 hour before."
          : "Check your email for confirmation and joining details. Keep the link to view or cancel your RSVP."}
      </p>
      {/* No join button here: guests and members join with the link in their email (members also from the portal). */}
      <div className={styles.actionControls}>
        <div className="grid" onClickCapture={e => trackCalendarClick(slug, confirmationPath.current, "landing_card", e.target)}>
          <AddToCalendarButton event={{ ...calendarEvent, join_url: success.joinUrl }} compact className={styles.calendarButton}/>
        </div>
      </div>
      {!success.joinUrl && <p className={styles.availabilityNote}>Joining details will be available in your event access link.</p>}
      {member
        ? <Link className={styles.quietAction} href={"/dashboard/events/" + slug}>Manage your RSVP in the portal →</Link>
        : <div className="border-t border-zinc-100 pt-4">
            <h3 className="text-sm font-semibold text-zinc-900">Want to stay connected?</h3>
            <p className="mt-1 text-sm leading-6 text-zinc-600">Join IPN for upcoming events and a community of students and early-career professionals.</p>
            <GuestRegistrationLink identity={identity} slug={slug}/>
          </div>}
    </> : member ? <>
      <div className={styles.statusLine}>
        <p className={styles.actionStatus}>{status}</p>
        {attendance}
      </div>
      <div className={styles.actionControls}>
        <button type="button" className={styles.primaryButton} disabled={pending} onClick={memberRsvp}>{pending ? "Saving…" : "RSVP"}</button>
      </div>
    </> : allowGuestRsvp ? <>
      {/* Two clear paths: members sign in and are RSVP'd in one step; everyone else RSVPs with name and email. */}
      <div className={styles.statusLine}>
        <p className={styles.actionStatus}>{status}</p>
        {attendance}
      </div>
      <div className={styles.rsvpPaths}>
        <div className={styles.rsvpPath}>
          <p className={styles.pathLabel}>Have an account?</p>
          <button type="button" className={styles.primaryButton} onClick={() => openModal("login")}>Sign in &amp; RSVP</button>
        </div>
        <div className={styles.rsvpPath}>
          <p className={styles.pathLabel}>New to IPN?</p>
          <button type="button" className={styles.calendarButton} onClick={() => openModal("guest")}>RSVP as a guest</button>
        </div>
      </div>
    </> : <>
      <div className={styles.statusLine}>
        <p className={styles.actionStatus}>{status}</p>
        {attendance}
      </div>
      <div className={styles.actionControls}>
        <button type="button" className={styles.primaryButton} onClick={() => openModal("login")}>Sign in &amp; RSVP</button>
      </div>
      <p className="border-t border-zinc-100 pt-4 text-sm leading-6 text-zinc-600">
        New to IPN? Membership is free.{" "}
        <Link
          href={`/register?next=/events/${slug}`}
          onClick={() => trackRsvp(slug, "signup", "visitor")}
          className="whitespace-nowrap font-semibold text-ipn underline-offset-4 hover:underline"
        >
          Join IPN →
        </Link>
      </p>
    </>}
    {success && <Dialog open={confirmationOpen} onClose={closeConfirmation} labelledBy={confirmationTitleId}>
      <div className="p-6 pt-7">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e9f7ef] text-[#17633a]">
          <CheckIcon className="h-7 w-7" strokeWidth={2.4} aria-hidden="true"/>
        </span>
        <h2 id={confirmationTitleId} tabIndex={-1} data-autofocus className="mt-4 pr-10 text-2xl font-semibold text-zinc-900 outline-none">
          You’re registered
        </h2>
        <p className="mt-1 text-base font-medium text-zinc-800">{title}</p>
        <p className="mt-0.5 text-sm text-zinc-500">
          <EventDateTime startsAt={calendarEvent.starts_at} endsAt={calendarEvent.ends_at} timezone={calendarEvent.timezone}/>
        </p>

        <section aria-labelledby={`${confirmationTitleId}-calendar`} className="mt-6">
          <h3 id={`${confirmationTitleId}-calendar`} className="text-[15px] font-semibold text-zinc-900">Add to your calendar</h3>
          <div onClickCapture={e => trackCalendarClick(slug, confirmationPath.current, "confirmation_modal", e.target)}>
            <CalendarLinks event={{ ...calendarEvent, join_url: success.joinUrl }} className="mt-2.5"/>
          </div>
        </section>

        <section aria-labelledby={`${confirmationTitleId}-join`} className="mt-5 flex items-start gap-3 rounded-xl bg-zinc-50 p-3.5">
          {online
            ? <VideoCameraIcon className="mt-0.5 h-5 w-5 flex-none text-ipn" aria-hidden="true"/>
            : <BellAlertIcon className="mt-0.5 h-5 w-5 flex-none text-ipn" aria-hidden="true"/>}
          <div className="min-w-0">
            <h3 id={`${confirmationTitleId}-join`} className="text-[15px] font-semibold text-zinc-900">{online ? "How to join" : "What happens next"}</h3>
            <p className="mt-1 text-sm leading-6 text-zinc-600">{joinInstructions(online, member, Boolean(success.joinUrl))}</p>
          </div>
        </section>
      </div>
    </Dialog>}
    {error && !mode && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

    <dialog ref={dialog} aria-labelledby={mode === "login" ? "member-rsvp-title" : "guest-rsvp-title"}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-zinc-950/50"
      onCancel={e => { e.preventDefault(); if (!pending) closeModal() }}
      onClick={e => {
        const bounds = e.currentTarget.getBoundingClientRect()
        const outside = e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom
        if (e.target === e.currentTarget && outside && !pending) closeModal()
      }}
      onKeyDown={e => {
        if (e.key !== "Tab") return
        const controls = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]')].filter(el => el.tabIndex >= 0 && el.getClientRects().length)
        const first = controls[0], last = controls.at(-1)
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
      }}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div><h2 id={mode === "login" ? "member-rsvp-title" : "guest-rsvp-title"} className="text-xl font-semibold">{mode === "login" ? "Sign in & RSVP" : "RSVP as a guest"}</h2><p className="mt-2 text-sm leading-6 text-zinc-600">{title}</p></div>
          <button type="button" aria-label="Close RSVP dialog" disabled={pending} onClick={closeModal} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-ipn disabled:opacity-50"><XMarkIcon className="h-5 w-5" aria-hidden="true"/></button>
        </div>
        {mode === "login" ? <form onSubmit={submitLogin} className="space-y-4">
          <p id="member-rsvp-explanation" className="text-sm leading-6 text-zinc-600">Sign in with your IPN account. We’ll automatically RSVP you for this event.</p>
          <label className="block text-sm font-medium">Email<input ref={emailInput} name="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} required disabled={pending} className={field}/></label>
          <label className="block text-sm font-medium">Password<input name="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} maxLength={1024} required disabled={pending} className={field}/></label>
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-medium text-ipn underline">Forgot password?</Link>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={pending} className={`${button} w-full`}>{pending ? "Signing in & confirming…" : "Sign in & RSVP"}</button>
          {allowGuestRsvp && <p className="text-center text-sm text-zinc-600">No account? <button type="button" disabled={pending} onClick={() => openModal("guest")} className="inline-flex min-h-11 items-center font-medium text-ipn underline">RSVP as a guest</button></p>}
        </form> : mode === "guest" ? <form onSubmit={submitGuest} className="space-y-4">
          <p className="text-sm text-zinc-600">Just your name and email. No account or password needed.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">First name<input ref={firstNameInput} name="firstName" autoComplete="given-name" maxLength={80} required disabled={pending} value={identity.firstName} onChange={e => setIdentity({ ...identity, firstName: e.target.value })} className={field}/></label>
            <label className="block text-sm font-medium">Last name<input name="lastName" autoComplete="family-name" maxLength={80} required disabled={pending} value={identity.lastName} onChange={e => setIdentity({ ...identity, lastName: e.target.value })} className={field}/></label>
          </div>
          <label className="block text-sm font-medium">Email<input name="email" type="email" autoComplete="email" maxLength={254} required disabled={pending} value={identity.email} onChange={e => setIdentity({ ...identity, email: e.target.value })} className={field}/></label>
          <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
          <p className="text-xs leading-5 text-zinc-500">We’ll email your confirmation, reminders 24 hours and 1 hour before, and a short thank-you after the event. You can unsubscribe from follow-ups anytime.</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={pending} className={`${button} w-full`}>{pending ? "Saving your RSVP…" : "Confirm RSVP"}</button>
          <p className="text-center text-sm text-zinc-600">Already have an IPN account? <button type="button" disabled={pending} onClick={() => openModal("login")} className="inline-flex min-h-11 items-center font-medium text-ipn underline">Sign in &amp; RSVP</button></p>
        </form> : null}
      </div>
    </dialog>
  </section>
}

