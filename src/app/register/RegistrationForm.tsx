"use client"

import { useEffect, useState, useRef, Suspense, useSyncExternalStore } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import icon from "../../../assets/purple_icon.png"
import { signUp } from "@/lib/auth/actions"
import { getPortalAnalyticsContext, trackPortalEvent } from "@/lib/portal-analytics/client"
import NeuralBackground from "@/components/NeuralBackground"
import SchoolCombobox from "@/components/SchoolCombobox"
import CityVerificationField from "@/components/location/CityVerificationField"
import type {
  LocationVerificationStatus,
  VerifiedLocation,
} from "@/components/location/CityVerificationField"
import {
  PERSONA_OPTIONS,
  STUDENT_BACKGROUNDS,
  PROFESSIONAL_BACKGROUNDS,
  FIELD_OPTIONS,
  FIELD_STATUS_OPTIONS,
  BARRIER_OPTIONS,
  fieldBarriersApply,
  applicableFieldBarriers,
  fieldBarrierError,
  REFERRAL_OPTIONS,
  referralSourceNeedsDetail,
  referralSourceDetailLabel,
  referralSourceDetailPlaceholder,
  STEPS,
} from "@/lib/constants/registration"
import { readRegistrationHandoff, parseRegistrationHandoff } from "@/lib/guest-events/registration-handoff"
import { registrationDestination } from "./registration-destination"
import {
  COUNTRIES,
  US_STATES,
  CANADIAN_PROVINCES,
  SCHOOLS_BY_COUNTRY,
} from "@/lib/constants/locations"

type FormData = {
  first_name: string
  last_name: string
  email: string
  password: string
  confirm_password: string
  country: string
  state: string
  city: string
  city_lat: number | null
  city_lng: number | null
  persona: string
  affiliation: string
  school: string
  field: string
  field_status: string
  barriers: string[]
  barriers_other: string
  role_and_goals: string
  inspiration: string
  support_needs: string
  referral_source: string
  referral_source_other: string
}

type StringFormKey = {
  [K in keyof FormData]: FormData[K] extends string ? K : never
}[keyof FormData]

const EMPTY: FormData = {
  first_name: "", last_name: "", email: "", password: "", confirm_password: "",
  country: "", state: "", city: "", city_lat: null, city_lng: null,
  persona: "", affiliation: "", school: "",
  field: "", field_status: "",
  barriers: [], barriers_other: "",
  role_and_goals: "", inspiration: "", support_needs: "", referral_source: "",
  referral_source_other: "",
}

// ── Shared primitives ────────────────────────────────────────────────────────

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-zinc-700">
      {children}
    </label>
  )
}

function TextInput({
  id, name, type = "text", value, onChange, placeholder, required, autoComplete,
}: {
  id: string; name: string; type?: string; value: string
  onChange: (v: string) => void; placeholder?: string
  required?: boolean; autoComplete?: string
}) {
  return (
    <input
      id={id} name={name} type={type} value={value} required={required}
      autoComplete={autoComplete} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-ipn focus:ring-2 focus:ring-ipn/20 sm:text-sm"
    />
  )
}

