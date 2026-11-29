import { cookies } from "next/headers"
import type { User } from "@supabase/supabase-js"
import { readWhatsNewVisit, resolveWhatsNewSince, WHATS_NEW_COOKIE, WHATS_NEW_SEEN_KEY } from "./since"

/** Where this member's "What's new" starts, shared by Home and the What's new page. */
export async function whatsNewWindow(user: User, now: string) {
  return resolveWhatsNewSince({
    visitSince: readWhatsNewVisit((await cookies()).get(WHATS_NEW_COOKIE)?.value, user.id),
    seenAt: user.user_metadata?.[WHATS_NEW_SEEN_KEY],
    joinedAt: user.created_at,
    now,
  })
}
