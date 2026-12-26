"use client"

import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { onboardingFoundationAdapter } from "./foundation-adapter"
import { whatsappChannels } from "./channels"
import { getPortalAnalyticsContext } from "@/lib/portal-analytics/client"
import { saveOnboardingFlowProgress } from "@/lib/onboarding/actions"
import type { WhatsAppChannelId } from "./types"

type QrState =
  | { status: "loading" }
  | { status: "ready"; imageSrc: string; expiresAt: string }
  | { status: "error" }

type JoinErrorState = {
  id: WhatsAppChannelId
  reason: "handoff" | "popup"
}

// The QR code is for people reading on a computer. Matches the md: breakpoint below.
const PHONE_QUERY = "(max-width: 767px)"

export function WhatsAppLanding({ mode = "onboarding" }: {
  /** portal: the member's WhatsApp page inside the dashboard, without onboarding steps. */
  mode?: "onboarding" | "portal"
} = {}) {
  const inPortal = mode === "portal"
  const handoffSource = inPortal ? "portal-whatsapp" : "onboarding"
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<WhatsAppChannelId>("general")
  const [joiningId, setJoiningId] = useState<WhatsAppChannelId | null>(null)
  const [joinError, setJoinError] = useState<JoinErrorState | null>(null)
  const [qrState, setQrState] = useState<QrState>({ status: "loading" })
  const [qrAttempt, setQrAttempt] = useState(0)
  const [continuing, setContinuing] = useState(false)
  const requestSequence = useRef(0)
  const selected = whatsappChannels.find((channel) => channel.id === selectedId)!

  useEffect(() => {
    if (window.matchMedia(PHONE_QUERY).matches) return
    const sequence = ++requestSequence.current
    let refreshTimer: number | undefined
    onboardingFoundationAdapter
      .resolveWhatsAppQrTarget({
        kind: "permanent",
        slug: selectedId,
        source: handoffSource,
        surface: "desktop_qr_scan",
        sessionId: getPortalAnalyticsContext().sessionId,
      })
      .then((target) => {
        if (sequence !== requestSequence.current) return
        setQrState({ status: "ready", imageSrc: target.imageSrc, expiresAt: target.expiresAt })
        const refreshIn = Math.max(5_000, Date.parse(target.expiresAt) - Date.now() - 60_000)
        refreshTimer = window.setTimeout(() => {
          setQrState({ status: "loading" })
          setQrAttempt((attempt) => attempt + 1)
        }, refreshIn)
      })
      .catch(() => {
        if (sequence === requestSequence.current) setQrState({ status: "error" })
      })

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer)
    }
  }, [selectedId, qrAttempt, handoffSource])

  useEffect(() => {
    if (inPortal) return
    void saveOnboardingFlowProgress({ flow: "whatsapp", currentStep: "channels" })
  }, [inPortal])

  function selectChannel(id: WhatsAppChannelId) {
    if (id === selectedId) {
      setJoinError(null)
      return
    }

    setQrState({ status: "loading" })
    setSelectedId(id)
    setJoinError(null)
  }

  function handleChannelKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(event.key)) return
    event.preventDefault()
    const direction = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1
    const nextIndex = (index + direction + whatsappChannels.length) % whatsappChannels.length
    selectChannel(whatsappChannels[nextIndex].id)
    const radios = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[role='radio']")
    radios?.[nextIndex]?.focus()
  }

  async function handleJoin(
    event: React.MouseEvent<HTMLAnchorElement>,
    id: WhatsAppChannelId,
  ) {
    event.preventDefault()
    if (joiningId !== null) return

    const handoffWindow = window.open("about:blank", "_blank")
    if (!handoffWindow) {
      setJoinError({ id, reason: "popup" })
      return
    }

    handoffWindow.opener = null
    setJoiningId(id)
    setJoinError(null)

    try {
      const result = await onboardingFoundationAdapter.issueWhatsAppHandoff({
        kind: "permanent",
        slug: id,
        source: handoffSource,
        surface: window.matchMedia(PHONE_QUERY).matches ? "mobile_direct" : "desktop_direct",
        sessionId: getPortalAnalyticsContext().sessionId,
      })
      handoffWindow.location.replace(
        new URL(result.handoffPath, window.location.origin).toString(),
      )
      setJoiningId(null)
    } catch {
      handoffWindow.close()
      setJoiningId(null)
      setJoinError({ id, reason: "handoff" })
    }
  }

  const continueToDashboard = useCallback(async () => {
    if (continuing) return
    setContinuing(true)
    try {
      await saveOnboardingFlowProgress({ flow: "whatsapp", currentStep: "continued" })
    } finally {
      setContinuing(false)
      router.push("/dashboard")
    }
  }, [continuing, router])

  function joinErrorMessage(id: WhatsAppChannelId) {
    if (joinError?.id !== id) return null
    return joinError.reason === "popup"
      ? "Allow new tabs for this site, then try again."
      : "The channel could not be opened. Try again."
  }

  const errorMessage = joinErrorMessage(selected.id)

  return (
    <section
      aria-label="Choose an IPN WhatsApp channel"
      className="grid overflow-hidden rounded-2xl border border-zinc-200 bg-white md:grid-cols-[minmax(0,1fr)_19rem]"
    >
      <div className="flex flex-col p-3 sm:p-4">
        <div role="radiogroup" aria-label="WhatsApp channels" className="flex flex-col gap-1">
          {whatsappChannels.map((channel, index) => {
            const isSelected = selectedId === channel.id
            return (
              <button
                key={channel.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected ? 0 : -1}
                disabled={joiningId !== null}
                onClick={() => selectChannel(channel.id)}
                onKeyDown={(event) => handleChannelKeyDown(event, index)}
                className={`flex items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors disabled:cursor-wait ${
                  isSelected ? "bg-ipn-soft" : "hover:bg-zinc-50"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border-2 ${
                    isSelected ? "border-ipn" : "border-zinc-400"
                  }`}
                >
                  {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-ipn" />}
                </span>
                <span>
                  <span className="block text-base font-semibold text-zinc-900">{channel.name}</span>
                  <span className="block text-[15px] leading-6 text-zinc-600">{channel.description}</span>
                </span>
              </button>
            )
          })}
        </div>
        <p aria-live="polite" className="mt-3 border-t border-zinc-200 px-3 pt-3 text-[15px] leading-6 text-zinc-700">
          <span className="font-semibold text-zinc-900">What to post first:</span> {selected.prompt}
        </p>
      </div>

      <div className="flex flex-col items-center gap-3 border-t border-zinc-200 p-4 md:border-l md:border-t-0 md:p-5">
        <div className="hidden flex-col items-center gap-1 md:flex" aria-live="polite">
          <div className="flex h-44 w-44 items-center justify-center">
            {qrState.status === "ready" ? (
              <Image src={qrState.imageSrc} alt={`QR code for the IPN ${selected.name} WhatsApp channel`} width={176} height={176} loading="eager" />
            ) : qrState.status === "error" ? (
              <div className="flex flex-col items-center gap-2 text-center text-sm text-zinc-700" role="alert">
                <p>The QR code could not be loaded.</p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setQrState({ status: "loading" })
                    setQrAttempt((attempt) => attempt + 1)
                  }}
                >
                  Try again
                </button>
              </div>
            ) : (
              <div className="h-40 w-40 rounded-xl bg-zinc-100">
                <span className="sr-only">Loading QR code…</span>
              </div>
            )}
          </div>
          <p className="text-sm text-zinc-600">Scan with your phone, or</p>
        </div>
        <a
          className={`btn btn-primary w-full ${joiningId !== null ? "opacity-60" : ""}`}
          href={selected.redirectPath}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={joiningId !== null}
          onClick={(event) => handleJoin(event, selected.id)}
        >
          {joiningId === selected.id ? "Opening WhatsApp…" : `Join ${selected.name}`}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        {errorMessage && <p className="text-sm text-red-700" role="alert">{errorMessage}</p>}
        {!inPortal && (
          <a
            href="/dashboard"
            aria-disabled={continuing}
            className="btn btn-secondary w-full"
            onClick={(event) => {
              event.preventDefault()
              void continueToDashboard()
            }}
          >
            {continuing ? "Opening member portal…" : "Continue to member portal"}
          </a>
        )}
      </div>
    </section>
  )
}