function Select({
  id, name, value, onChange, options, placeholder, required,
}: {
  id: string; name: string; value: string
  onChange: (v: string) => void; options: readonly string[]
  placeholder?: string; required?: boolean
}) {
  return (
    <select
      id={id} name={name} value={value} required={required}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 outline-none focus:border-ipn focus:ring-2 focus:ring-ipn/20 sm:text-sm"
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

function Textarea({
  id, name, value, onChange, placeholder, rows = 4,
}: {
  id: string; name: string; value: string
  onChange: (v: string) => void; placeholder?: string; rows?: number
}) {
  return (
    <textarea
      id={id} name={name} value={value} rows={rows} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-ipn focus:ring-2 focus:ring-ipn/20 resize-none sm:text-sm"
    />
  )
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null
  return <p className="text-sm text-red-700">{msg}</p>
}

// ── Step components ──────────────────────────────────────────────────────────

function StepAccount({
  data, update, errors,
}: {
  data: FormData
  update: (k: StringFormKey, v: string) => void
  errors: Record<string, string>
}) {
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <Label htmlFor="first_name">First name</Label>
          <TextInput id="first_name" name="first_name" value={data.first_name}
            onChange={(v) => update("first_name", v)} required autoComplete="given-name" />
          <FieldError msg={errors.first_name} />
        </div>
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <Label htmlFor="last_name">Last name</Label>
          <TextInput id="last_name" name="last_name" value={data.last_name}
            onChange={(v) => update("last_name", v)} required autoComplete="family-name" />
          <FieldError msg={errors.last_name} />
        </div>
      </div>

      <div className="flex flex-col gap-0.5 sm:gap-1">
        <Label htmlFor="email">Email</Label>
        <TextInput id="email" name="email" type="email" value={data.email}
          onChange={(v) => update("email", v)} required autoComplete="email" />
        <FieldError msg={errors.email} />
      </div>

      <div className="flex flex-col gap-0.5 sm:gap-1">
        <Label htmlFor="password">Password</Label>
        <TextInput id="password" name="password" type="password" value={data.password}
          onChange={(v) => update("password", v)} required autoComplete="new-password"
          placeholder="At least 8 characters" />
        <FieldError msg={errors.password} />
      </div>

      <div className="flex flex-col gap-0.5 sm:gap-1">
        <Label htmlFor="confirm_password">Confirm password</Label>
        <TextInput id="confirm_password" name="confirm_password" type="password"
          value={data.confirm_password} onChange={(v) => update("confirm_password", v)}
          required autoComplete="new-password" />
        <FieldError msg={errors.confirm_password} />
      </div>
    </div>
  )
}

function StepLocation({
  data,
  update,
  errors,
  onVerifiedLocation,
  onLocationStatus,
}: {
  data: FormData
  update: (k: StringFormKey, v: string) => void
  errors: Record<string, string>
  onVerifiedLocation: (location: VerifiedLocation | null) => void
  onLocationStatus: (status: LocationVerificationStatus) => void
}) {
  const [atUniversity, setAtUniversity] = useState(false)
  const showStateDropdown = data.country === "United States" || data.country === "Canada"
  const stateOptions = data.country === "Canada" ? CANADIAN_PROVINCES : US_STATES
  const isProfessional = PROFESSIONAL_BACKGROUNDS.has(data.persona)
  const showSchool = STUDENT_BACKGROUNDS.has(data.persona) || (isProfessional && atUniversity)
  const showAffiliation = isProfessional && !atUniversity
  const schoolLabel = isProfessional ? "University" : "School"
  const schoolOptions = SCHOOLS_BY_COUNTRY[data.country] ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor="country">Country</Label>
        <Select id="country" name="country" value={data.country}
          onChange={(v) => {
            update("country", v)
            update("state", "")
            update("school", "")
            onVerifiedLocation(null)
          }}
          options={COUNTRIES} placeholder="Select a country" required />
        <FieldError msg={errors.country} />
      </div>

      {showStateDropdown && (
        <div className="flex flex-col gap-1">
          <Label htmlFor="state">
            {data.country === "Canada" ? "Province / Territory" : "State / Territory"}
          </Label>
          <Select id="state" name="state" value={data.state}
            onChange={(v) => {
              update("state", v)
              onVerifiedLocation(null)
            }}
            options={stateOptions} placeholder="Select…" />
        </div>
      )}

      <div className="flex flex-col gap-1">
        <Label htmlFor="city">City</Label>
        <CityVerificationField
          city={data.city}
          state={data.state}
          country={data.country}
          required
          error={errors.city}
          onCityChange={(value) => update("city", value)}
          onVerifiedLocationChange={onVerifiedLocation}
          onStatusChange={onLocationStatus}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="persona">What best describes you?</Label>
        <select
          id="persona"
          name="persona"
          value={data.persona}
          required
          onChange={(e) => {
            update("persona", e.target.value)
            update("school", "")
            update("affiliation", "")
            setAtUniversity(false)
          }}
          className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 sm:text-sm outline-none focus:border-ipn focus:ring-2 focus:ring-ipn/20"
        >
          <option value="">Select…</option>
          {PERSONA_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <FieldError msg={errors.persona} />
      </div>

      {isProfessional && (
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={atUniversity}
            onChange={(event) => {
              setAtUniversity(event.target.checked)
              if (event.target.checked) update("affiliation", "")
              else update("school", "")
            }}
            className="h-4 w-4 rounded border-zinc-300 accent-ipn"
          />
          <span className="text-sm text-zinc-700">I work at or am affiliated with a university</span>
        </label>
      )}

      {showSchool && (
        <div className="flex flex-col gap-1">
          <Label htmlFor="school">{schoolLabel}</Label>
          <SchoolCombobox key={`${data.country}:${data.persona}`} id="school" name="school" value={data.school}
            onChange={(value) => update("school", value)}
            options={schoolOptions}
            inputClassName="w-full min-h-11 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-ipn focus:ring-2 focus:ring-ipn/20 sm:text-sm"
            placeholder={data.country ? "Type to search…" : "Select a country first"} />
          {data.country && <p className="mt-1.5 text-sm leading-5 text-zinc-600">Showing schools in {data.country}.</p>}
          <FieldError msg={errors.school} />
        </div>
      )}

      {showAffiliation && (
        <div className="flex flex-col gap-1">
          <Label htmlFor="affiliation">Organization or affiliation</Label>
          <TextInput id="affiliation" name="affiliation" value={data.affiliation}
            onChange={(value) => update("affiliation", value)}
            placeholder="Company, organization, self-employed…" />
          <FieldError msg={errors.affiliation} />
        </div>
      )}
    </div>
  )
}

function StepBackground({
  data, update, updateBarriers, errors,
}: {
  data: FormData
  update: (k: StringFormKey, v: string) => void
  updateBarriers: (v: string[]) => void
  errors: Record<string, string>
}) {
  const showBarriers = fieldBarriersApply(data.field_status)

  function toggleBarrier(option: string) {
    const next = data.barriers.includes(option)
      ? data.barriers.filter((b) => b !== option)
      : [...data.barriers, option]
    updateBarriers(next)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-zinc-700">Which field are you primarily in?</p>
        {FIELD_OPTIONS.map((opt) => (
          <label key={opt} className="flex min-h-11 cursor-pointer items-center gap-2.5 sm:min-h-8">
            <input type="radio" name="field" value={opt}
              checked={data.field === opt}
              onChange={() => update("field", opt)}
              className="h-4 w-4 accent-ipn" />
            <span className="text-[15px] text-zinc-800">{opt}</span>
          </label>
        ))}
        <FieldError msg={errors.field} />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-zinc-700">
          Are you currently working in, or interested in working in, the field?
        </p>
        {FIELD_STATUS_OPTIONS.map((opt) => (
          <label key={opt} className="flex min-h-11 cursor-pointer items-center gap-2.5 sm:min-h-8">
            <input type="radio" name="field_status" value={opt}
              checked={data.field_status === opt}
              onChange={() => update("field_status", opt)}
              className="h-4 w-4 accent-ipn" />
            <span className="text-[15px] text-zinc-800">{opt}</span>
          </label>
        ))}
        <FieldError msg={errors.field_status} />
      </div>

      {showBarriers && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-zinc-700">
            If you&apos;re not currently working in the field, why not?{" "}
            <span className="font-normal text-zinc-600">(Select all that apply)</span>
          </p>
          {BARRIER_OPTIONS.map((opt) => (
            <label key={opt} className="flex min-h-11 cursor-pointer items-center gap-2.5 sm:min-h-8">
              <input type="checkbox" value={opt}
                checked={data.barriers.includes(opt)}
                onChange={() => toggleBarrier(opt)}
                className="h-4 w-4 accent-ipn" />
              <span className="text-[15px] text-zinc-800">{opt}</span>
            </label>
          ))}
          <FieldError msg={errors.barriers} />
          {data.barriers.includes("Other") && (
            <TextInput id="barriers_other" name="barriers_other"
              value={data.barriers_other} onChange={(v) => update("barriers_other", v)}
              placeholder="Please specify…" />
          )}
        </div>
      )}
    </div>
  )
}

