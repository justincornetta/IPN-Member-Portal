"use client"

import { useState, useTransition, useEffect, useCallback, useRef } from "react"
import Cropper from "react-easy-crop"
import { eventArtworkUploadError } from "@/lib/events/artwork"
import type { Area } from "react-easy-crop"
import {
  publishAdminContent,
  saveEventDraft,
  listAdminEvents,
  listAdminResources,
  deleteAdminContent,
  uploadContentImage,
  promoteToRecording,
} from "@/lib/admin/actions"
import type {
  AdminContentPayload,
  AdminEventSummary,
  AdminResourceSummary,
} from "@/lib/admin/actions"
import {
  publishAdminConference,
  listAdminConferences,
  deleteAdminConference,
  publishAdminPastConference,
  listAdminPastConferences,
  deleteAdminPastConference,
} from "@/lib/admin/conference-actions"
import type {
  AdminConferencePayload,
  AdminConferenceMeetupInput,
  AdminConferenceDiscountInput,
  AdminPastConferencePayload,
} from "@/lib/admin/conference-actions"
import type { EventSpeakerLinkType } from "@/lib/events/types"
import type { ConferenceCategory, ConferenceRecord, ConferenceStatus, PastConferenceRecord } from "@/lib/conferences/types"
import { EXTERNAL_REGISTRATION_PROVIDERS } from "@/lib/events/external-registration"
import { toIsoInTimeZone } from "@/lib/admin/content-utils"
import {
  buildConferenceDiscountEmailContent,
  buildConferenceMeetupEmailContent,
  buildNewConferenceEmailContent,
} from "@/lib/member-notifications/conference-email-content"
import type { ConferenceEmailContent } from "@/lib/member-notifications/conference-email-content"
import ConferenceCard from "@/components/conferences/ConferenceCard"
import ConferenceDetailOverview from "@/components/conferences/ConferenceDetailOverview"
import { ConferenceInteractivePreview } from "@/components/conferences/ConferenceInteractive"
import PastConferenceCard from "@/components/conferences/PastConferenceCard"

// ─── Speaker & materials form types ──────────────────────────────────────────

type SpeakerLinkRow = { label: string; url: string; linkType: string }
type PaperRow = { title: string; url: string; citation: string; note: string }
type MaterialRow = { title: string; url: string; source: string; note: string }

// ─── Image crop helper ────────────────────────────────────────────────────────

async function getCropped169Blob(imageSrc: string, pixelCrop: Area): Promise<Blob> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.addEventListener("load", () => resolve(img))
    img.addEventListener("error", reject)
    img.src = imageSrc
  })
  const canvas = document.createElement("canvas")
  canvas.width = 1280
  canvas.height = 720
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(image, pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height, 0, 0, 1280, 720)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas empty"))),
      "image/jpeg", 0.92,
    ),
  )
}

// ─── Shared UI ────────────────────────────────────────────────────────────────

function inputCls() {
  return "min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-ipn focus:ring-2 focus:ring-ipn/20"
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string
  required?: boolean
  hint?: string
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-zinc-600">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
      {hint && <span className="text-[11px] text-zinc-400">{hint}</span>}
    </label>
  )
}

function StepBar({ step, total, title, sub }: { step: number; total: number; title: string; sub?: string }) {
  return (
    <div className="mb-6">
      <div className="mb-3 flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < step ? "bg-ipn" : "bg-zinc-200"}`} />
        ))}
      </div>
      <p className="text-[11px] text-zinc-400">Step {step} of {total}</p>
      <h3 className="mt-0.5 text-base font-semibold text-zinc-900">{title}</h3>
      {sub && <p className="mt-0.5 text-sm text-zinc-500">{sub}</p>}
    </div>
  )
}

function NavRow({
  step, total, onBack, onNext, onSubmit, pending, submitLabel,
  onSaveDraft, onPublishDraft, savingDraft = false,
}: {
  step: number; total: number
  onBack: () => void; onNext: () => void; onSubmit: () => void
  pending: boolean; submitLabel: string
  onSaveDraft?: () => void; onPublishDraft?: () => void; savingDraft?: boolean
}) {
  const primary = step < total ? (
    <button type="button" onClick={onNext} disabled={Boolean(onSaveDraft) && pending} className="min-h-11 w-full cursor-pointer rounded-lg bg-ipn px-5 py-2 text-sm font-medium text-white transition hover:bg-ipn/90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
      Next →
    </button>
  ) : (
    <button type="button" onClick={onSubmit} disabled={pending} className="min-h-11 w-full cursor-pointer rounded-lg bg-ipn px-5 py-2 text-sm font-medium text-white transition hover:bg-ipn/90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
      {pending && !savingDraft ? "Publishing…" : submitLabel}
    </button>
  )
  return (
    <div className="mt-7 flex flex-col-reverse gap-3 border-t border-zinc-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
      {step > 1 ? (
        <button type="button" onClick={onBack} disabled={Boolean(onSaveDraft) && pending} className="min-h-11 w-full cursor-pointer rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:border-transparent">
          ← Back
        </button>
      ) : <span className="hidden sm:block" />}
      {onSaveDraft ? (
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={pending}
            className="min-h-11 w-full cursor-pointer rounded-lg border border-ipn/30 bg-white px-5 py-2 text-sm font-medium text-ipn transition hover:bg-ipn/5 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {pending && savingDraft ? (
                    <span className="inline-flex items-center justify-center gap-2">
                      <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
                      Save draft
                    </span>
                  ) : "Save draft"}
          </button>
          {step < total && onPublishDraft && (
            <button
              type="button"
              onClick={onPublishDraft}
              disabled={pending}
              className="min-h-11 w-full cursor-pointer rounded-lg border border-ipn/30 bg-white px-5 py-2 text-sm font-medium text-ipn transition hover:bg-ipn/5 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {pending && !savingDraft ? "Publishing…" : "Publish event"}
            </button>
          )}
          {primary}
        </div>
      ) : primary}
    </div>
  )
}

// ─── Image upload with 16:9 crop ──────────────────────────────────────────────

