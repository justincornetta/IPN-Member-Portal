import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"

/**
 * The link in a bulletin email carries that email's random delivery id, so a
 * member can stop these emails without signing in. It can only ever turn them
 * off for the person the email was sent to.
 */
async function recipientFor(token: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)) return null
  const { data, error } = await createAdminClient()
    .from("member_notification_deliveries")
    .select("recipient_user_id")
    .eq("id", token)
    .eq("kind", "bulletin_post")
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data?.recipient_user_id as string | undefined) ?? null
}

export async function isBulletinUnsubscribeLink(token: string) {
  return Boolean(await recipientFor(token))
}

export async function unsubscribeFromBulletin(token: string) {
  const userId = await recipientFor(token)
  if (!userId) return false
  const { error } = await createAdminClient()
    .from("bulletin_email_preferences")
    .upsert({ user_id: userId, kinds: [], updated_at: new Date().toISOString() }, { onConflict: "user_id" })
  if (error) throw new Error(error.message)
  return true
}