function StepAbout({
  data, update, errors,
}: {
  data: FormData
  update: (k: StringFormKey, v: string) => void
  errors: Record<string, string>
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Label htmlFor="role_and_goals">
          What are your professional goals?
        </Label>
        <Textarea id="role_and_goals" name="role_and_goals" value={data.role_and_goals}
          onChange={(v) => update("role_and_goals", v)} rows={3}
          placeholder="For example: clinical research, policy, or a role at a nonprofit" />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="inspiration">What inspired you to get involved with IPN?</Label>
        <Textarea id="inspiration" name="inspiration" value={data.inspiration}
          onChange={(v) => update("inspiration", v)} rows={3} />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="support_needs">What support would help you most right now?</Label>
        <Textarea id="support_needs" name="support_needs" value={data.support_needs}
          onChange={(v) => update("support_needs", v)} rows={3} />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-zinc-700">How did you hear about us?</p>
        {REFERRAL_OPTIONS.map((opt) => (
          <label key={opt} className="flex min-h-11 cursor-pointer items-center gap-2.5 sm:min-h-8">
            <input type="radio" name="referral_source" value={opt}
              checked={data.referral_source === opt}
              onChange={() => {
                update("referral_source", opt)
                update("referral_source_other", "")
              }}
              className="h-4 w-4 accent-ipn" />
            <span className="text-[15px] text-zinc-800">{opt}</span>
          </label>
        ))}
        {referralSourceNeedsDetail(data.referral_source) && (
          <div className="ml-6 flex flex-col gap-1">
            <Label htmlFor="referral_source_other">{referralSourceDetailLabel(data.referral_source)}</Label>
            <TextInput id="referral_source_other" name="referral_source_other"
              value={data.referral_source_other} onChange={(v) => update("referral_source_other", v)}
              placeholder={referralSourceDetailPlaceholder(data.referral_source)} required />
            <FieldError msg={errors.referral_source_other} />
          </div>
        )}
        <FieldError msg={errors.referral_source} />
      </div>
    </div>
  )
}

