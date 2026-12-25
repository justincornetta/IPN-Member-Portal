import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { memberStage } from "@/lib/directory/presentation"
import { createAdminClient } from "@/lib/supabase/admin"
import { bulletinToday, BULLETIN_KINDS, type BulletinAuthor, type BulletinKind, type BulletinPost, type BulletinPostWithAuthor, type ReportReason } from "./posts"

const POST_FIELDS = "id, author_id, kind, title, body, link_url, who_can_join, time_needed, ethics_approval, closes_on, status, review_note, published_at, broadcast_at, created_at, updated_at"
const PAGE = 100

/**
 * Who wrote each post. Posting is public to members, so an author's name shows
 * even when they are hidden from the directory. Nothing beyond what a card
 * needs leaves this function. Banned members are left out, and their posts
 * with them.
 */
export async function bulletinAuthors(ids: string[]) {
  const unique = [...new Set(ids)]
  if (!unique.length) return new Map<string, BulletinAuthor>()
  const { data, error } = await createAdminClient()
    .from("profiles")
    .select("id, first_name, last_name, avatar_url, school, affiliation, persona, is_discoverable, is_banned")
    .in("id", unique)
  if (error) throw new Error(error.message)
  return new Map((data ?? []).filter((row) => !row.is_banned).map((row) => {
    const firstName = row.first_name?.trim() || "An IPN member"
    return [row.id as string, {
      id: row.id,
      firstName,
      name: [row.first_name, row.last_name].map((part) => part?.trim()).filter(Boolean).join(" ") || "An IPN member",
      avatarUrl: row.avatar_url,
      context: row.affiliation?.trim() || row.school?.trim() || memberStage(row.persona) || null,
      isDiscoverable: row.is_discoverable === true,
    } satisfies BulletinAuthor]
  }))
}

async function withAuthors(posts: BulletinPost[]): Promise<BulletinPostWithAuthor[]> {
  const authors = await bulletinAuthors(posts.map((post) => post.author_id))
  return posts.flatMap((post) => {
    const author = authors.get(post.author_id)
    return author ? [{ ...post, author }] : []
  })
}

/** Approved posts, newest first. Posts past their closing date drop off. */
export async function loadPublishedPosts(supabase: SupabaseClient, options: { kind?: BulletinKind | null; limit?: number } = {}) {
  let query = supabase
    .from("bulletin_posts")
    .select(POST_FIELDS)
    .eq("status", "published")
    .or(`closes_on.is.null,closes_on.gte.${bulletinToday()}`)
    .order("published_at", { ascending: false })
    .limit(options.limit ?? PAGE)
  if (options.kind) query = query.eq("kind", options.kind)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return withAuthors((data ?? []) as BulletinPost[])
}

export async function loadOwnPosts(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("bulletin_posts")
    .select(POST_FIELDS)
    .eq("author_id", userId)
    .order("created_at", { ascending: false })
    .limit(PAGE)
  if (error) throw new Error(error.message)
  return withAuthors((data ?? []) as BulletinPost[])
}

/** RLS decides what a member can open; leadership can also open posts awaiting review. */
export async function loadPost(supabase: SupabaseClient, id: string, isAdmin: boolean) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const client = isAdmin ? createAdminClient() : supabase
  const { data, error } = await client.from("bulletin_posts").select(POST_FIELDS).eq("id", id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  return (await withAuthors([data as BulletinPost]))[0] ?? null
}

export type InterestedMember = { id: string; name: string; email: string | null; avatarUrl: string | null; context: string | null; at: string }

/** Only call for the post's author. */
export async function loadInterestedMembers(supabase: SupabaseClient, postId: string): Promise<InterestedMember[]> {
  const { data, error } = await supabase
    .from("bulletin_interests")
    .select("user_id, created_at")
    .eq("post_id", postId)
    .order("created_at", { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as { user_id: string; created_at: string }[]
  if (!rows.length) return []
  const ids = rows.map((row) => row.user_id)
  const [authors, emails] = await Promise.all([
    bulletinAuthors(ids),
    createAdminClient().from("profiles").select("id, email").in("id", ids),
  ])
  const emailById = new Map((emails.data ?? []).map((row) => [row.id as string, row.email as string | null]))
  return rows.flatMap((row) => {
    const member = authors.get(row.user_id)
    return member ? [{ id: member.id, name: member.name, avatarUrl: member.avatarUrl, context: member.context, email: emailById.get(member.id) ?? null, at: row.created_at }] : []
  })
}

export type ReviewItem = BulletinPostWithAuthor & { reports: { reason: ReportReason; count: number }[] }

/** Leadership only: the caller must have checked the viewer's role. */
export async function loadReviewQueue(): Promise<{ pending: ReviewItem[]; reported: ReviewItem[] }> {
  const admin = createAdminClient()
  const [pendingResult, reportResult] = await Promise.all([
    admin.from("bulletin_posts").select(POST_FIELDS).eq("status", "pending").order("updated_at", { ascending: true }).limit(PAGE),
    admin.from("bulletin_reports").select("post_id, reason").is("resolved_at", null).limit(500),
  ])
  if (pendingResult.error) throw new Error(pendingResult.error.message)
  if (reportResult.error) throw new Error(reportResult.error.message)

  const reasons = new Map<string, Map<ReportReason, number>>()
  for (const report of (reportResult.data ?? []) as { post_id: string; reason: ReportReason }[]) {
    const counts = reasons.get(report.post_id) ?? new Map<ReportReason, number>()
    counts.set(report.reason, (counts.get(report.reason) ?? 0) + 1)
    reasons.set(report.post_id, counts)
  }
  const reportedResult = reasons.size
    ? await admin.from("bulletin_posts").select(POST_FIELDS).in("id", [...reasons.keys()]).eq("status", "published")
    : { data: [], error: null }
  if (reportedResult.error) throw new Error(reportedResult.error.message)

  const attach = (posts: BulletinPostWithAuthor[]): ReviewItem[] => posts.map((post) => ({
    ...post,
    reports: [...(reasons.get(post.id) ?? [])].map(([reason, count]) => ({ reason, count })),
  }))
  const [pending, reported] = await Promise.all([
    withAuthors((pendingResult.data ?? []) as BulletinPost[]),
    withAuthors((reportedResult.data ?? []) as BulletinPost[]),
  ])
  return { pending: attach(pending), reported: attach(reported) }
}

export async function loadEmailKinds(supabase: SupabaseClient, userId: string): Promise<BulletinKind[]> {
  const { data } = await supabase.from("bulletin_email_preferences").select("kinds").eq("user_id", userId).maybeSingle()
  return (data?.kinds as BulletinKind[] | undefined) ?? [...BULLETIN_KINDS]
}
