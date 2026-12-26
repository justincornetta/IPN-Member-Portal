"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { UserPlusIcon } from "@heroicons/react/24/outline"
import { completeOnboardingStep } from "@/lib/onboarding/actions"

const MEMBER_PORTAL_URL = "https://members.intercollegiatepsychedelics.net"

function buildInviteUrl() {
  const url = new URL("/register", MEMBER_PORTAL_URL)
  url.searchParams.set("utm_source", "member_portal")
  url.searchParams.set("utm_medium", "member_invite")
  url.searchParams.set("utm_campaign", "member_referral")
  return url.toString()
}

/** Shares the invite link, or copies it where sharing isn't available. */
export default function InviteFriendsButton({ id, className }: { id?: string; className?: string }) {
  const router = useRouter()
  const [copied, setCopied] = useState(false)
  const inviteUrl = useMemo(() => buildInviteUrl(), [])

  async function markInvited() {
    await completeOnboardingStep("invite")
    router.refresh()
  }

  async function shareInviteLink() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join the IPN Member Portal",
          text: "Join me in the Intercollegiate Psychedelics Network member portal.",
          url: inviteUrl,
        })
      } catch {
        // Closing the share sheet is not an error.
        return
      }
      await markInvited()
      return
    }
    if (!navigator.clipboard) return
    await navigator.clipboard.writeText(inviteUrl)
    await markInvited()
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <button id={id} type="button" onClick={shareInviteLink} className={className}>
      <UserPlusIcon aria-hidden="true" />
      <span aria-live="polite">{copied ? "Link copied" : "Invite friends"}</span>
    </button>
  )
}