// ── Main page ────────────────────────────────────────────────────────────────

type RegistrationProps = { initial?: { firstName: string; lastName: string; email: string }; eventPath?: string }

function RegisterPageContent({initial, eventPath}: RegistrationProps) {
  const searchParams = useSearchParams()
  const redirectTo = eventPath || searchParams.get("next") || ""
  const [step, setStep] = useState(1)
  const [data, setData] = useState<FormData>(() => initial ? {...EMPTY, first_name: initial.firstName, last_name: initial.lastName, email: initial.email} : EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [globalError, setGlobalError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const hasMountedRef = useRef(false)

  useEffect(() => {
    trackPortalEvent("registration_step_view", {
      metadata: {
        step,
        stepLabel: STEPS[step - 1],
      },
    })
  }, [step])

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    contentRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    })
    const frame = window.requestAnimationFrame(() => {
      stepHeadingRef.current?.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [step])

  function update(key: StringFormKey, value: string) {
    setData((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "field_status" && !fieldBarriersApply(value) ? { barriers: [], barriers_other: "" } : {}),
    }))
    setErrors((prev) => {
      const e = { ...prev }
      delete e[key]
      if (key === "field_status") delete e.barriers
      return e
    })
  }

  function handleVerifiedLocation(location: VerifiedLocation | null) {
    setData((prev) => ({
      ...prev,
      city: location?.city ?? prev.city,
      state: location?.state ?? prev.state,
      country: location?.country ?? prev.country,
      city_lat: location?.lat ?? null,
      city_lng: location?.lng ?? null,
    }))
    setErrors((prev) => { const e = { ...prev }; delete e.city; return e })
  }

  function updateBarriers(value: string[]) {
    setData((prev) => ({ ...prev, barriers: value }))
    setErrors((prev) => { const e = { ...prev }; delete e.barriers; return e })
  }

  function validate(s: number): boolean {
    const e: Record<string, string> = {}
    if (s === 1) {
      if (!data.first_name.trim()) e.first_name = "Required"
      if (!data.last_name.trim()) e.last_name = "Required"
      if (!data.email.trim()) e.email = "Required"
      if (data.password.length < 8) e.password = "At least 8 characters"
      if (data.password !== data.confirm_password) e.confirm_password = "Passwords don't match"
    }
    if (s === 2) {
      if (!data.country) e.country = "Required"
      if (!data.city.trim()) e.city = "Required"
      if (!data.persona) e.persona = "Required"
      if (STUDENT_BACKGROUNDS.has(data.persona) && !data.school)
        e.school = "Please select your school from the list"
    }
    if (s === 3) {
      if (!data.field) e.field = "Please select one"
      if (!data.field_status) e.field_status = "Please select one"
      const barrierError = fieldBarrierError(data.field_status, data.barriers)
      if (barrierError) e.barriers = barrierError
    }
    if (s === 4) {
      if (!data.referral_source) e.referral_source = "Please select one"
      if (referralSourceNeedsDetail(data.referral_source) && !data.referral_source_other.trim())
        e.referral_source_other = "Please add a few details"
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (validate(step)) setStep((s) => s + 1)
  }

  function back() {
    setStep((s) => s - 1)
    setErrors({})
  }

  async function submit() {
    if (!validate(3)) {
      setStep(3)
      return
    }
    if (!validate(4)) return
    setLoading(true)
    setGlobalError(null)

    const barriers = applicableFieldBarriers(data.field_status, data.barriers).map((b) =>
      b === "Other" && data.barriers_other ? data.barriers_other : b,
    )
    const analytics = getPortalAnalyticsContext()
    trackPortalEvent("registration_submit", {
      metadata: {
        step,
        persona: data.persona,
        referral_source: data.referral_source,
      },
    })

    const result = await signUp({
      email: data.email,
      password: data.password,
      first_name: data.first_name,
      last_name: data.last_name,
      country: data.country,
      state: data.state,
      city: data.city,
      city_lat: data.city_lat,
      city_lng: data.city_lng,
      persona: data.persona,
      affiliation: data.affiliation || null,
      school: data.school || null,
      field: data.field,
      psychedelic_field_status: data.field_status,
      psychedelic_field_barriers: barriers,
      role_and_goals: data.role_and_goals,
      inspiration: data.inspiration,
      support_needs: data.support_needs,
      referral_source: data.referral_source,
      referral_source_other: referralSourceNeedsDetail(data.referral_source)
        ? data.referral_source_other.trim()
        : null,
    }, registrationDestination(redirectTo), analytics)

    if (result?.error) {
      setGlobalError(result.error)
      setLoading(false)
    }
  }

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-4 sm:px-6 sm:py-12">
      <NeuralBackground avoidRef={contentRef} />
      <div ref={contentRef} className="relative z-10 w-full max-w-lg rounded-2xl bg-white px-4 py-5 sm:px-8 sm:py-8">
        <div className="mb-5 text-center">
          <Image src={icon} alt="Intercollegiate Psychedelics Network" height={40} width={40} className="mx-auto h-9 w-auto" />
          <h1 className="mt-2 text-2xl font-bold text-zinc-900">Create your account</h1>
        </div>

        {eventPath && <div className="mb-4 rounded-xl bg-zinc-50 p-3 text-sm leading-6 text-zinc-700">
          <p>Your event RSVP is already confirmed. Creating an IPN account is optional.</p>
          <Link href={eventPath} className="inline-flex min-h-11 items-center font-medium text-ipn underline">Back to event</Link>
        </div>}

        <div
          role="progressbar"
          aria-label="Registration progress"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step}
          className="grid grid-cols-4 gap-1.5"
        >
          {STEPS.map((label, index) => (
            <span key={label} className={`h-1 rounded-full ${index < step ? "bg-ipn" : "bg-zinc-200"}`} />
          ))}
        </div>

        <form
          noValidate
          aria-labelledby="registration-step-heading"
          onSubmit={(event) => {
            event.preventDefault()
            if (loading) return
            if (step < STEPS.length) next()
            else void submit()
          }}
        >
          <h2
            ref={stepHeadingRef}
            id="registration-step-heading"
            tabIndex={-1}
            className="mb-4 mt-2 text-sm font-medium text-zinc-600 outline-none"
          >
            Step {step} of {STEPS.length}: {STEPS[step - 1]}
          </h2>
          {step === 1 && <StepAccount data={data} update={update} errors={errors} />}
          {step === 2 && (
            <StepLocation
              data={data}
              update={update}
              errors={errors}
              onVerifiedLocation={handleVerifiedLocation}
              onLocationStatus={() => {}}
            />
          )}
          {step === 3 && (
            <StepBackground data={data} update={update} updateBarriers={updateBarriers} errors={errors} />
          )}
          {step === 4 && <StepAbout data={data} update={update} errors={errors} />}

        {globalError && (
          <p role="alert" className="mt-4 text-sm text-red-700">{globalError}</p>
        )}

        {/* Navigation */}
        <div className="sticky bottom-0 -mx-4 mt-4 flex items-center justify-between gap-3 border-t border-zinc-200 bg-white px-4 py-3 sm:-mx-8 sm:mt-6 sm:px-8">
          {step > 1 ? (
            <button
              type="button"
              onClick={back}
              className="btn btn-quiet"
            >
              Back
            </button>
          ) : (
            <span />
          )}

          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? "Creating account…" : step < STEPS.length ? "Next" : "Create account"}
          </button>
        </div>
        </form>

        <p className="text-center text-sm text-zinc-600">
          Already have an account?{" "}
          <Link
            href={redirectTo ? `/login?next=${encodeURIComponent(redirectTo)}` : "/login"}
            className="inline-flex min-h-11 items-center font-medium text-ipn hover:underline sm:min-h-0"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

const subscribe = () => () => {}
const serverSnapshot = () => null
function RegistrationWithHandoff(props: RegistrationProps) {
  const params = useSearchParams()
  const raw = useSyncExternalStore(subscribe, readRegistrationHandoff, serverSnapshot)
  const handoff = params.get("from") === "event" ? parseRegistrationHandoff(raw) : null
  return <RegisterPageContent key={handoff ? raw : "standard"} {...props} initial={handoff?.identity ?? props.initial} eventPath={handoff?.eventPath ?? props.eventPath}/>
}

export default function RegistrationForm(props: RegistrationProps) {
  return (
    <Suspense>
      <RegistrationWithHandoff {...props} />
    </Suspense>
  )
}
