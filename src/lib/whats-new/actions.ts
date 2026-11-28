"use server"

import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { WHATS_NEW_COOKIE, WHATS_NEW_MAX_DAYS, WHATS_NEW_SEEN_KEY, WHATS_NEW_VISIT_HOURS, whatsNewVisitValue } from "./since"

async function remember(userId: string, since: string) {
  const jar = await cookies()
  jar.set(WHATS_NEW_COOKIE, whatsNewVisitValue(userId, since), {
    path: "/dashboard",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: WHATS_NEW_VISIT_HOURS * 3600,
  })
}

type Result = { error?: string }

async function stampLastVisit(): Promise<Result & { userId?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Not authenticated" }
  const { error } = await supabase.auth.updateUser({ data: { [WHATS_NEW_SEEN_KEY]: new Date().toISOString() } })
  return error ? { error: error.message } : { userId: user.id }
}

/**
 * Starts a visit: keeps today's list steady across refreshes and records now
 * as the member's last visit, so next time counts from here.
 */
export async function beginWhatsNewVisit(since: string): Promise<Result> {
  const at = Date.parse(since)
  const now = Date.now()
  if (!Number.isFinite(at) || at > now || at < now - WHATS_NEW_MAX_DAYS * 86_400_000) return { error: "Invalid start" }
  const { error, userId } = await stampLastVisit()
  if (error || !userId) return { error: error ?? "Not authenticated" }
  await remember(userId, new Date(at).toISOString())
  return {}
}

/** "Mark all as seen": the list empties now and stays empty until something new arrives. */
export async function markWhatsNewSeen(): Promise<Result> {
  const { error, userId } = await stampLastVisit()
  if (error || !userId) return { error: error ?? "Not authenticated" }
  await remember(userId, new Date().toISOString())
  return {}
}