function ImageUploadField({ value, onChange, eventArtwork = false }: { value: string; onChange: (url: string) => void; eventArtwork?: boolean }) {
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const onCropComplete = useCallback((_: Area, pixels: Area) => setCroppedAreaPixels(pixels), [])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ""
    if (eventArtwork) {
      const validationError = eventArtworkUploadError(file)
      if (validationError) { setUploadError(validationError); return }
      setUploading(true)
      setUploadError(null)
      try {
        const fd = new FormData()
        fd.append("file", file)
        fd.append("imageMode", "event-artwork")
        const result = await uploadContentImage(fd)
        if (result.error) setUploadError(result.error)
        else if (result.url) onChange(result.url)
      } catch {
        setUploadError("The image could not be uploaded. Please try again.")
      } finally {
        setUploading(false)
      }
      return
    }
    const reader = new FileReader()
    reader.onload = () => setCropSrc(reader.result as string)
    reader.readAsDataURL(file)
  }

  async function handleCropConfirm() {
    if (!cropSrc || !croppedAreaPixels) return
    setUploading(true)
    setUploadError(null)
    setCropSrc(null)
    try {
      const blob = await getCropped169Blob(cropSrc, croppedAreaPixels)
      const fd = new FormData()
      fd.append("file", blob, "thumbnail.jpg")
      const result = await uploadContentImage(fd)
      if (result.error) setUploadError(result.error)
      else if (result.url) onChange(result.url)
    } catch {
      setUploadError("The image could not be uploaded. Please try again.")
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {value && (
        <div className={`relative ${eventArtwork ? "aspect-[2/1]" : "aspect-video"} w-full max-w-sm overflow-hidden rounded-lg bg-zinc-100`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className={`h-full w-full ${eventArtwork ? "object-contain" : "object-cover"}`} />
          {!eventArtwork && <button
            type="button"
            onClick={() => onChange("")}
            className="absolute right-2 top-2 min-h-8 cursor-pointer rounded-md bg-black/50 px-2 py-1 text-xs text-white transition hover:bg-black/70"
          >
            Remove
          </button>}
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="min-h-11 cursor-pointer rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-600 transition hover:border-ipn hover:text-ipn disabled:opacity-50"
        >
          {uploading ? "Uploading…" : value ? "Replace" : "Upload image"}
        </button>
        {eventArtwork && value && <button type="button" onClick={() => onChange("")} disabled={uploading} className="min-h-11 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-600">Remove</button>}
        <span className="text-xs text-zinc-400 sm:shrink-0">or paste a URL</span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={eventArtwork ? "Event artwork URL" : "Image URL"}
          placeholder="https://..."
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-ipn focus:ring-2 focus:ring-ipn/20"
        />
      </div>
      {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
      <input ref={fileInputRef} type="file" accept={eventArtwork ? "image/jpeg,image/png,image/webp,image/gif" : "image/*"} className="hidden" onChange={handleFileChange} />

      {/* Crop modal */}
      {cropSrc && (
        <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950/95">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <p className="text-sm font-medium text-white">Crop to 16:9</p>
            <button type="button" onClick={() => setCropSrc(null)} className="cursor-pointer text-sm text-zinc-400 transition hover:text-white">
              Cancel
            </button>
          </div>
          <div className="relative flex-1">
            <Cropper
              image={cropSrc}
              crop={crop}
              zoom={zoom}
              aspect={16 / 9}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </div>
          <div className="flex flex-col gap-4 border-t border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-400">Zoom</span>
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-32 cursor-pointer"
              />
            </div>
            <button
              type="button"
              onClick={handleCropConfirm}
              className="min-h-11 cursor-pointer rounded-lg bg-ipn px-5 py-2 text-sm font-medium text-white transition hover:bg-ipn/90"
            >
              Use this crop
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Event form (3 steps) ─────────────────────────────────────────────────────

type EventFields = {
  title: string; eventType: string; startsAt: string; endsAt: string; timezone: string
  joinUrl: string; locationLabel: string; locationDetails: string
  whatsappChatUrl: string
  hasRegistration: boolean; registrationUrl: string; registrationProvider: string
  externalEventId: string; requiresVerifiedTicket: boolean
  registrationReminderEnabled: boolean
  guestRsvpEnabled: boolean
  summary: string; description: string; speakers: string; imageUrl: string; slug: string
  speakerLinks: SpeakerLinkRow[]
  papers: PaperRow[]
  eventMaterials: MaterialRow[]
}

const EVENT_DEFAULTS: EventFields = {
  title: "", eventType: "IPN Labs", startsAt: "", endsAt: "", timezone: "America/New_York",
  joinUrl: "", locationLabel: "Online", locationDetails: "",
  whatsappChatUrl: "",
  hasRegistration: false, registrationUrl: "", registrationProvider: "Eventbrite",
  externalEventId: "", requiresVerifiedTicket: false,
  registrationReminderEnabled: true,
  guestRsvpEnabled: true,
  summary: "", description: "", speakers: "", imageUrl: "", slug: "",
  speakerLinks: [], papers: [], eventMaterials: [],
}

const EVENT_TYPES = ["IPN Labs", "PsychedelX", "Symposium", "Workshop", "Webinar", "Other"]

const EVENT_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "Europe/London",
  "Europe/Lisbon",
  "Europe/Amsterdam",
  "Europe/Berlin",
  "Asia/Jerusalem",
  "Asia/Seoul",
  "Australia/Sydney",
]

function EventForm({ initial, onSubmit, onSaveDraft, pending, savingDraft = false, isDraft = false }: {
  initial?: Partial<EventFields>; onSubmit: (p: AdminContentPayload) => void
  onSaveDraft?: (p: AdminContentPayload) => void; pending: boolean; savingDraft?: boolean; isDraft?: boolean
}) {
  const [step, setStep] = useState(1)
  const [f, setF] = useState<EventFields>({ ...EVENT_DEFAULTS, ...initial })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof EventFields, value: EventFields[typeof key]) {
    setF((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { const e = { ...prev }; delete e[key as string]; return e })
  }

  function validate1() {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = "Required"
    if (!f.startsAt) e.startsAt = "Required"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit(asDraft = false) {
    if (pending) return
    if (onSaveDraft && !validate1()) {
      setStep(1)
      const field = !f.title.trim() ? "title" : "startsAt"
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document.querySelector<HTMLInputElement>(`input[name="${field}"]`)?.focus()
        })
      })
      return
    }
    const keepPartial = asDraft || isDraft
    const links = f.speakerLinks.filter((l) => l.label.trim() || (keepPartial && l.url.trim()))
    const papers = f.papers.filter((p) => p.title.trim() || (keepPartial && (p.url.trim() || p.citation.trim() || p.note.trim())))
    const materials = f.eventMaterials.filter((r) => r.title.trim() || (keepPartial && (r.url.trim() || r.source.trim() || r.note.trim())))
    const hasSpeakerData = links.length > 0 || papers.length > 0 || materials.length > 0

    const submit = asDraft && onSaveDraft ? onSaveDraft : onSubmit
    submit({
      contentType: "upcoming_event", title: f.title,
      slug: f.slug || undefined, eventType: f.eventType,
      startsAt: f.startsAt, endsAt: f.endsAt || undefined,
      timezone: f.timezone || "America/New_York",
      joinUrl: f.joinUrl || undefined,
      chatExternalUrl: f.whatsappChatUrl || undefined,
      locationLabel: f.locationLabel || "Online",
      locationDetails: f.locationDetails || undefined,
      registrationUrl: f.hasRegistration ? f.registrationUrl || undefined : undefined,
      registrationProvider: f.hasRegistration ? f.registrationProvider || undefined : undefined,
      externalEventId: f.hasRegistration && f.registrationProvider === "Eventbrite" ? f.externalEventId || undefined : undefined,
      requiresVerifiedTicket: f.hasRegistration && f.registrationProvider === "Eventbrite" ? f.requiresVerifiedTicket : false,
      registrationReminderEnabled: f.registrationReminderEnabled,
      guestRsvpEnabled: f.guestRsvpEnabled,
      summary: f.summary || undefined, description: f.description || undefined,
      speakers: f.speakers || undefined, imageUrl: f.imageUrl || undefined,
      speakerResources: hasSpeakerData ? {
        speakerLinks: links.map((l) => ({ label: l.label.trim(), url: l.url.trim() || null, type: (l.linkType as EventSpeakerLinkType) || null })),
        papers: papers.map((p) => ({ title: p.title.trim(), url: p.url.trim() || null, citation: p.citation.trim() || null, note: p.note.trim() || null })),
        resources: materials.map((r) => ({ title: r.title.trim(), url: r.url.trim() || null, source: r.source.trim() || null, note: r.note.trim() || null })),
      } : undefined,
    })
  }

  const draftNav = onSaveDraft ? {
    onSaveDraft: () => handleSubmit(true),
    onPublishDraft: isDraft ? () => handleSubmit() : undefined,
    savingDraft,
  } : {}

  return (
    <>
      {step === 1 && (
        <>
          <StepBar step={1} total={3} title="Basics" sub="Title, type, and when it happens" />
          <div className="flex flex-col gap-4">
            <Field label="Title" required hint="Keep it short. Shown on event cards and emails (e.g. 'IPN Labs: Psilocybin-Assisted Therapy Update').">
              <input name="title" autoComplete="off" aria-invalid={Boolean(errors.title)} value={f.title} onChange={(e) => set("title", e.target.value)} className={inputCls()} placeholder="IPN Labs: …" />
              {errors.title && <p role="alert" className="text-xs text-red-600">{errors.title}</p>}
            </Field>
            <Field label="Event type" hint="Shown as a badge on the event card">
              <select value={f.eventType} onChange={(e) => set("eventType", e.target.value)} className={`cursor-pointer ${inputCls()}`}>
                {EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start date & time" required hint="Your local time; pick the timezone below.">
                <input type="datetime-local" name="startsAt" aria-invalid={Boolean(errors.startsAt)} value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputCls()} />
                {errors.startsAt && <p role="alert" className="text-xs text-red-600">{errors.startsAt}</p>}
              </Field>
              <Field label="End date & time" hint="Optional. Shows duration on the event page.">
                <input type="datetime-local" value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={inputCls()} />
              </Field>
            </div>
            <Field label="Timezone" hint="Pick the event timezone. Members see this converted to their local timezone.">
              <input
                list="event-timezones"
                value={f.timezone}
                onChange={(e) => set("timezone", e.target.value)}
                className={inputCls()}
                placeholder="America/New_York"
              />
              <datalist id="event-timezones">
                {EVENT_TIMEZONES.map((timezone) => (
                  <option key={timezone} value={timezone} />
                ))}
              </datalist>
            </Field>
          </div>
          {onSaveDraft && !isDraft && (
            <p className="mt-4 text-sm text-zinc-600">
              Save a draft with just a title and start date. Drafts are hidden from members and send no announcements.
            </p>
          )}
          <NavRow step={1} total={3} onBack={() => {}} onNext={() => { if (validate1()) setStep(2) }} onSubmit={() => {}} pending={pending} submitLabel="" {...draftNav} />
        </>
      )}

      {step === 2 && (
        <>
          <StepBar step={2} total={3} title="Access & registration" sub="How do people join or sign up?" />
          <div className="flex flex-col gap-4">
            <Field label="Join URL" hint="The direct Zoom / Google Meet / etc. link. Also shared with guest attendees when guest RSVP is enabled below.">
              <input value={f.joinUrl} onChange={(e) => set("joinUrl", e.target.value)} className={inputCls()} placeholder="https://zoom.us/j/..." />
            </Field>
            <Field label="WhatsApp event chat invite URL" hint="Optional — when added, registered members see a Join chat button for this event">
              <input value={f.whatsappChatUrl} onChange={(e) => set("whatsappChatUrl", e.target.value)} className={inputCls()} placeholder="https://chat.whatsapp.com/..." />
            </Field>
            <Field label="Location label" hint="Shown on the event card (e.g. 'Online', 'San Francisco', 'Zoom')">
              <input value={f.locationLabel} onChange={(e) => set("locationLabel", e.target.value)} className={inputCls()} placeholder="Online" />
            </Field>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3.5 transition hover:border-zinc-300">
              <input type="checkbox" checked={f.guestRsvpEnabled} onChange={(e) => set("guestRsvpEnabled", e.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer flex-shrink-0" />
              <span><span className="block text-sm text-zinc-700">Allow guest RSVP without an IPN account</span><span className="mt-1 block text-xs leading-5 text-zinc-500">Collect a name and email, then send joining details and reminders. Does not apply to external registration or verified-ticket events.</span></span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3.5 transition hover:border-zinc-300">
              <input type="checkbox" checked={f.registrationReminderEnabled} onChange={(e) => set("registrationReminderEnabled", e.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer flex-shrink-0" />
              <span>
                <span className="block text-sm text-zinc-700">Email members who have not registered about three days before this event</span>
                <span className="mt-1 block text-xs leading-5 text-zinc-400">Enabled by default. Members who already RSVP or have a synced Eventbrite ticket are excluded.</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3.5 transition hover:border-zinc-300">
              <input type="checkbox" checked={f.hasRegistration} onChange={(e) => set("hasRegistration", e.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer flex-shrink-0" />
              <span className="text-sm text-zinc-700">This event uses external registration (Partiful, Eventbrite, Lu.ma, etc.)</span>
            </label>

            {f.hasRegistration && (
              <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <Field label="Registration URL" hint="The public Partiful, Eventbrite, Lu.ma, or other page where people sign up">
                  <input value={f.registrationUrl} onChange={(e) => set("registrationUrl", e.target.value)} className={inputCls()} placeholder="https://eventbrite.com/e/..." />
                </Field>
                <Field label="Provider">
                  <select value={f.registrationProvider} onChange={(e) => set("registrationProvider", e.target.value)} className={`cursor-pointer ${inputCls()}`}>
                    {EXTERNAL_REGISTRATION_PROVIDERS.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </Field>
                {f.registrationProvider === "Eventbrite" && (
                  <>
                    <Field label="Eventbrite event ID" hint="Numeric ID from the Eventbrite URL, used to automatically sync ticket holders.">
                      <input value={f.externalEventId} onChange={(e) => set("externalEventId", e.target.value)} className={inputCls()} placeholder="e.g. 1234567890" />
                    </Field>
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input type="checkbox" checked={f.requiresVerifiedTicket} onChange={(e) => set("requiresVerifiedTicket", e.target.checked)} className="h-4 w-4 cursor-pointer" />
                      <span className="text-sm text-zinc-700">Hide Join URL until attendee has a verified Eventbrite ticket</span>
                    </label>
                  </>
                )}
              </div>
            )}
          </div>
          <NavRow step={2} total={3} onBack={() => setStep(1)} onNext={() => setStep(3)} onSubmit={() => {}} pending={pending} submitLabel="" {...draftNav} />
        </>
      )}

      {step === 3 && (
        <>
          <StepBar step={3} total={4} title="Details" sub="Description, speakers, and thumbnail (all optional)" />
          <div className="flex flex-col gap-4">
            <Field label="Summary" hint="1–2 sentences shown on event cards and previews">
              <textarea value={f.summary} onChange={(e) => set("summary", e.target.value)} rows={2} className={inputCls()} placeholder="A brief, compelling description of the event…" />
            </Field>
            <Field label="Description" hint="Full text shown on the event detail page. Supports multiple paragraphs.">
              <textarea value={f.description} onChange={(e) => set("description", e.target.value)} rows={5} className={inputCls()} placeholder="Detailed overview, agenda, or notes about the event…" />
            </Field>
            <Field label="Speakers" hint="Comma-separated names shown below the title (e.g. 'Dr. Jane Smith, Dr. John Doe')">
              <input value={f.speakers} onChange={(e) => set("speakers", e.target.value)} className={inputCls()} placeholder="Dr. Jane Smith, Dr. John Doe" />
            </Field>
            <Field label="Thumbnail" hint="Recommended: 1200×600 (2:1), up to 900 KB. Original image is preserved without cropping. Other ratios fit within a neutral 2:1 frame.">
              <ImageUploadField eventArtwork value={f.imageUrl} onChange={(url) => set("imageUrl", url)} />
            </Field>
            <Field label="Slug" hint="URL path for this event, auto-generated from the title if left blank (e.g. 'ipn-labs-psilocybin-update').">
              <input value={f.slug} onChange={(e) => set("slug", e.target.value)} className={inputCls()} placeholder="auto-generated" />
            </Field>
          </div>
          <NavRow step={3} total={4} onBack={() => setStep(2)} onNext={() => setStep(4)} onSubmit={() => {}} pending={pending} submitLabel="" {...draftNav} />
        </>
      )}

      {step === 4 && (
        <>
          <StepBar step={4} total={4} title="Speaker & materials" sub="Shown on the event page for IPN Labs events (all optional)" />
          <div className="flex flex-col gap-6">

            {/* Speaker links */}
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-zinc-600">Speaker links</p>
              <p className="text-[11px] text-zinc-400">Website, email, research profile, or social links for the speaker</p>
              {f.speakerLinks.map((link, i) => (
                <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
                  <input
                    value={link.label}
                    onChange={(e) => { const next = [...f.speakerLinks]; next[i] = { ...next[i], label: e.target.value }; set("speakerLinks", next) }}
                    placeholder="Label (e.g. Speaker website)"
                    className={inputCls()}
                  />
                  <input
                    value={link.url}
                    onChange={(e) => { const next = [...f.speakerLinks]; next[i] = { ...next[i], url: e.target.value }; set("speakerLinks", next) }}
                    placeholder="https://..."
                    className={inputCls()}
                  />
                  <select
                    value={link.linkType}
                    onChange={(e) => { const next = [...f.speakerLinks]; next[i] = { ...next[i], linkType: e.target.value }; set("speakerLinks", next) }}
                    className={`cursor-pointer ${inputCls()}`}
                  >
                    {["website", "email", "profile", "social", "other"].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <button type="button" onClick={() => set("speakerLinks", f.speakerLinks.filter((_, j) => j !== i))} className="min-h-11 cursor-pointer rounded-lg border border-zinc-200 px-3 text-zinc-400 transition hover:border-red-200 hover:text-red-500">✕</button>
                </div>
              ))}
              <button type="button" onClick={() => set("speakerLinks", [...f.speakerLinks, { label: "", url: "", linkType: "website" }])} className="min-h-11 cursor-pointer rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 transition hover:border-ipn hover:text-ipn sm:self-start">
                + Add link
              </button>
            </div>

            {/* Papers */}
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-zinc-600">Relevant papers</p>
              <p className="text-[11px] text-zinc-400">Academic papers or pre-reads for attendees</p>
              {f.papers.map((paper, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <input value={paper.title} onChange={(e) => { const next = [...f.papers]; next[i] = { ...next[i], title: e.target.value }; set("papers", next) }} placeholder="Paper title" className={inputCls()} />
                    <input value={paper.url} onChange={(e) => { const next = [...f.papers]; next[i] = { ...next[i], url: e.target.value }; set("papers", next) }} placeholder="URL (optional)" className={inputCls()} />
                    <button type="button" onClick={() => set("papers", f.papers.filter((_, j) => j !== i))} className="min-h-11 cursor-pointer rounded-lg border border-zinc-200 px-3 text-zinc-400 transition hover:border-red-200 hover:text-red-500">✕</button>
                  </div>
                  <input value={paper.citation} onChange={(e) => { const next = [...f.papers]; next[i] = { ...next[i], citation: e.target.value }; set("papers", next) }} placeholder="Citation (optional: author, journal, year)" className={inputCls()} />
                  <input value={paper.note} onChange={(e) => { const next = [...f.papers]; next[i] = { ...next[i], note: e.target.value }; set("papers", next) }} placeholder="Note (optional, e.g. 'Focus on section 3')" className={inputCls()} />
                </div>
              ))}
              <button type="button" onClick={() => set("papers", [...f.papers, { title: "", url: "", citation: "", note: "" }])} className="min-h-11 cursor-pointer rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 transition hover:border-ipn hover:text-ipn sm:self-start">
                + Add paper
              </button>
            </div>

            {/* Resources */}
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-zinc-600">Event resources</p>
              <p className="text-[11px] text-zinc-400">Slides, recordings, supplementary reading, or any other materials</p>
              {f.eventMaterials.map((resource, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <input value={resource.title} onChange={(e) => { const next = [...f.eventMaterials]; next[i] = { ...next[i], title: e.target.value }; set("eventMaterials", next) }} placeholder="Resource title" className={inputCls()} />
                    <input value={resource.url} onChange={(e) => { const next = [...f.eventMaterials]; next[i] = { ...next[i], url: e.target.value }; set("eventMaterials", next) }} placeholder="URL (optional)" className={inputCls()} />
                    <button type="button" onClick={() => set("eventMaterials", f.eventMaterials.filter((_, j) => j !== i))} className="min-h-11 cursor-pointer rounded-lg border border-zinc-200 px-3 text-zinc-400 transition hover:border-red-200 hover:text-red-500">✕</button>
                  </div>
                  <input value={resource.source} onChange={(e) => { const next = [...f.eventMaterials]; next[i] = { ...next[i], source: e.target.value }; set("eventMaterials", next) }} placeholder="Source (optional, e.g. 'Google Drive')" className={inputCls()} />
                  <input value={resource.note} onChange={(e) => { const next = [...f.eventMaterials]; next[i] = { ...next[i], note: e.target.value }; set("eventMaterials", next) }} placeholder="Note (optional)" className={inputCls()} />
                </div>
              ))}
              <button type="button" onClick={() => set("eventMaterials", [...f.eventMaterials, { title: "", url: "", source: "", note: "" }])} className="min-h-11 cursor-pointer rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 transition hover:border-ipn hover:text-ipn sm:self-start">
                + Add resource
              </button>
            </div>
          </div>
          <NavRow step={4} total={4} onBack={() => setStep(3)} onNext={() => {}} onSubmit={() => handleSubmit()} pending={pending} submitLabel="Publish event" {...draftNav} />
        </>
      )}
    </>
  )
}

// ─── Recording form (2 steps) ─────────────────────────────────────────────────

type RecordingFields = {
  title: string; url: string; publishedAt: string; recordingCategory: string
  summary: string; description: string; imageUrl: string; slug: string
}

const RECORDING_DEFAULTS: RecordingFields = {
  title: "", url: "", publishedAt: "", recordingCategory: "Participant Talk",
  summary: "", description: "", imageUrl: "", slug: "",
}

const RECORDING_CATEGORIES = ["Participant Talk", "Q&A", "Panel", "Keynote Speech", "Closing Ceremony"]

function RecordingForm({ initial, onSubmit, pending }: {
  initial?: Partial<RecordingFields>; onSubmit: (p: AdminContentPayload) => void; pending: boolean
}) {
  const [step, setStep] = useState(1)
  const [f, setF] = useState<RecordingFields>({ ...RECORDING_DEFAULTS, ...initial })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set(key: keyof RecordingFields, value: string) {
    setF((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { const e = { ...prev }; delete e[key]; return e })
  }

  function validate1() {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = "Required"
    if (!f.url.trim()) e.url = "Required"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit() {
    onSubmit({
      contentType: "past_recording", title: f.title, slug: f.slug || undefined, url: f.url,
      publishedAt: f.publishedAt || undefined, recordingCategory: f.recordingCategory || undefined,
      summary: f.summary || undefined, description: f.description || undefined,
      imageUrl: f.imageUrl || undefined,
    })
  }

  return (
    <>
      {step === 1 && (
        <>
          <StepBar step={1} total={2} title="Recording basics" />
          <div className="flex flex-col gap-4">
            <Field label="Title" required hint="Shown on recording cards. Include the event name for context (e.g. 'PsychedelX 2024: Opening Keynote').">
              <input value={f.title} onChange={(e) => set("title", e.target.value)} className={inputCls()} placeholder="PsychedelX 2024: …" />
              {errors.title && <p className="text-xs text-red-600">{errors.title}</p>}
            </Field>
            <Field label="YouTube URL" required hint="Full video URL. The video ID is extracted automatically for embedding.">
              <input value={f.url} onChange={(e) => set("url", e.target.value)} className={inputCls()} placeholder="https://youtube.com/watch?v=..." />
              {errors.url && <p className="text-xs text-red-600">{errors.url}</p>}
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Published date" hint="When the video was released">
                <input type="datetime-local" value={f.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} className={inputCls()} />
              </Field>
              <Field label="Category" hint="Shown as a badge on the recording">
                <select value={f.recordingCategory} onChange={(e) => set("recordingCategory", e.target.value)} className={`cursor-pointer ${inputCls()}`}>
                  {RECORDING_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
            </div>
          </div>
          <NavRow step={1} total={2} onBack={() => {}} onNext={() => { if (validate1()) setStep(2) }} onSubmit={() => {}} pending={pending} submitLabel="" />
        </>
      )}

      {step === 2 && (
        <>
          <StepBar step={2} total={2} title="Details" sub="All optional" />
          <div className="flex flex-col gap-4">
            <Field label="Summary" hint="1–2 sentences shown on recording cards">
              <textarea value={f.summary} onChange={(e) => set("summary", e.target.value)} rows={2} className={inputCls()} />
            </Field>
            <Field label="Description" hint="Longer description shown on the recording detail page">
              <textarea value={f.description} onChange={(e) => set("description", e.target.value)} rows={3} className={inputCls()} />
            </Field>
            <Field label="Thumbnail" hint="Uploaded at 1280×720 (16:9). Leave blank to use the YouTube thumbnail.">
              <ImageUploadField value={f.imageUrl} onChange={(url) => set("imageUrl", url)} />
            </Field>
            <Field label="Slug" hint="Auto-generated from title if blank">
              <input value={f.slug} onChange={(e) => set("slug", e.target.value)} className={inputCls()} placeholder="auto-generated" />
            </Field>
          </div>
          <NavRow step={2} total={2} onBack={() => setStep(1)} onNext={() => {}} onSubmit={handleSubmit} pending={pending} submitLabel="Publish recording" />
        </>
      )}
    </>
  )
}

// ─── Resource form (2 steps) ──────────────────────────────────────────────────

type ResourceFields = {
  resourceType: "blog_post" | "newsletter" | "partner" | "member_resource"
  title: string; url: string; publishedAt: string; category: string; author: string
  summary: string; detailBody: string; benefitNote: string; imageUrl: string; slug: string
}

const RESOURCE_DEFAULTS: ResourceFields = {
  resourceType: "blog_post", title: "", url: "", publishedAt: "",
  category: "", author: "", summary: "", detailBody: "", benefitNote: "", imageUrl: "", slug: "",
}

const RESOURCE_TYPE_LABELS: Record<ResourceFields["resourceType"], string> = {
  blog_post: "Blog post", newsletter: "Newsletter", partner: "Partner", member_resource: "Member benefit",
}

function ResourceForm({ initial, onSubmit, pending }: {
  initial?: Partial<ResourceFields>; onSubmit: (p: AdminContentPayload) => void; pending: boolean
}) {
  const [step, setStep] = useState(1)
  const [f, setF] = useState<ResourceFields>({ ...RESOURCE_DEFAULTS, ...initial })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set<K extends keyof ResourceFields>(key: K, value: ResourceFields[K]) {
    setF((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { const e = { ...prev }; delete e[key as string]; return e })
  }

  function validate1() {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = "Required"
    if (!f.url.trim()) e.url = "Required"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit() {
    onSubmit({
      contentType: f.resourceType, title: f.title, slug: f.slug || undefined, url: f.url,
      publishedAt: f.publishedAt || undefined, category: f.category || undefined,
      author: f.author || undefined, summary: f.summary || undefined,
      detailBody: f.detailBody || undefined, benefitNote: f.benefitNote || undefined,
      imageUrl: f.imageUrl || undefined,
    })
  }

  const typeLabel = RESOURCE_TYPE_LABELS[f.resourceType]

  return (
    <>
      {step === 1 && (
        <>
          <StepBar step={1} total={2} title="Resource basics" />
          <div className="flex flex-col gap-4">
            <Field label="Resource type" hint="Determines how this item is displayed and categorized in the member portal">
              <select value={f.resourceType} onChange={(e) => set("resourceType", e.target.value as ResourceFields["resourceType"])} className={`cursor-pointer ${inputCls()}`}>
                <option value="blog_post">Blog post: IPN Substack articles</option>
                <option value="newsletter">Newsletter: monthly Mailchimp member issues</option>
                <option value="partner">Partner: organizations IPN works with</option>
                <option value="member_resource">Member benefit: perks and discounts for IPN members</option>
              </select>
            </Field>
            <Field label="Title" required hint="Shown on resource cards. Keep it concise (under 80 characters).">
              <input value={f.title} onChange={(e) => set("title", e.target.value)} className={inputCls()} />
              {errors.title && <p className="text-xs text-red-600">{errors.title}</p>}
            </Field>
            <Field label="URL" required hint={f.resourceType === "blog_post" ? "Link to the Substack post" : f.resourceType === "newsletter" ? "Link to the hosted Mailchimp issue" : f.resourceType === "partner" ? "Partner website or landing page" : "Link to where members redeem this benefit"}>
              <input value={f.url} onChange={(e) => set("url", e.target.value)} className={inputCls()} placeholder="https://..." />
              {errors.url && <p className="text-xs text-red-600">{errors.url}</p>}
            </Field>
            {["blog_post", "newsletter"].includes(f.resourceType) && (
              <>
                <Field label="Published date" hint="Publication date of the article">
                  <input type="datetime-local" value={f.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} className={inputCls()} />
                </Field>
                <Field label="Author" hint="Full name or team, shown with the publication.">
                  <input value={f.author} onChange={(e) => set("author", e.target.value)} className={inputCls()} placeholder="e.g. Intercollegiate Psychedelics Network" />
                </Field>
              </>
            )}
          </div>
          <NavRow step={1} total={2} onBack={() => {}} onNext={() => { if (validate1()) setStep(2) }} onSubmit={() => {}} pending={pending} submitLabel="" />
        </>
      )}

      {step === 2 && (
        <>
          <StepBar step={2} total={2} title="Details" sub="All optional" />
          <div className="flex flex-col gap-4">
            <Field label="Summary" hint="1–2 sentences shown on resource cards in the member portal">
              <textarea value={f.summary} onChange={(e) => set("summary", e.target.value)} rows={2} className={inputCls()} placeholder="A brief description of this resource…" />
            </Field>
            {f.resourceType === "member_resource" && (
              <Field label="Benefit note" hint="Short discount or perk summary shown prominently (e.g. '20% off for IPN members')">
                <input value={f.benefitNote} onChange={(e) => set("benefitNote", e.target.value)} className={inputCls()} placeholder="20% off for IPN members" />
              </Field>
            )}
            <Field label="IPN recommendation" hint="Longer body text shown on the resource detail page. Why IPN recommends this.">
              <textarea value={f.detailBody} onChange={(e) => set("detailBody", e.target.value)} rows={3} className={inputCls()} placeholder="Why IPN recommends this resource and how members can benefit…" />
            </Field>
            <Field label="Image" hint="Uploaded at 1280×720 (16:9). Shown as the resource thumbnail.">
              <ImageUploadField value={f.imageUrl} onChange={(url) => set("imageUrl", url)} />
            </Field>
            <Field label="Slug" hint="Auto-generated from title if blank">
              <input value={f.slug} onChange={(e) => set("slug", e.target.value)} className={inputCls()} placeholder="auto-generated" />
            </Field>
          </div>
          <NavRow step={2} total={2} onBack={() => setStep(1)} onNext={() => {}} onSubmit={handleSubmit} pending={pending} submitLabel={`Publish ${typeLabel.toLowerCase()}`} />
        </>
      )}
    </>
  )
}

// ─── Conference form (4 steps) ────────────────────────────────────────────────

type ConferenceMeetupRow = {
  id?: string
  title: string
  imageUrl: string
  startsAt: string
  endsAt: string
  location: string
  description: string
  notificationMessage: string
  hasRegistration: boolean
  registrationUrl: string
  registrationProvider: string
}
type ConferenceDiscountRow = { id?: string; label: string; code: string; url: string; description: string; notificationMessage: string; howToApply: string; expiresAt: string }

type ConferenceFields = {
  name: string; organizer: string; category: ConferenceCategory
  coverImageUrl: string
  city: string; state: string; country: string; venue: string
  startsAt: string; endsAt: string; timezone: string
  websiteUrl: string; registrationUrl: string; whatsappUrl: string
  status: ConferenceStatus
  summary: string; description: string; slug: string
  meetups: ConferenceMeetupRow[]
  discounts: ConferenceDiscountRow[]
}

const CONFERENCE_DEFAULTS: ConferenceFields = {
  name: "", organizer: "", category: "Community",
  coverImageUrl: "",
  city: "", state: "", country: "", venue: "",
  startsAt: "", endsAt: "", timezone: "America/New_York",
  websiteUrl: "", registrationUrl: "", whatsappUrl: "",
  status: "published",
  summary: "", description: "", slug: "",
  meetups: [], discounts: [],
}

const CONFERENCE_CATEGORIES: ConferenceCategory[] = ["Academic", "Industry", "Community", "Harm Reduction"]

function conferencePreviewRecord(fields: ConferenceFields): ConferenceRecord | null {
  const timezone = fields.timezone || "America/New_York"
  const startsAt = toIsoInTimeZone(fields.startsAt, timezone)
  const endsAt = toIsoInTimeZone(fields.endsAt, timezone)
  if (!startsAt || !endsAt || !fields.name.trim()) return null

  return {
    id: "preview",
    slug: fields.slug.trim() || "conference-preview",
    name: fields.name.trim(),
    organizer: fields.organizer.trim() || null,
    category: fields.category,
    cover_image_url: fields.coverImageUrl.trim() || null,
    summary: fields.summary.trim() || null,
    description: fields.description.trim() || null,
    starts_at: startsAt,
    ends_at: endsAt,
    timezone,
    city: fields.city.trim() || null,
    state: fields.state.trim() || null,
    country: fields.country.trim() || null,
    venue: fields.venue.trim() || null,
    website_url: fields.websiteUrl.trim() || null,
    registration_url: fields.registrationUrl.trim() || null,
    whatsapp_url: fields.whatsappUrl.trim() || null,
    meetups: fields.meetups
      .filter((meetup) => meetup.title.trim())
      .map((meetup, index) => ({
        id: meetup.id ?? `preview-meetup-${index}`,
        title: meetup.title.trim(),
        type: "IPN Meetup",
        imageUrl: meetup.imageUrl.trim() || null,
        startsAt: toIsoInTimeZone(meetup.startsAt, timezone) ?? startsAt,
        endsAt: toIsoInTimeZone(meetup.endsAt, timezone),
        location: meetup.location.trim() || null,
        description: meetup.description.trim() || null,
        notificationMessage: meetup.notificationMessage.trim() || null,
        registrationUrl: meetup.hasRegistration ? meetup.registrationUrl.trim() || null : null,
        registrationProvider: meetup.hasRegistration ? meetup.registrationProvider.trim() || null : null,
      })),
    discounts: fields.discounts
      .filter((discount) => discount.label.trim())
      .map((discount, index) => ({
        id: discount.id ?? `preview-discount-${index}`,
        label: discount.label.trim(),
        code: discount.code.trim() || null,
        url: discount.url.trim() || null,
        description: discount.description.trim() || null,
        notificationMessage: discount.notificationMessage.trim() || null,
        howToApply: discount.howToApply.trim() || null,
        expiresAt: toIsoInTimeZone(discount.expiresAt, timezone),
      })),
    rsvp_count: 0,
    status: fields.status,
  }
}

function conferenceEmailPreviews(
  fields: ConferenceFields,
  initialStatus: ConferenceStatus | undefined,
) {
  if (fields.status !== "published") return []
  const conference = conferencePreviewRecord(fields)
  if (!conference) return []
  const buttonUrl = `https://members.intercollegiatepsychedelics.net/dashboard/conferences/${encodeURIComponent(conference.slug)}`

  if (initialStatus !== "published") {
    return [{
      id: "conference-announcement",
      label: "New conference announcement",
      content: buildNewConferenceEmailContent(conference, "Member", buttonUrl),
    }]
  }

  return [
    ...conference.meetups
      .filter((meetup) => meetup.id.startsWith("preview-meetup-"))
      .map((meetup) => ({
        id: `meetup:${meetup.id}`,
        label: `Meetup alert · ${meetup.title}`,
        content: buildConferenceMeetupEmailContent(conference, meetup, "Member", buttonUrl),
      })),
    ...conference.discounts
      .filter((discount) => discount.id.startsWith("preview-discount-"))
      .map((discount) => ({
        id: `discount:${discount.id}`,
        label: `Discount alert · ${discount.label}`,
        content: buildConferenceDiscountEmailContent(conference, discount, "Member", buttonUrl),
      })),
  ]
}

function configuredConferenceEmailPreviews(fields: ConferenceFields) {
  const conference = conferencePreviewRecord(fields)
  if (!conference) return []
  const buttonUrl = `https://members.intercollegiatepsychedelics.net/dashboard/conferences/${encodeURIComponent(conference.slug)}`

  return [
    ...conference.meetups.map((meetup) => ({
      id: `meetup:${meetup.id}`,
      label: `Meetup alert · ${meetup.title}`,
      content: buildConferenceMeetupEmailContent(conference, meetup, "Member", buttonUrl),
    })),
    ...conference.discounts.map((discount) => ({
      id: `discount:${discount.id}`,
      label: `Discount alert · ${discount.label}`,
      content: buildConferenceDiscountEmailContent(conference, discount, "Member", buttonUrl),
    })),
  ]
}

function ConferenceEmailPreview({ label, content }: { label: string; content: ConferenceEmailContent }) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#d9d0e8] bg-white shadow-sm">
      <div className="border-b border-[#e8e2f0] bg-[#f7f4fb] px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7559a3]">{label}</p>
        <p className="mt-1 text-sm font-semibold text-zinc-900">{content.subject}</p>
        <p className="mt-0.5 text-xs text-zinc-500">Preview text: {content.preview}</p>
      </div>
      <div className="space-y-4 px-4 py-5 text-sm leading-6 text-zinc-700 sm:px-6">
        {content.headline && <p className="text-base font-semibold text-zinc-900">{content.headline}</p>}
        <p>{content.greeting}</p>
        {content.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {content.details?.length ? (
          <dl className="space-y-2 border-y border-zinc-100 py-4">
            {content.details.map((detail) => (
              <div key={detail.label} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
                <dt className="font-semibold text-zinc-800">{detail.label}:</dt>
                <dd>{detail.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {content.afterDetails?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <span className="inline-flex min-h-11 items-center rounded-lg bg-[#5b3f8c] px-4 font-semibold text-white">
          {content.buttonLabel}
        </span>
        {content.closing?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <div>
          <p>Sincerely,</p>
          <p>The IPN Team</p>
        </div>
        <p className="border-t border-zinc-100 pt-4 text-xs leading-5 text-zinc-500">{content.receiptReason}</p>
      </div>
    </section>
  )
}

type ConferenceEmailPreviewEntry = ReturnType<typeof configuredConferenceEmailPreviews>[number]

function ConferenceEmailPreviewGroup({
  title,
  description,
  previews,
}: {
  title: string
  description: string
  previews: ConferenceEmailPreviewEntry[]
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="text-xs font-semibold text-zinc-800">{title}</p>
        <p className="mt-1 text-[11px] leading-5 text-zinc-500">{description}</p>
      </div>
      {previews.map((preview) => (
        <ConferenceEmailPreview key={preview.id} label={preview.label} content={preview.content} />
      ))}
    </section>
  )
}

type PreviewChannel = "portal" | "email"
type PortalPreviewSurface = "card" | "details"
type PortalPreviewViewport = "mobile" | "desktop"

function PreviewToggle<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-zinc-200 bg-white p-1 shadow-sm">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`min-h-9 rounded-md px-3 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-ipn/25 ${
            value === option.value ? "bg-ipn text-white shadow-sm" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function MemberPortalFrame({
  path,
  viewport,
  children,
}: {
  path: string
  viewport: PortalPreviewViewport
  children: React.ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-xl shadow-zinc-300/40">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 text-white">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          <span className="h-2 w-2 rounded-full bg-amber-300" />
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        <span className="min-w-0 truncate rounded-md bg-white/10 px-3 py-1 font-mono text-[10px] text-zinc-300">{path}</span>
      </div>
      <div className="overflow-x-auto bg-zinc-100 p-3 sm:p-5">
        <div className={`mx-auto transition-[max-width] duration-200 ${viewport === "mobile" ? "max-w-[22rem]" : "max-w-4xl"}`}>
          {children}
        </div>
      </div>
    </div>
  )
}

function ConferencePreviewWorkspace({
  conference,
  queuedEmailPreviews,
  configuredEmailPreviews,
  status,
}: {
  conference: ConferenceRecord | null
  queuedEmailPreviews: ReturnType<typeof conferenceEmailPreviews>
  configuredEmailPreviews: ReturnType<typeof configuredConferenceEmailPreviews>
  status: ConferenceStatus
}) {
  const [channel, setChannel] = useState<PreviewChannel>("portal")
  const [surface, setSurface] = useState<PortalPreviewSurface>("card")
  const [viewport, setViewport] = useState<PortalPreviewViewport>("desktop")
  const queuedEmailIds = new Set(queuedEmailPreviews.map((preview) => preview.id))
  const reviewOnlyEmailPreviews = configuredEmailPreviews.filter((preview) => !queuedEmailIds.has(preview.id))

  return (
    <section className="flex flex-col gap-4 border-t border-zinc-200 pt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-zinc-800">Preview</p>
          <p className="mt-1 text-[11px] leading-5 text-zinc-500">Review the member-facing portal and email experience before publishing.</p>
        </div>
        <PreviewToggle
          value={channel}
          onChange={setChannel}
          label="Preview channel"
          options={[{ value: "portal", label: "Member portal" }, { value: "email", label: "Member email" }]}
        />
      </div>

      {channel === "portal" ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <PreviewToggle
              value={surface}
              onChange={setSurface}
              label="Portal preview surface"
              options={[{ value: "card", label: "Conference card" }, { value: "details", label: "Detail page" }]}
            />
            <PreviewToggle
              value={viewport}
              onChange={setViewport}
              label="Portal preview viewport"
              options={[{ value: "mobile", label: "Mobile" }, { value: "desktop", label: "Desktop" }]}
            />
          </div>
          {conference ? (
            <MemberPortalFrame path={`/dashboard/conferences/${conference.slug}`} viewport={viewport}>
              {surface === "card" ? (
                <div className={viewport === "mobile" ? "mx-auto" : "mx-auto max-w-md"}>
                  <ConferenceCard conference={conference} preview compact={viewport === "mobile"} />
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  <ConferenceDetailOverview conference={conference} preview compact={viewport === "mobile"} />
                  <ConferenceInteractivePreview
                    meetups={conference.meetups}
                    timezone={conference.timezone}
                    compact={viewport === "mobile"}
                  />
                </div>
              )}
            </MemberPortalFrame>
          ) : (
            <p className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 text-xs text-zinc-500">Add a conference name and valid dates to see the portal preview.</p>
          )}
          <p className="text-[11px] leading-5 text-zinc-400">Preview links, RSVP buttons, and attendee controls are inactive.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {status !== "published" ? (
            <p className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 text-xs text-zinc-500">No member email will be queued while this conference is {status}. You can still review configured meetup and discount messages below.</p>
          ) : queuedEmailPreviews.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 text-xs text-zinc-500">Saving these edits will not queue a new member email. Existing meetup and discount messages are previewed below for review.</p>
          ) : null}
          {queuedEmailPreviews.length > 0 && (
            <ConferenceEmailPreviewGroup
              title="Emails queued by this save"
              description="These are the messages members will receive after you publish this change."
              previews={queuedEmailPreviews}
            />
          )}
          {reviewOnlyEmailPreviews.length > 0 && (
            <ConferenceEmailPreviewGroup
              title="Configured message previews"
              description="These show the current copy for saved meetups and discounts. Editing a saved item does not send its alert again."
              previews={reviewOnlyEmailPreviews}
            />
          )}
          {queuedEmailPreviews.length === 0 && reviewOnlyEmailPreviews.length === 0 && (
            <p className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 text-xs text-zinc-500">Add a meetup or discount to preview its member alert.</p>
          )}
        </div>
      )}
    </section>
  )
}

function ConferencePublishConfirmation({
  conferenceName,
  emailPreviews,
  isUpdate,
  onBack,
  onConfirm,
}: {
  conferenceName: string
  emailPreviews: ReturnType<typeof conferenceEmailPreviews>
  isUpdate: boolean
  onBack: () => void
  onConfirm: () => void
}) {
  const backButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const sendsEmail = emailPreviews.length > 0

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    backButtonRef.current?.focus()

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onBack()
      if (event.key !== "Tab") return
      const buttons = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])
      const first = buttons[0]
      const last = buttons.at(-1)
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("keydown", closeOnEscape)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [onBack])

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-zinc-950/55 px-0 sm:items-center sm:px-4"
      onClick={onBack}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="conference-publish-title"
        aria-describedby="conference-publish-description"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`border-b px-5 py-5 sm:px-6 ${sendsEmail ? "border-amber-200 bg-amber-50" : "border-zinc-200 bg-zinc-50"}`}>
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg ${sendsEmail ? "bg-amber-100 text-amber-700" : "bg-ipn/10 text-ipn"}`} aria-hidden="true">
              {sendsEmail ? "!" : "✓"}
            </span>
            <div>
              <h2 id="conference-publish-title" className="text-lg font-semibold text-zinc-900">
                {sendsEmail
                  ? `Review member email before ${isUpdate ? "saving" : "publishing"}`
                  : isUpdate
                    ? "Save conference changes?"
                    : "Publish conference?"}
              </h2>
              <p id="conference-publish-description" className="mt-1 text-sm leading-6 text-zinc-600">
                {sendsEmail
                  ? `${isUpdate ? "Saving" : "Publishing"} ${conferenceName} will queue ${emailPreviews.length} member email${emailPreviews.length === 1 ? "" : "s"}. New conferences and newly added IPN meetups or member discounts trigger these alerts. Review the complete content below before confirming.`
                  : isUpdate
                    ? `Saving ${conferenceName} will update the member portal. This save will not queue a member email.`
                    : `Publishing ${conferenceName} will update the member portal. This save will not queue a member email.`}
              </p>
            </div>
          </div>
        </div>

        {sendsEmail && (
          <div className="flex-1 space-y-4 overflow-y-auto bg-zinc-50 px-4 py-5 sm:px-6">
            {emailPreviews.map((preview) => (
              <ConferenceEmailPreview key={preview.id} label={preview.label} content={preview.content} />
            ))}
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            ref={backButtonRef}
            type="button"
            onClick={onBack}
            className="min-h-11 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-ipn/25"
          >
            Back to editing
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-11 rounded-lg bg-ipn px-5 py-2 text-sm font-semibold text-white transition hover:bg-ipn/90 focus:outline-none focus:ring-2 focus:ring-ipn/30 focus:ring-offset-2"
          >
            {isUpdate ? "Confirm & save changes" : sendsEmail ? "Confirm & publish" : "Publish conference"}
          </button>
        </div>
      </section>
    </div>
  )
}

function ConferenceForm({ initial, onSubmit, pending }: {
  initial?: Partial<ConferenceFields>
  onSubmit: (p: Omit<AdminConferencePayload, "id">) => void
  pending: boolean
}) {
  const [step, setStep] = useState(1)
  const [f, setF] = useState<ConferenceFields>({ ...CONFERENCE_DEFAULTS, ...initial })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [publishConfirmation, setPublishConfirmation] = useState<{
    payload: Omit<AdminConferencePayload, "id">
    emailPreviews: ReturnType<typeof conferenceEmailPreviews>
  } | null>(null)
  const publishFields = { ...f, status: "published" as const }
  const queuedEmailPreviews = conferenceEmailPreviews(publishFields, initial?.status)
  const configuredEmailPreviews = configuredConferenceEmailPreviews(f)
  const portalPreview = conferencePreviewRecord(f)
  const isPublishedConference = initial?.status === "published"

  function set<K extends keyof ConferenceFields>(key: K, value: ConferenceFields[K]) {
    setF((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { const e = { ...prev }; delete e[key as string]; return e })
  }

  function validate1() {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = "Required"
    if (!f.startsAt) e.startsAt = "Required"
    if (!f.endsAt) e.endsAt = "Required"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit(status: Extract<ConferenceStatus, "draft" | "published">) {
    const incompleteMeetup = f.meetups.find((meetup) => meetup.title.trim() && (!meetup.startsAt || !meetup.endsAt))
    if (incompleteMeetup) {
      setErrors((current) => ({ ...current, meetups: "Every meetup needs a start and end date and time." }))
      return
    }
    const reversedMeetup = f.meetups.find((meetup) => meetup.title.trim() && meetup.endsAt <= meetup.startsAt)
    if (reversedMeetup) {
      setErrors((current) => ({ ...current, meetups: "Each meetup end time must be after its start time." }))
      return
    }

    const meetups: AdminConferenceMeetupInput[] = f.meetups
      .filter((m) => m.title.trim())
      .map((m) => ({
        id: m.id,
        title: m.title.trim(),
        imageUrl: m.imageUrl.trim() || undefined,
        startsAt: m.startsAt,
        endsAt: m.endsAt || undefined,
        location: m.location.trim() || undefined,
        description: m.description.trim() || undefined,
        notificationMessage: m.notificationMessage.trim() || undefined,
        registrationUrl: m.hasRegistration ? m.registrationUrl.trim() || undefined : undefined,
        registrationProvider: m.hasRegistration ? m.registrationProvider.trim() || undefined : undefined,
      }))
    const discounts: AdminConferenceDiscountInput[] = f.discounts
      .filter((d) => d.label.trim())
      .map((d) => ({
        id: d.id,
        label: d.label.trim(),
        code: d.code.trim() || undefined,
        url: d.url.trim() || undefined,
        description: d.description.trim() || undefined,
        notificationMessage: d.notificationMessage.trim() || undefined,
        howToApply: d.howToApply.trim() || undefined,
        expiresAt: d.expiresAt || undefined,
      }))

    const payload: Omit<AdminConferencePayload, "id"> = {
      slug: f.slug || undefined,
      name: f.name,
      organizer: f.organizer || undefined,
      category: f.category,
      coverImageUrl: f.coverImageUrl || undefined,
      summary: f.summary || undefined,
      description: f.description || undefined,
      startsAt: f.startsAt,
      endsAt: f.endsAt,
      timezone: f.timezone || "America/New_York",
      city: f.city || undefined,
      state: f.state || undefined,
      country: f.country || undefined,
      venue: f.venue || undefined,
      websiteUrl: f.websiteUrl || undefined,
      registrationUrl: f.registrationUrl || undefined,
      whatsappUrl: f.whatsappUrl || undefined,
      status,
      meetups,
      discounts,
    }
    if (status === "draft") {
      onSubmit(payload)
      return
    }
    setPublishConfirmation({ payload, emailPreviews: queuedEmailPreviews })
  }

  const closePublishConfirmation = useCallback(() => setPublishConfirmation(null), [])

  function confirmPublish() {
    if (!publishConfirmation) return
    onSubmit(publishConfirmation.payload)
    setPublishConfirmation(null)
  }

  return (
    <>
      {step === 1 && (
        <>
          <StepBar step={1} total={4} title="Basics" sub="Name, category, and where/when it happens" />
          <div className="flex flex-col gap-4">
            <Field label="Conference name" required>
              <input value={f.name} onChange={(e) => set("name", e.target.value)} className={inputCls()} placeholder="e.g. Horizons: Perspectives on Psychedelics" />
              {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
            </Field>
            <Field label="Organizer" hint="Optional">
              <input value={f.organizer} onChange={(e) => set("organizer", e.target.value)} className={inputCls()} />
            </Field>
            <Field label="Category">
              <select value={f.category} onChange={(e) => set("category", e.target.value as ConferenceCategory)} className={`cursor-pointer ${inputCls()}`}>
                {CONFERENCE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="City" hint="Optional">
                <input value={f.city} onChange={(e) => set("city", e.target.value)} className={inputCls()} />
              </Field>
              <Field label="State" hint="Optional">
                <input value={f.state} onChange={(e) => set("state", e.target.value)} className={inputCls()} />
              </Field>
              <Field label="Country" hint="Optional">
                <input value={f.country} onChange={(e) => set("country", e.target.value)} className={inputCls()} />
              </Field>
            </div>
            <Field label="Venue" hint="Optional">
              <input value={f.venue} onChange={(e) => set("venue", e.target.value)} className={inputCls()} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start date & time" required>
                <input type="datetime-local" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputCls()} />
                {errors.startsAt && <p className="text-xs text-red-600">{errors.startsAt}</p>}
              </Field>
              <Field label="End date & time" required>
                <input type="datetime-local" value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={inputCls()} />
                {errors.endsAt && <p className="text-xs text-red-600">{errors.endsAt}</p>}
              </Field>
            </div>
            <Field label="Timezone" hint="Pick the conference's local timezone">
              <input
                list="conference-timezones"
                value={f.timezone}
                onChange={(e) => set("timezone", e.target.value)}
                className={inputCls()}
                placeholder="America/New_York"
              />
              <datalist id="conference-timezones">
                {EVENT_TIMEZONES.map((timezone) => <option key={timezone} value={timezone} />)}
              </datalist>
            </Field>
          </div>
          <NavRow step={1} total={4} onBack={() => {}} onNext={() => { if (validate1()) setStep(2) }} onSubmit={() => {}} pending={pending} submitLabel="" />
        </>
      )}

      {step === 2 && (
        <>
          <StepBar step={2} total={4} title="Links" />
          <div className="flex flex-col gap-4">
            <Field label="Conference website" hint="Optional">
              <input value={f.websiteUrl} onChange={(e) => set("websiteUrl", e.target.value)} className={inputCls()} placeholder="https://..." />
            </Field>
            <Field label="Registration URL" hint="Optional — external ticket/registration page">
              <input value={f.registrationUrl} onChange={(e) => set("registrationUrl", e.target.value)} className={inputCls()} placeholder="https://..." />
            </Field>
            <Field label="WhatsApp chat invite URL" hint="Optional — conference-specific member chat">
              <input value={f.whatsappUrl} onChange={(e) => set("whatsappUrl", e.target.value)} className={inputCls()} placeholder="https://chat.whatsapp.com/..." />
            </Field>
          </div>
          <NavRow step={2} total={4} onBack={() => setStep(1)} onNext={() => setStep(3)} onSubmit={() => {}} pending={pending} submitLabel="" />
        </>
      )}

      {step === 3 && (
        <>
          <StepBar step={3} total={4} title="Details" sub="Shown on the conference detail page" />
          <div className="flex flex-col gap-4">
            <Field label="Cover photo" hint="16:9 landscape image. 1280 × 720 px recommended; keep important content away from the edges.">
              <ImageUploadField value={f.coverImageUrl} onChange={(url) => set("coverImageUrl", url)} />
            </Field>
            <Field label="Summary" hint="1–2 sentences shown on the conference card">
              <textarea value={f.summary} onChange={(e) => set("summary", e.target.value)} rows={2} className={inputCls()} />
            </Field>
            <Field label="Description" hint="Full text shown on the detail page. Supports multiple paragraphs.">
              <textarea value={f.description} onChange={(e) => set("description", e.target.value)} rows={5} className={inputCls()} />
            </Field>
            <Field label="Slug" hint="URL path for this conference, auto-generated from the name if left blank">
              <input value={f.slug} onChange={(e) => set("slug", e.target.value)} className={inputCls()} placeholder="auto-generated" />
            </Field>
          </div>
          <NavRow step={3} total={4} onBack={() => setStep(2)} onNext={() => setStep(4)} onSubmit={() => {}} pending={pending} submitLabel="" />
        </>
      )}

      {step === 4 && (
        <>
          <StepBar step={4} total={4} title="Meetups & discounts" sub="All optional" />
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-zinc-600">IPN meetups</p>
              <p className="text-[11px] text-zinc-400">On-site IPN gatherings during this conference</p>
              {errors.meetups && <p className="text-xs text-red-600">{errors.meetups}</p>}
              {f.meetups.map((meetup, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <Field label="Meetup title">
                      <input value={meetup.title} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], title: e.target.value }; set("meetups", next) }} placeholder="e.g. IPN member happy hour" className={inputCls()} />
                    </Field>
                    <button type="button" onClick={() => set("meetups", f.meetups.filter((_, j) => j !== i))} className="min-h-11 cursor-pointer self-end rounded-lg border border-zinc-200 px-3 text-zinc-400 transition hover:border-red-200 hover:text-red-500">✕</button>
                  </div>
                  <Field label="Meetup cover photo" hint="Optional 16:9 image shown above the meetup details. The standard IPN meetup artwork is used when blank.">
                    <ImageUploadField value={meetup.imageUrl} onChange={(url) => { const next = [...f.meetups]; next[i] = { ...next[i], imageUrl: url }; set("meetups", next) }} />
                  </Field>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Field label="Start date & time" required>
                      <input type="datetime-local" required value={meetup.startsAt} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], startsAt: e.target.value }; set("meetups", next) }} className={inputCls()} />
                    </Field>
                    <Field label="End date & time" required>
                      <input type="datetime-local" required value={meetup.endsAt} min={meetup.startsAt || undefined} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], endsAt: e.target.value }; set("meetups", next) }} className={inputCls()} />
                    </Field>
                  </div>
                  <Field label="Location" hint="Optional">
                    <input value={meetup.location} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], location: e.target.value }; set("meetups", next) }} placeholder="e.g. Hotel poolside bar" className={inputCls()} />
                  </Field>
                  <Field label="Description" hint="Optional. Shown on the member portal.">
                    <input value={meetup.description} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], description: e.target.value }; set("meetups", next) }} className={inputCls()} />
                  </Field>
                  <Field label="Email message" hint="Optional. Written only for the member alert; if blank, the description above is used.">
                    <textarea value={meetup.notificationMessage} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], notificationMessage: e.target.value }; set("meetups", next) }} rows={3} placeholder="Join fellow IPN members for a casual meetup during the conference. Look for the purple lanyard." className={inputCls()} />
                  </Field>
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 bg-white p-3.5 transition hover:border-zinc-300">
                    <input type="checkbox" checked={meetup.hasRegistration} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], hasRegistration: e.target.checked }; set("meetups", next) }} className="mt-0.5 h-4 w-4 cursor-pointer flex-shrink-0" />
                    <span className="text-sm text-zinc-700">This meetup uses external registration</span>
                  </label>
                  {meetup.hasRegistration && (
                    <div className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
                      <Field label="Registration URL" hint="Partiful, Eventbrite, Lu.ma, or another public registration page">
                        <input value={meetup.registrationUrl} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], registrationUrl: e.target.value }; set("meetups", next) }} className={inputCls()} placeholder="https://partiful.com/e/..." />
                      </Field>
                      <Field label="Provider">
                        <select value={meetup.registrationProvider} onChange={(e) => { const next = [...f.meetups]; next[i] = { ...next[i], registrationProvider: e.target.value }; set("meetups", next) }} className={`cursor-pointer ${inputCls()}`}>
                          {EXTERNAL_REGISTRATION_PROVIDERS.map((provider) => <option key={provider}>{provider}</option>)}
                        </select>
                      </Field>
                    </div>
                  )}
                </div>
              ))}
              <p className="text-[11px] text-zinc-400">Meetups use portal RSVP by default. Add an external link when registration is managed on another platform.</p>
              <button type="button" onClick={() => set("meetups", [...f.meetups, { title: "", imageUrl: "", startsAt: "", endsAt: "", location: "", description: "", notificationMessage: "", hasRegistration: false, registrationUrl: "", registrationProvider: "Partiful" }])} className="min-h-11 cursor-pointer rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 transition hover:border-ipn hover:text-ipn sm:self-start">
                + Add meetup
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-zinc-600">Member discounts</p>
              <p className="text-[11px] text-zinc-400">Discount codes or links for IPN members</p>
              {f.discounts.map((discount, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,8rem)_auto]">
                    <input value={discount.label} onChange={(e) => { const next = [...f.discounts]; next[i] = { ...next[i], label: e.target.value }; set("discounts", next) }} placeholder="Discount label" className={inputCls()} />
                    <input value={discount.code} onChange={(e) => { const next = [...f.discounts]; next[i] = { ...next[i], code: e.target.value }; set("discounts", next) }} placeholder="Code (optional)" className={inputCls()} />
                    <button type="button" onClick={() => set("discounts", f.discounts.filter((_, j) => j !== i))} className="min-h-11 cursor-pointer rounded-lg border border-zinc-200 px-3 text-zinc-400 transition hover:border-red-200 hover:text-red-500">✕</button>
                  </div>
                  <input value={discount.url} onChange={(e) => { const next = [...f.discounts]; next[i] = { ...next[i], url: e.target.value }; set("discounts", next) }} placeholder="URL (optional)" className={inputCls()} />
                  <input value={discount.description} onChange={(e) => { const next = [...f.discounts]; next[i] = { ...next[i], description: e.target.value }; set("discounts", next) }} placeholder="Description (optional)" className={inputCls()} />
                  <Field label="Email message" hint="Optional. Written only for the member alert; if blank, the description above is used.">
                    <textarea value={discount.notificationMessage} onChange={(e) => { const next = [...f.discounts]; next[i] = { ...next[i], notificationMessage: e.target.value }; set("discounts", next) }} rows={3} placeholder="IPN members can now save on conference registration. Use the member code before the deadline." className={inputCls()} />
                  </Field>
                  <input value={discount.howToApply} onChange={(e) => { const next = [...f.discounts]; next[i] = { ...next[i], howToApply: e.target.value }; set("discounts", next) }} placeholder="How to apply (e.g. 'Enter code at checkout')" className={inputCls()} />
                  <Field label="Expires" hint="Optional">
                    <input type="datetime-local" value={discount.expiresAt} onChange={(e) => { const next = [...f.discounts]; next[i] = { ...next[i], expiresAt: e.target.value }; set("discounts", next) }} className={inputCls()} />
                  </Field>
                </div>
              ))}
              <button type="button" onClick={() => set("discounts", [...f.discounts, { label: "", code: "", url: "", description: "", notificationMessage: "", howToApply: "", expiresAt: "" }])} className="min-h-11 cursor-pointer rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 transition hover:border-ipn hover:text-ipn sm:self-start">
                + Add discount
              </button>
            </div>

            <ConferencePreviewWorkspace
              conference={portalPreview}
              queuedEmailPreviews={queuedEmailPreviews}
              configuredEmailPreviews={configuredEmailPreviews}
              status="published"
            />
          </div>
          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-zinc-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={() => setStep(3)} className="min-h-11 w-full cursor-pointer rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-800 sm:w-auto sm:border-transparent">
              ← Back
            </button>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              {!isPublishedConference && (
                <button
                  type="button"
                  onClick={() => handleSubmit("draft")}
                  disabled={pending}
                  className="min-h-11 w-full cursor-pointer rounded-lg border border-ipn/30 bg-white px-5 py-2 text-sm font-medium text-ipn transition hover:bg-ipn/5 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {pending ? "Saving…" : "Save draft"}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSubmit("published")}
                disabled={pending}
                className="min-h-11 w-full cursor-pointer rounded-lg bg-ipn px-5 py-2 text-sm font-medium text-white transition hover:bg-ipn/90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {pending ? "Saving…" : isPublishedConference ? "Save changes" : "Publish conference"}
              </button>
            </div>
          </div>
        </>
      )}
      {publishConfirmation && (
        <ConferencePublishConfirmation
          conferenceName={f.name.trim() || "this conference"}
          emailPreviews={publishConfirmation.emailPreviews}
          isUpdate={isPublishedConference}
          onBack={closePublishConfirmation}
          onConfirm={confirmPublish}
        />
      )}
    </>
  )
}

// ─── Past conference form (1 step) ─────────────────────────────────────────────

type PastConferenceFields = {
  name: string
  organizer: string
  category: string
  coverImageUrl: string
  startsAt: string
  endsAt: string
  city: string
  state: string
  country: string
  summary: string
  driveFolderUrl: string
}

const PAST_CONFERENCE_DEFAULTS: PastConferenceFields = {
  name: "", organizer: "", category: "",
  coverImageUrl: "",
  startsAt: "", endsAt: "", city: "", state: "", country: "",
  summary: "", driveFolderUrl: "",
}

function pastConferencePreviewRecord(fields: PastConferenceFields): PastConferenceRecord | null {
  if (!fields.name.trim()) return null
  return {
    id: "preview",
    name: fields.name.trim(),
    organizer: fields.organizer.trim() || null,
    category: fields.category.trim() || null,
    cover_image_url: fields.coverImageUrl.trim() || null,
    starts_at: fields.startsAt || null,
    ends_at: fields.endsAt || null,
    city: fields.city.trim() || null,
    state: fields.state.trim() || null,
    country: fields.country.trim() || null,
    summary: fields.summary.trim() || null,
    drive_folder_url: fields.driveFolderUrl.trim() || null,
  }
}

function PastConferencePreview({ conference }: { conference: PastConferenceRecord | null }) {
  const [viewport, setViewport] = useState<PortalPreviewViewport>("desktop")
  return (
    <section className="flex flex-col gap-4 border-t border-zinc-200 pt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-zinc-800">Member portal preview</p>
          <p className="mt-1 text-[11px] leading-5 text-zinc-500">This is the past-conference card members will see.</p>
        </div>
        <PreviewToggle
          value={viewport}
          onChange={setViewport}
          label="Past conference preview viewport"
          options={[{ value: "mobile", label: "Mobile" }, { value: "desktop", label: "Desktop" }]}
        />
      </div>
      {conference ? (
        <MemberPortalFrame path="/dashboard/conferences?tab=past" viewport={viewport}>
          <div className={viewport === "mobile" ? "mx-auto" : "mx-auto max-w-md"}>
            <PastConferenceCard conference={conference} preview compact={viewport === "mobile"} />
          </div>
        </MemberPortalFrame>
      ) : (
        <p className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 text-xs text-zinc-500">Add a conference name to see the member portal preview.</p>
      )}
    </section>
  )
}

function PastConferenceForm({ initial, onSubmit, pending }: {
  initial?: Partial<PastConferenceFields>
  onSubmit: (p: Omit<AdminPastConferencePayload, "id">) => void
  pending: boolean
}) {
  const [f, setF] = useState<PastConferenceFields>({ ...PAST_CONFERENCE_DEFAULTS, ...initial })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const portalPreview = pastConferencePreviewRecord(f)

  function set<K extends keyof PastConferenceFields>(key: K, value: PastConferenceFields[K]) {
    setF((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { const e = { ...prev }; delete e[key as string]; return e })
  }

  function handleSubmit() {
    if (!f.name.trim()) {
      setErrors({ name: "Required" })
      return
    }

    onSubmit({
      name: f.name,
      organizer: f.organizer || undefined,
      category: f.category || undefined,
      coverImageUrl: f.coverImageUrl || undefined,
      startsAt: f.startsAt || undefined,
      endsAt: f.endsAt || undefined,
      city: f.city || undefined,
      state: f.state || undefined,
      country: f.country || undefined,
      summary: f.summary || undefined,
      driveFolderUrl: f.driveFolderUrl || undefined,
    })
  }

  return (
    <>
      <StepBar step={1} total={1} title="Past conference" sub="Highlights and photos from a conference IPN has already attended" />
      <div className="flex flex-col gap-4">
        <Field label="Conference name" required>
          <input value={f.name} onChange={(e) => set("name", e.target.value)} className={inputCls()} placeholder="Psychedelic Science 2025" />
          {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Organizer" hint="Optional">
            <input value={f.organizer} onChange={(e) => set("organizer", e.target.value)} className={inputCls()} />
          </Field>
          <Field label="Category" hint="Optional — e.g. Academic, Industry, Community">
            <input value={f.category} onChange={(e) => set("category", e.target.value)} className={inputCls()} />
          </Field>
        </div>
        <Field label="Cover photo" hint="16:9 landscape image. 1280 × 720 px recommended; keep important content away from the edges.">
          <ImageUploadField value={f.coverImageUrl} onChange={(url) => set("coverImageUrl", url)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start date" hint="Optional">
            <input type="date" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputCls()} />
          </Field>
          <Field label="End date" hint="Optional">
            <input type="date" value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={inputCls()} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="City" hint="Optional">
            <input value={f.city} onChange={(e) => set("city", e.target.value)} className={inputCls()} />
          </Field>
          <Field label="State" hint="Optional">
            <input value={f.state} onChange={(e) => set("state", e.target.value)} className={inputCls()} />
          </Field>
          <Field label="Country" hint="Optional">
            <input value={f.country} onChange={(e) => set("country", e.target.value)} className={inputCls()} />
          </Field>
        </div>
        <Field label="Summary" hint="1–2 sentences shown on the card">
          <textarea value={f.summary} onChange={(e) => set("summary", e.target.value)} rows={2} className={inputCls()} />
        </Field>
        <Field label="Google Drive folder URL" hint="Shown as a &quot;View & share photos&quot; button — leave blank to show &quot;Photos coming soon&quot;">
          <input value={f.driveFolderUrl} onChange={(e) => set("driveFolderUrl", e.target.value)} className={inputCls()} placeholder="https://drive.google.com/..." />
        </Field>
        <PastConferencePreview conference={portalPreview} />
      </div>
      <NavRow step={1} total={1} onBack={() => {}} onNext={() => {}} onSubmit={handleSubmit} pending={pending} submitLabel="Save past conference" />
    </>
  )
}

// ─── DB record → form fields ──────────────────────────────────────────────────

function isoToLocal(
  iso: string | null | undefined,
  timezone = "America/New_York",
): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date)
    const values = Object.fromEntries(
      parts
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, part.value]),
    )

    return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`
  } catch {
    return iso.slice(0, 16)
  }
}

function eventToFields(e: AdminEventSummary): EventFields {
  const sr = e.speaker_resources
  const timezone = e.timezone ?? "America/New_York"
  return {
    title: e.title ?? "", eventType: e.event_type ?? "IPN Labs",
    startsAt: isoToLocal(e.starts_at, timezone), endsAt: isoToLocal(e.ends_at, timezone),
    timezone,
    joinUrl: e.join_url ?? "", locationLabel: e.location_label ?? "Online",
    whatsappChatUrl: e.chat_platform === "whatsapp" ? e.chat_external_url ?? "" : "",
    locationDetails: e.location_details ?? "",
    hasRegistration: !!(e.registration_url || (e.status === "draft" && e.registration_provider)),
    registrationUrl: e.registration_url ?? "",
    registrationProvider: e.registration_provider ?? "Eventbrite",
    externalEventId: e.external_event_id ?? "",
    requiresVerifiedTicket: e.requires_verified_ticket ?? false,
    registrationReminderEnabled: e.registration_reminder_enabled ?? true,
    guestRsvpEnabled: e.guest_rsvp_enabled ?? false,
    summary: e.summary ?? "", description: e.description ?? "",
    speakers: e.speakers ?? "", imageUrl: e.thumbnail_url ?? "", slug: e.slug ?? "",
    speakerLinks: (sr?.speakerLinks ?? []).map((l) => ({ label: l.label ?? "", url: l.url ?? "", linkType: l.type ?? "website" })),
    papers: (sr?.papers ?? []).map((p) => ({ title: p.title ?? "", url: p.url ?? "", citation: p.citation ?? "", note: p.note ?? "" })),
    eventMaterials: (sr?.resources ?? []).map((r) => ({ title: r.title ?? "", url: r.url ?? "", source: r.source ?? "", note: r.note ?? "" })),
  }
}

function recordingToFields(e: AdminEventSummary): RecordingFields {
  const timezone = e.timezone ?? "America/New_York"
  return {
    title: e.title ?? "", url: e.recording_url ?? "",
    publishedAt: isoToLocal(e.recording_published_at ?? e.starts_at, timezone),
    recordingCategory: e.recording_category ?? "Participant Talk",
    summary: e.summary ?? "", description: e.description ?? "",
    imageUrl: e.thumbnail_url ?? "", slug: e.slug ?? "",
  }
}

function recordingTimestamp(event: AdminEventSummary) {
  return new Date(event.recording_published_at ?? event.starts_at).getTime()
}

function resourceToFields(r: AdminResourceSummary): ResourceFields {
  const resourceType: ResourceFields["resourceType"] =
    r.resource_type === "blog_post" ? "blog_post"
    : r.resource_type === "newsletter" ? "newsletter"
    : r.resource_type === "partner" ? "partner"
    : "member_resource"
  return {
    resourceType, title: r.title ?? "", url: r.url ?? "",
    publishedAt: isoToLocal(r.published_at), category: r.category ?? "",
    author: r.author ?? "", summary: r.description ?? "",
    detailBody: r.detail_body ?? "", benefitNote: r.benefit_note ?? "",
    imageUrl: r.image_url ?? "", slug: r.slug ?? "",
  }
}

function conferenceToFields(c: ConferenceRecord): ConferenceFields {
  const timezone = c.timezone ?? "America/New_York"
  return {
    name: c.name, organizer: c.organizer ?? "", category: c.category,
    coverImageUrl: c.cover_image_url ?? "",
    city: c.city ?? "", state: c.state ?? "", country: c.country ?? "", venue: c.venue ?? "",
    startsAt: isoToLocal(c.starts_at, timezone), endsAt: isoToLocal(c.ends_at, timezone), timezone,
    websiteUrl: c.website_url ?? "", registrationUrl: c.registration_url ?? "", whatsappUrl: c.whatsapp_url ?? "",
    status: c.status,
    summary: c.summary ?? "", description: c.description ?? "", slug: c.slug,
    meetups: c.meetups.map((m) => ({
      id: m.id, title: m.title, imageUrl: m.imageUrl ?? "", startsAt: isoToLocal(m.startsAt, timezone),
      endsAt: m.endsAt ? isoToLocal(m.endsAt, timezone) : "",
      location: m.location ?? "", description: m.description ?? "",
      notificationMessage: m.notificationMessage ?? "",
      hasRegistration: Boolean(m.registrationUrl),
      registrationUrl: m.registrationUrl ?? "",
      registrationProvider: m.registrationProvider ?? "Partiful",
    })),
    discounts: c.discounts.map((d) => ({
      id: d.id, label: d.label, code: d.code ?? "", url: d.url ?? "",
      description: d.description ?? "", notificationMessage: d.notificationMessage ?? "",
      howToApply: d.howToApply ?? "",
      expiresAt: d.expiresAt ? isoToLocal(d.expiresAt, timezone) : "",
    })),
  }
}

function pastConferenceToFields(c: PastConferenceRecord): PastConferenceFields {
  return {
    name: c.name, organizer: c.organizer ?? "", category: c.category ?? "",
    coverImageUrl: c.cover_image_url ?? "",
    startsAt: c.starts_at ?? "", endsAt: c.ends_at ?? "",
    city: c.city ?? "", state: c.state ?? "", country: c.country ?? "",
    summary: c.summary ?? "", driveFolderUrl: c.drive_folder_url ?? "",
  }
}

// ─── Awaiting-recording row ───────────────────────────────────────────────────

function PromoteRow({
  event,
  onPromote,
  onDelete,
  promoting,
}: {
  event: AdminEventSummary
  onPromote: (id: string, url: string) => void
  onDelete: () => void
  promoting: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const [url, setUrl] = useState("")
  const [confirming, setConfirming] = useState(false)

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  }

  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-900">{event.title}</p>
          <p className="truncate text-xs text-zinc-400">{event.event_type} · {formatDate(event.starts_at)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0 sm:justify-end">
          <button
            type="button"
            onClick={() => { setExpanded((v) => !v); setConfirming(false) }}
            className="min-h-11 cursor-pointer rounded-md border border-ipn/30 bg-ipn/5 px-3 py-2 text-xs font-medium text-ipn transition hover:bg-ipn/10"
          >
            {expanded ? "Cancel" : "Add recording"}
          </button>
          {confirming ? (
            <>
              <button
                type="button"
                onClick={() => { onDelete(); setConfirming(false) }}
                className="min-h-11 cursor-pointer rounded-md border border-ipn bg-ipn px-3 py-2 text-xs font-medium text-white transition hover:bg-ipn/90"
              >
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="min-h-11 cursor-pointer rounded-md px-3 py-2 text-xs text-zinc-400 transition hover:text-zinc-600"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
            className="min-h-11 cursor-pointer rounded-md border border-zinc-200 px-3 py-2 text-xs text-zinc-400 transition hover:border-ipn/30 hover:bg-ipn/5 hover:text-ipn"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3 flex flex-col gap-2 border-t border-zinc-100 pt-3 sm:flex-row">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste YouTube or recording URL…"
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-ipn focus:ring-2 focus:ring-ipn/20"
          />
          <button
            type="button"
            onClick={() => { if (url.trim()) onPromote(event.id, url.trim()) }}
            disabled={!url.trim() || promoting}
            className="min-h-11 cursor-pointer rounded-lg bg-ipn px-4 py-2 text-sm font-medium text-white transition hover:bg-ipn/90 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-shrink-0"
          >
            {promoting ? "Saving…" : "Mark as recording"}
          </button>
        </div>
      )}
    </div>
  )
}

// ─── List row ─────────────────────────────────────────────────────────────────

type EditTarget =
  | { type: "event"; fields: EventFields; draftId?: string }
  | { type: "recording"; fields: RecordingFields }
  | { type: "resource"; fields: ResourceFields }
  | { type: "conference"; id: string; fields: ConferenceFields }
  | { type: "pastConference"; id: string; fields: PastConferenceFields }

function ContentRow({
  title, meta, showPublicLink, slug, publicPath, onEdit, onDelete, isDraft = false,
}: {
  title: string; meta: string; showPublicLink?: boolean; slug?: string; publicPath?: string
  onEdit: () => void; onDelete: () => void; isDraft?: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const [copied, setCopied] = useState(false)

  function copyPublicLink() {
    const path = publicPath ?? (slug ? `/events/${slug}` : null)
    if (!path) return
    navigator.clipboard.writeText(`${window.location.origin}${path}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        {isDraft ? (
          <p className="min-w-0 break-words text-sm font-medium text-zinc-900">
            <span className="mr-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-medium text-amber-800">Draft</span>
            {title}
          </p>
        ) : <p className="truncate text-sm font-medium text-zinc-900">{title}</p>}
        <p className={isDraft ? "mt-1 text-xs text-zinc-600" : "truncate text-xs text-zinc-400"}>{meta}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0 sm:justify-end">
        {showPublicLink && slug && (
          <button
            type="button"
            onClick={copyPublicLink}
            title="Copy public event link"
            className="min-h-11 cursor-pointer rounded-md border border-zinc-200 px-3 py-2 text-xs text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-800"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        )}
        <button
          type="button"
          onClick={onEdit}
          aria-label={isDraft ? `Review draft: ${title}` : undefined}
          className={isDraft
            ? "min-h-11 cursor-pointer rounded-md border border-ipn/30 px-3 py-2 text-xs font-medium text-ipn transition hover:bg-ipn/5"
            : "min-h-11 cursor-pointer rounded-md border border-zinc-200 px-3 py-2 text-xs text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-900"}
        >
          {isDraft ? "Review draft" : "Edit"}
        </button>
        {confirming ? (
          <>
            <button
              type="button"
              onClick={() => { onDelete(); setConfirming(false) }}
              className="min-h-11 cursor-pointer rounded-md border border-ipn bg-ipn px-3 py-2 text-xs font-medium text-white transition hover:bg-ipn/90"
            >
              Confirm delete
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="min-h-11 cursor-pointer rounded-md px-3 py-2 text-xs text-zinc-400 transition hover:text-zinc-600"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
              className={`min-h-11 cursor-pointer rounded-md border border-zinc-200 px-3 py-2 text-xs ${isDraft ? "text-zinc-600" : "text-zinc-400"} transition hover:border-ipn/30 hover:bg-ipn/5 hover:text-ipn`}
          >
            Delete
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Pagination ───────────────────────────────────────────────────────────────

const PER_PAGE_OPTIONS = [10, 25, 50, 100]

function Pagination({ page, totalPages, perPage, onPage, onPerPage }: {
  page: number; totalPages: number; perPage: number
  onPage: (p: number) => void; onPerPage: (n: number) => void
}) {
  return (
    <div className="mt-3 flex flex-col gap-3 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <span>Show</span>
        <select
          value={perPage}
          onChange={(e) => { onPerPage(Number(e.target.value)); onPage(1) }}
          className="min-h-11 cursor-pointer rounded border border-zinc-200 bg-white px-2 py-1 text-xs"
        >
          {PER_PAGE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <span>per page</span>
      </div>
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPage(page - 1)}
            disabled={page === 1}
            className="min-h-11 cursor-pointer rounded border border-zinc-200 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-zinc-50"
          >
            ←
          </button>
          <span className="px-1">{page} / {totalPages}</span>
          <button
            type="button"
            onClick={() => onPage(page + 1)}
            disabled={page === totalPages}
            className="min-h-11 cursor-pointer rounded border border-zinc-200 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-zinc-50"
          >
            →
          </button>
        </div>
      )}
    </div>
  )
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

// starts_at/ends_at on past_conferences are plain "YYYY-MM-DD" dates (no time/timezone) —
// parsing with `new Date(string)` reads them as UTC midnight, which can shift a day off
// in local display, so this parses the calendar date directly instead.
function formatPlainDate(value: string | null) {
  if (!value) return null
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return value
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

function ResourceGroup({
  label,
  items,
  onEdit,
  onDelete,
}: {
  label: string
  items: AdminResourceSummary[]
  onEdit: (resource: AdminResourceSummary) => void
  onDelete: (id: string) => void
}) {
  if (items.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
        {label} <span className="normal-case font-normal">({items.length})</span>
      </p>
      {items.map((r) => {
        const date = r.published_at ? formatDate(r.published_at) : "—"
        const typeLabel = r.resource_type === "blog_post" ? "Blog" : r.resource_type === "newsletter" ? "Newsletter" : r.resource_type === "partner" ? "Partner" : "Benefit"
        return (
          <ContentRow
            key={r.id}
            title={r.title}
            meta={`${typeLabel} · ${date}`}
            onEdit={() => onEdit(r)}
            onDelete={() => onDelete(r.id)}
          />
        )
      })}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

type SubTab = "events" | "recordings" | "awaiting" | "resources" | "conferences" | "pastConferences"

export default function ContentIntakeForm() {
  const [subTab, setSubTab] = useState<SubTab>("events")
  const [view, setView] = useState<"list" | "form">("list")
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null)
  const [events, setEvents] = useState<AdminEventSummary[]>([])
  const [resources, setResources] = useState<AdminResourceSummary[]>([])
  const [conferences, setConferences] = useState<ConferenceRecord[]>([])
  const [pastConferences, setPastConferences] = useState<PastConferenceRecord[]>([])
  const [loadingList, setLoadingList] = useState(true)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [savingDraft, setSavingDraft] = useState(false)

  // Pagination
  const [perPage, setPerPage] = useState(10)
  const [eventsPage, setEventsPage] = useState(1)
  const [recordingsPage, setRecordingsPage] = useState(1)
  const [conferencesPage, setConferencesPage] = useState(1)
  const [pastConferencesPage, setPastConferencesPage] = useState(1)

  const loadData = useCallback(async () => {
    setLoadingList(true)
    try {
      const [evts, res, confs, pastConfs] = await Promise.all([
        listAdminEvents(),
        listAdminResources(),
        listAdminConferences(),
        listAdminPastConferences(),
      ])
      setEvents(evts)
      setResources(res)
      setConferences(confs)
      setPastConferences(pastConfs)
    } catch {
      setErrorMsg("Could not load content. Refresh the page to try again.")
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadData() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadData])

  const draftEvents = events.filter((e) => !e.is_recording && e.status === "draft")
  const upcomingEvents = events.filter((e) => !e.is_recording && e.status === "published")
  const endedEvents = events.filter((e) => !e.is_recording && e.status === "ended")
  const recordings = events
    .filter((e) => e.is_recording)
    .sort((a, b) => recordingTimestamp(b) - recordingTimestamp(a))

  // Paginated slices
  function paginate<T>(items: T[], page: number) {
    const start = (page - 1) * perPage
    return { items: items.slice(start, start + perPage), totalPages: Math.max(1, Math.ceil(items.length / perPage)) }
  }

  const { items: pagedEvents, totalPages: eventTotalPages } = paginate(upcomingEvents, eventsPage)
  const { items: pagedRecordings, totalPages: recordingTotalPages } = paginate(recordings, recordingsPage)
  const { items: pagedConferences, totalPages: conferenceTotalPages } = paginate(conferences, conferencesPage)
  const { items: pagedPastConferences, totalPages: pastConferenceTotalPages } = paginate(pastConferences, pastConferencesPage)

  // Resources grouped by type (no pagination — grouping is more useful)
  const blogResources = resources.filter((r) => r.resource_type === "blog_post")
  const newsletterResources = resources.filter((r) => r.resource_type === "newsletter")
  const partnerResources = resources.filter((r) => r.resource_type === "partner")
  const benefitResources = resources.filter((r) => !["blog_post", "newsletter", "partner"].includes(r.resource_type))

  function openNew() {
    setEditTarget(null)
    setSuccessMsg(null)
    setErrorMsg(null)
    setView("form")
  }

  function openEdit(target: EditTarget) {
    setEditTarget(target)
    setSuccessMsg(null)
    setErrorMsg(null)
    setView("form")
  }

  function backToList() {
    setView("list")
    setEditTarget(null)
  }

  function handleSubmit(payload: AdminContentPayload, asDraft = false) {
    setSuccessMsg(null)
    setErrorMsg(null)
    setSavingDraft(asDraft)
    const draftId = editTarget?.type === "event" ? editTarget.draftId : undefined
    startTransition(async () => {
      try {
        const data = draftId ? { ...payload, draftId } : payload
        const result = asDraft ? await saveEventDraft(data) : await publishAdminContent(data)
        if (result.error) {
          setErrorMsg(result.error)
        } else {
          setSuccessMsg(asDraft
            ? `Draft saved: ${payload.title.trim()}. Members can't see it until you publish.`
            : `Published: ${result.slug}`)
          setView("list")
          setEditTarget(null)
          await loadData()
        }
      } catch {
        setErrorMsg("Could not save this content. Your changes are still in the form. Try again.")
      }
    })
  }

  function handleDelete(id: string, table: "events" | "resources") {
    startTransition(async () => {
      const result = await deleteAdminContent(id, table)
      if (result.error) setErrorMsg(result.error)
      else await loadData()
    })
  }

  function handleConferenceSubmit(payload: Omit<AdminConferencePayload, "id">) {
    setSuccessMsg(null)
    setErrorMsg(null)
    const id = editTarget?.type === "conference" ? editTarget.id : undefined
    startTransition(async () => {
      const result = await publishAdminConference({ ...payload, id })
      if (result.error) {
        setErrorMsg(result.error)
      } else {
        setSuccessMsg(payload.status === "draft" ? `Draft saved: ${result.slug}` : `Saved: ${result.slug}`)
        await loadData()
        setView("list")
      }
    })
  }

  function handleDeleteConference(id: string) {
    startTransition(async () => {
      const result = await deleteAdminConference(id)
      if (result.error) setErrorMsg(result.error)
      else await loadData()
    })
  }

  function handlePastConferenceSubmit(payload: Omit<AdminPastConferencePayload, "id">) {
    setSuccessMsg(null)
    setErrorMsg(null)
    const id = editTarget?.type === "pastConference" ? editTarget.id : undefined
    startTransition(async () => {
      const result = await publishAdminPastConference({ ...payload, id })
      if (result.error) {
        setErrorMsg(result.error)
      } else {
        setSuccessMsg(`Saved: ${payload.name}`)
        await loadData()
        setView("list")
      }
    })
  }

  function handleDeletePastConference(id: string) {
    startTransition(async () => {
      const result = await deleteAdminPastConference(id)
      if (result.error) setErrorMsg(result.error)
      else await loadData()
    })
  }

  function handlePromote(id: string, url: string) {
    startTransition(async () => {
      const result = await promoteToRecording(id, url)
      if (result.error) setErrorMsg(result.error)
      else await loadData()
    })
  }

  const tabCounts: Record<SubTab, number> = {
    events: upcomingEvents.length + draftEvents.length,
    recordings: recordings.length,
    awaiting: endedEvents.length,
    resources: resources.length,
    conferences: conferences.length,
    pastConferences: pastConferences.length,
  }

  const newLabel = subTab === "events" ? "New event"
    : subTab === "recordings" ? "New recording"
    : subTab === "awaiting" ? ""
    : subTab === "conferences" ? "New conference"
    : subTab === "pastConferences" ? "New past conference"
    : "New resource"

  const formTitle = editTarget === null ? newLabel
    : editTarget.type === "event" ? `Edit: ${editTarget.fields.title}`
    : editTarget.type === "recording" ? `Edit: ${editTarget.fields.title}`
    : editTarget.type === "conference" ? `Edit: ${editTarget.fields.name}`
    : editTarget.type === "pastConference" ? `Edit: ${editTarget.fields.name}`
    : `Edit: ${editTarget.fields.title}`

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-zinc-900">
            {view === "list" ? "Content" : formTitle}
          </h2>
          {view === "list" ? (
            <p className="mt-0.5 text-sm text-zinc-400">Manage events, recordings, resources, and conferences</p>
          ) : (
            <button type="button" onClick={backToList} className="mt-0.5 flex min-h-8 cursor-pointer items-center gap-1 text-xs text-zinc-400 transition hover:text-zinc-700">
              ← Back to list
            </button>
          )}
        </div>
        {view === "list" && subTab !== "awaiting" && (
          <button type="button" onClick={openNew} className="min-h-11 cursor-pointer rounded-lg bg-ipn px-4 py-2 text-sm font-medium text-white transition hover:bg-ipn/90 sm:ml-4 sm:flex-shrink-0">
            {newLabel}
          </button>
        )}
      </div>

      {/* Sub-tabs (list only) */}
      {view === "list" && (
        <div className="flex overflow-x-auto border-b border-zinc-100">
          {(["events", "recordings", "awaiting", "resources", "conferences", "pastConferences"] as SubTab[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-11 shrink-0 cursor-pointer px-5 py-2.5 text-sm font-medium transition ${
                subTab === id ? "-mb-px border-b-2 border-ipn text-ipn" : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {id === "awaiting" ? "Awaiting" : id === "pastConferences" ? "Past conferences" : id.charAt(0).toUpperCase() + id.slice(1)}
              {!loadingList && (
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  id === "awaiting" && tabCounts.awaiting > 0
                    ? "bg-amber-100 text-amber-700"
                    : "bg-zinc-100 text-zinc-500"
                }`}>
                  {tabCounts[id]}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Feedback */}
      {successMsg && <p role="status" className="border-b border-green-100 bg-green-50 px-5 py-2.5 text-sm text-green-700">{successMsg}</p>}
      {errorMsg && <p role="alert" className="border-b border-red-100 bg-red-50 px-5 py-2.5 text-sm text-red-600">{errorMsg}</p>}

      {/* List view */}
      {view === "list" && (
        <div className="p-4 sm:p-5">
          {loadingList ? (
            <p className="text-sm text-zinc-400">Loading…</p>
          ) : (
            <>
              {subTab === "events" && draftEvents.length > 0 && (
                <section aria-labelledby="draft-events-heading" className="mb-6">
                  <h3 id="draft-events-heading" className="text-sm font-semibold text-zinc-900">
                    Draft events <span className="font-normal text-zinc-500">({draftEvents.length})</span>
                  </h3>
                  <p className="mb-3 mt-1 text-sm text-zinc-600">Only admins can see these. Review a draft to edit or publish it.</p>
                  <div className="flex flex-col gap-2">
                    {draftEvents.map((event) => (
                      <ContentRow
                        key={event.id}
                        title={event.title}
                        meta={`${event.event_type} · ${formatDate(event.starts_at)}`}
                        isDraft
                        onEdit={() => openEdit({ type: "event", fields: eventToFields(event), draftId: event.id })}
                        onDelete={() => handleDelete(event.id, "events")}
                      />
                    ))}
                  </div>
                </section>
              )}

              {subTab === "events" && (
                upcomingEvents.length === 0
                  ? <p className="text-sm text-zinc-400">No upcoming events. Select New event to add one.</p>
                  : <>
                      <div className="flex flex-col gap-2">
                        {pagedEvents.map((event) => (
                          <ContentRow
                            key={event.id}
                            title={event.title}
                            meta={`${event.event_type} · ${formatDate(event.starts_at)}`}
                            showPublicLink
                            slug={event.slug}
                            onEdit={() => openEdit({ type: "event", fields: eventToFields(event) })}
                            onDelete={() => handleDelete(event.id, "events")}
                          />
                        ))}
                      </div>
                      <Pagination page={eventsPage} totalPages={eventTotalPages} perPage={perPage} onPage={setEventsPage} onPerPage={setPerPage} />
                    </>
              )}

              {subTab === "recordings" && (
                recordings.length === 0
                  ? <p className="text-sm text-zinc-400">No recordings. Select New recording to add one.</p>
                  : <>
                      <div className="flex flex-col gap-2">
                        {pagedRecordings.map((event) => (
                          <ContentRow
                            key={event.id}
                            title={event.title}
                            meta={`${event.event_type} · ${formatDate(event.recording_published_at ?? event.starts_at)}`}
                            onEdit={() => openEdit({ type: "recording", fields: recordingToFields(event) })}
                            onDelete={() => handleDelete(event.id, "events")}
                          />
                        ))}
                      </div>
                      <Pagination page={recordingsPage} totalPages={recordingTotalPages} perPage={perPage} onPage={setRecordingsPage} onPerPage={setPerPage} />
                    </>
              )}

              {subTab === "awaiting" && (
                endedEvents.length === 0
                  ? <p className="text-sm text-zinc-400">No events awaiting recording. Events appear here after they end.</p>
                  : <div className="flex flex-col gap-2">
                      {endedEvents.map((event) => (
                        <PromoteRow
                          key={event.id}
                          event={event}
                          onPromote={handlePromote}
                          onDelete={() => handleDelete(event.id, "events")}
                          promoting={pending}
                        />
                      ))}
                    </div>
              )}

              {subTab === "resources" && (
                resources.length === 0
                  ? <p className="text-sm text-zinc-400">No resources. Select New resource to add one.</p>
                  : <div className="flex flex-col gap-6">
                      <ResourceGroup
                        label="Blog posts"
                        items={blogResources}
                        onEdit={(resource) => openEdit({ type: "resource", fields: resourceToFields(resource) })}
                        onDelete={(id) => handleDelete(id, "resources")}
                      />
                      <ResourceGroup
                        label="Newsletters"
                        items={newsletterResources}
                        onEdit={(resource) => openEdit({ type: "resource", fields: resourceToFields(resource) })}
                        onDelete={(id) => handleDelete(id, "resources")}
                      />
                      <ResourceGroup
                        label="Partners"
                        items={partnerResources}
                        onEdit={(resource) => openEdit({ type: "resource", fields: resourceToFields(resource) })}
                        onDelete={(id) => handleDelete(id, "resources")}
                      />
                      <ResourceGroup
                        label="Member benefits"
                        items={benefitResources}
                        onEdit={(resource) => openEdit({ type: "resource", fields: resourceToFields(resource) })}
                        onDelete={(id) => handleDelete(id, "resources")}
                      />
                    </div>
              )}

              {subTab === "conferences" && (
                conferences.length === 0
                  ? <p className="text-sm text-zinc-400">No conferences. Select New conference to add one.</p>
                  : <>
                      <div className="flex flex-col gap-2">
                        {pagedConferences.map((conference) => (
                          <ContentRow
                            key={conference.id}
                            title={conference.name}
                            meta={`${conference.category} · ${formatDate(conference.starts_at)} · ${conference.status}`}
                            showPublicLink
                            slug={conference.slug}
                            publicPath={`/dashboard/conferences/${conference.slug}`}
                            onEdit={() => openEdit({ type: "conference", id: conference.id, fields: conferenceToFields(conference) })}
                            onDelete={() => handleDeleteConference(conference.id)}
                          />
                        ))}
                      </div>
                      <Pagination page={conferencesPage} totalPages={conferenceTotalPages} perPage={perPage} onPage={setConferencesPage} onPerPage={setPerPage} />
                    </>
              )}

              {subTab === "pastConferences" && (
                pastConferences.length === 0
                  ? <p className="text-sm text-zinc-400">No past conferences. Select New past conference to add one.</p>
                  : <>
                      <div className="flex flex-col gap-2">
                        {pagedPastConferences.map((conference) => (
                          <ContentRow
                            key={conference.id}
                            title={conference.name}
                            meta={[conference.category, formatPlainDate(conference.starts_at), [conference.city, conference.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
                            onEdit={() => openEdit({ type: "pastConference", id: conference.id, fields: pastConferenceToFields(conference) })}
                            onDelete={() => handleDeletePastConference(conference.id)}
                          />
                        ))}
                      </div>
                      <Pagination page={pastConferencesPage} totalPages={pastConferenceTotalPages} perPage={perPage} onPage={setPastConferencesPage} onPerPage={setPerPage} />
                    </>
              )}
            </>
          )}
        </div>
      )}

      {/* Form view (awaiting tab has no form — all actions are inline) */}
      {view === "form" && subTab !== "awaiting" && (
        <div className="p-4 sm:p-5">
          {subTab === "events" && (
            <>
              {editTarget?.type === "event" && editTarget.draftId && (
                <div className="mb-5 rounded-lg bg-amber-50 px-4 py-3">
                  <p className="text-sm text-amber-900">
                    <span className="font-semibold">Draft.</span> Hidden from members. Publishing makes this event visible and queues the member announcement.
                  </p>
                </div>
              )}
              <EventForm
                initial={editTarget?.type === "event" ? editTarget.fields : undefined}
                onSubmit={handleSubmit}
                onSaveDraft={editTarget === null || (editTarget.type === "event" && editTarget.draftId)
                  ? (payload) => handleSubmit(payload, true)
                  : undefined}
                pending={pending}
                savingDraft={savingDraft}
                isDraft={editTarget?.type === "event" && Boolean(editTarget.draftId)}
              />
            </>
          )}
          {subTab === "recordings" && (
            <RecordingForm
              initial={editTarget?.type === "recording" ? editTarget.fields : undefined}
              onSubmit={handleSubmit}
              pending={pending}
            />
          )}
          {subTab === "resources" && (
            <ResourceForm
              initial={editTarget?.type === "resource" ? editTarget.fields : undefined}
              onSubmit={handleSubmit}
              pending={pending}
            />
          )}
          {subTab === "conferences" && (
            <ConferenceForm
              initial={editTarget?.type === "conference" ? editTarget.fields : undefined}
              onSubmit={handleConferenceSubmit}
              pending={pending}
            />
          )}
          {subTab === "pastConferences" && (
            <PastConferenceForm
              initial={editTarget?.type === "pastConference" ? editTarget.fields : undefined}
              onSubmit={handlePastConferenceSubmit}
              pending={pending}
            />
          )}
        </div>
      )}
    </section>
  )
}
