"use server"

import { revalidatePath } from "next/cache"
import { verifyAdmin } from "@/lib/admin/actions"
import {
  notifyBulletinAuthor,
  notifyBulletinInterest,
  queueBulletinBroadcast,
} from "@/lib/member-notifications/email-service"
import { sendBulletinSlackNotification } from "@/lib/slack/bulletin"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { bulletinBroadcastEnabled } from "./config"
import { bulletinAuthors } from "./load"
import { isBulletinKind, REPORT_REASONS, validateBulletinInput, type BulletinErrors, type BulletinInput, type BulletinKind, type BulletinPost, type ReportReason } from "./posts"

const MAX_WAITING = 5
const TRY_AGAIN = "That didn't save. Please try again."

type Result = { error?: string }

async function viewer() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

function refresh(id?: string) {
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/bulletin")
  if (id) revalidatePath(`/dashboard/bulletin/${id}`)
}

/** Creates a post, or saves changes to one. Either way it waits for review. */
export async function submitBulletinPost(
  input: BulletinInput,
  postId?: string,
): Promise<{ id: string } | { error?: string; fields?: BulletinErrors }> {
  const { supabase, user } = await viewer()
  if (!user) return { error: "Sign in again to post." }
  const { errors, row } = validateBulletinInput(input)
  if (!row) return { fields: errors }

  let id = postId
  if (postId) {
    const { data, error } = await supabase
      .from("bulletin_posts")
      .update({ ...row, status: "pending", updated_at: new Date().toISOString() })
      .eq("id", postId)
      .eq("author_id", user.id)
      .select("id")
      .maybeSingle()
    if (error) console.error("[bulletin] update failed:", error.message)
    if (error || !data) return { error: error ? TRY_AGAIN : "This post can no longer be edited." }
  } else {
    const { count, error: countError } = await supabase
      .from("bulletin_posts")
      .select("id", { count: "exact", head: true })
      .eq("author_id", user.id)
      .eq("status", "pending")
    if (countError) return { error: TRY_AGAIN }
    if ((count ?? 0) >= MAX_WAITING) return { error: `You have ${MAX_WAITING} posts waiting for review. Please wait for one to be approved first.` }
    const { data, error } = await supabase
      .from("bulletin_posts")
      .insert({ ...row, author_id: user.id })
      .select("id")
      .single()
    if (error || !data) {
      console.error("[bulletin] insert failed:", error?.message)
      return { error: TRY_AGAIN }
    }
    id = data.id as string
  }

  const author = (await bulletinAuthors([user.id])).get(user.id)
  await sendBulletinSlackNotification(postId ? "edited" : "submitted", { id: id!, kind: row.kind, title: row.title, author: author?.name ?? "An IPN member" })
  refresh(id)
  return { id: id! }
}

export async function deleteBulletinPost(id: string): Promise<Result> {
  const { supabase, user } = await viewer()
  if (!user) return { error: "Sign in again to delete this post." }
  const { data, error } = await supabase.from("bulletin_posts").delete().eq("id", id).eq("author_id", user.id).select("id")
  if (error || !data?.length) return { error: "That post couldn't be deleted. Please try again." }
  refresh()
  return {}
}

/** Shares the member's name and email with a study's author, or takes it back. */
export async function setBulletinInterest(postId: string, interested: boolean): Promise<Result> {
  const { supabase, user } = await viewer()
  if (!user) return { error: "Sign in again to continue." }
  if (!interested) {
    const { error } = await supabase.from("bulletin_interests").delete().eq("post_id", postId).eq("user_id", user.id)
    if (error) return { error: TRY_AGAIN }
  } else {
    const { error } = await supabase.from("bulletin_interests").insert({ post_id: postId, user_id: user.id })
    // 23505: they had already said so, which is the state they want.
    if (error && error.code !== "23505") return { error: "This study isn't taking interest right now." }
    if (!error) await notifyBulletinInterest(postId, user.id)
  }
  refresh(postId)
  return {}
}

export async function reportBulletinPost(postId: string, reason: ReportReason): Promise<Result> {
  const { supabase, user } = await viewer()
  if (!user) return { error: "Sign in again to report this post." }
  const label = REPORT_REASONS.find(([value]) => value === reason)?.[1]
  if (!label) return { error: "Choose a reason." }
  const { error } = await supabase.from("bulletin_reports").insert({ post_id: postId, reporter_id: user.id, reason })
  if (error && error.code !== "23505") return { error: "That report didn't go through. Please try again." }
  if (!error) {
    const { data } = await supabase.from("bulletin_posts").select("id, kind, title, author_id").eq("id", postId).maybeSingle()
    if (data) {
      const author = (await bulletinAuthors([data.author_id])).get(data.author_id)
      await sendBulletinSlackNotification("reported", { id: postId, kind: data.kind as BulletinKind, title: data.title, author: author?.name ?? "An IPN member", note: label })
    }
  }
  return {}
}

