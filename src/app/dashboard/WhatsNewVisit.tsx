"use client"

import { useEffect, useRef } from "react"
import { beginWhatsNewVisit } from "@/lib/whats-new/actions"

/**
 * Starts a visit the first time Home or What's new opens after a sign-in:
 * records now as the member's last visit and keeps today's list steady while
 * they click around. Renders nothing.
 */
export default function WhatsNewVisit({ since, visitOpen }: { since: string; visitOpen: boolean }) {
  const began = useRef(false)
  useEffect(() => {
    if (visitOpen || began.current) return
    began.current = true
    void beginWhatsNewVisit(since)
  }, [since, visitOpen])
  return null
}
