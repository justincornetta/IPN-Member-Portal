"use server"

import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { WHATS_NEW_COOKIE, WHATS_NEW_MAX_DAYS, WHATS_NEW_SEEN_KEY, WHATS_NEW_VISIT_HOURS } from "./since"

async function remember(since: string) {
  const jar = await cookies()
  jar.set(WHATS_NEW_COOKIE, since, {
    path: "/dashboard",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: WHATS_NEW_VISIT_HOURS * 3600,
  })
}

type Result = { error?: string }

async function stampLastVisit(): Promise<Result> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Not authenticated" }
  const { error } = await supabase.auth.updateUser({ data: { [WHATS_NEW_SEEN_KEY]: new Date().toISOString() } })
  return error ? { error: error.message } : {}
}

/**
 * Starts a visit: keeps today's list steady across refreshes and records now
 * as the member's last visit, so next time counts from here.
 */
export async function beginWhatsNewVisit(since: string): Promise<Result> {
  const at = Date.parse(since)
  const now = Date.now()
  if (!Number.isFinite(at) || at > now || at < now - WHATS_NEW_MAX_DAYS * 86_400_000) return { error: "Invalid start" }
  const result = await stampLastVisit()
  if (result.error) return result
  await remember(new Date(at).toISOString())
  return {}
}

/** "Mark all as seen": the list empties now and stays empty until something new arrives. */
export async function markWhatsNewSeen(): Promise<Result> {
  const result = await stampLastVisit()
  if (result.error) return result
  await remember(new Date().toISOString())
  return {}
}