export async function saveBulletinEmailKinds(kinds: BulletinKind[]): Promise<Result> {
  const { supabase, user } = await viewer()
  if (!user) return { error: "Sign in again to change this." }
  const { error } = await supabase
    .from("bulletin_email_preferences")
    .upsert({ user_id: user.id, kinds: [...new Set(kinds)].filter(isBulletinKind), updated_at: new Date().toISOString() }, { onConflict: "user_id" })
  if (error) return { error: TRY_AGAIN }
  revalidatePath("/dashboard/bulletin")
  return {}
}

/* ── Leadership ─────────────────────────────────────────────── */

export type ReviewResult = Result & { message?: string }

/**
 * Publishes a waiting post and, the first time, emails members. `version` is
 * the updated_at the reviewer was looking at, so an edit made while they were
 * reading is never approved unseen.
 */
export async function approveBulletinPost(id: string, version: string): Promise<ReviewResult> {
  const auth = await verifyAdmin()
  if ("error" in auth) return { error: "Only IPN leadership can review posts." }
  const admin = createAdminClient()
  const { data: current, error: readError } = await admin.from("bulletin_posts").select("*").eq("id", id).maybeSingle()
  if (readError) return { error: TRY_AGAIN }
  if (!current || current.status !== "pending") return { error: "This post is no longer waiting for review." }

  const now = new Date().toISOString()
  const { data, error } = await admin
    .from("bulletin_posts")
    .update({ status: "published", published_at: current.published_at ?? now, reviewed_by: auth.userId, reviewed_at: now, review_note: null })
    .eq("id", id)
    .eq("status", "pending")
    .eq("updated_at", version)
    .select("*")
    .maybeSingle()
  if (error) return { error: TRY_AGAIN }
  if (!data) return { error: "The author changed this post while you were reading it. Refresh to see the latest version." }

  const post = data as BulletinPost
  let message = "Published."
  if (post.broadcast_at) message = "Published. Members were already emailed about this post, so no new email went out."
  else if (!bulletinBroadcastEnabled()) message = "Published on the bulletin. Email to members is switched off."
  else {
    try {
      const result = await queueBulletinBroadcast(id)
      if (result.mode === "off") message = "Published on the bulletin. Email to members is switched off."
      else {
        await admin.from("bulletin_posts").update({ broadcast_at: now }).eq("id", id)
        message = `Published. An email to ${result.queued} ${result.queued === 1 ? "member" : "members"} goes out in the next few minutes.`
      }
    } catch (queueError) {
      console.error("[bulletin] broadcast failed:", queueError instanceof Error ? queueError.message : queueError)
      message = "Published, but the email to members didn't go out. Ask the portal team to check the logs."
    }
  }
  await notifyBulletinAuthor("bulletin_post_approved", id, now)
  const author = (await bulletinAuthors([post.author_id])).get(post.author_id)
  await sendBulletinSlackNotification("published", { id, kind: post.kind, title: post.title, author: author?.name ?? "An IPN member" })
  refresh(id)
  return { message }
}

/** Declines a waiting post, or takes a published one down. The author gets the note. */
export async function rejectBulletinPost(id: string, note: string): Promise<ReviewResult> {
  const auth = await verifyAdmin()
  if ("error" in auth) return { error: "Only IPN leadership can review posts." }
  const reviewNote = note.trim()
  if (!reviewNote) return { error: "Tell the author why, so they know what to change." }
  if (reviewNote.length > 1000) return { error: "Keep the note under 1,000 characters." }
  const admin = createAdminClient()
  const now = new Date().toISOString()
  const { data: current } = await admin.from("bulletin_posts").select("status").eq("id", id).maybeSingle()
  if (current?.status !== "pending" && current?.status !== "published") return { error: "This post was already handled." }
  const { data, error } = await admin
    .from("bulletin_posts")
    .update({ status: current.status === "pending" ? "declined" : "removed", review_note: reviewNote, reviewed_by: auth.userId, reviewed_at: now })
    .eq("id", id)
    .eq("status", current.status)
    .select("id")
    .maybeSingle()
  if (error || !data) return { error: TRY_AGAIN }
  await admin.from("bulletin_reports").update({ resolved_at: now }).eq("post_id", id).is("resolved_at", null)
  await notifyBulletinAuthor("bulletin_post_declined", id, now)
  refresh(id)
  return { message: current.status === "pending" ? "Sent back to the author with your note." : "Taken down. The author has your note." }
}

/** Closes the reports on a post and leaves it up. */
export async function keepReportedPost(id: string): Promise<ReviewResult> {
  const auth = await verifyAdmin()
  if ("error" in auth) return { error: "Only IPN leadership can review posts." }
  const { error } = await createAdminClient()
    .from("bulletin_reports").update({ resolved_at: new Date().toISOString() }).eq("post_id", id).is("resolved_at", null)
  if (error) return { error: TRY_AGAIN }
  refresh(id)
  return { message: "Reports closed. The post stays up." }
}
