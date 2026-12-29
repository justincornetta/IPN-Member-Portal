import { broadcastTitle, formatDay, KIND_COPY, type BulletinPost } from "./posts.ts"

/** Turns a post into the parts of an IPN email. Pure, so wording is testable. */

const EXCERPT = 420

export function excerpt(body: string, max = EXCERPT) {
  const flat = body.replace(/\s+/g, " ").trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40)).trimEnd()}…`
}

const facts = (post: BulletinPost) => [
  ...(post.who_can_join ? [{ label: "Who can join", value: post.who_can_join }] : []),
  ...(post.time_needed ? [{ label: "Time needed", value: post.time_needed }] : []),
  ...(post.ethics_approval ? [{ label: "Ethics approval", value: post.ethics_approval }] : []),
  ...(post.closes_on ? [{ label: post.kind === "opportunity" ? "Deadline" : "Open until", value: formatDay(post.closes_on) }] : []),
]

export function broadcastEmailContent(post: BulletinPost, authorName: string, recipientFirstName: string, postUrl: string) {
  const headline = broadcastTitle(post.kind, authorName)
  return {
    subject: `${headline}: ${post.title}`,
    preview: excerpt(post.body, 120),
    eyebrow: `IPN bulletin · ${KIND_COPY[post.kind].label}`,
    headline: post.title,
    greeting: `Hi ${recipientFirstName},`,
    body: [`${headline}.`, excerpt(post.body)],
    details: facts(post),
    buttonLabel: "Read the post",
    buttonUrl: postUrl,
    receiptReason: "You are receiving this because you have an IPN Member Portal account and get bulletin posts by email.",
  }
}

export function approvedEmailContent(post: BulletinPost, recipientFirstName: string, postUrl: string) {
  return {
    subject: `Your post is on the IPN bulletin: ${post.title}`,
    preview: "IPN leadership approved your post.",
    eyebrow: "Post approved",
    headline: post.title,
    greeting: `Hi ${recipientFirstName},`,
    body: ["Your post is approved and members can read it now. Open it to copy a message for WhatsApp or make changes."],
    buttonLabel: "See your post",
    buttonUrl: postUrl,
    receiptReason: "You are receiving this because you posted on the IPN bulletin.",
  }
}

export function declinedEmailContent(post: BulletinPost, recipientFirstName: string, postUrl: string) {
  const removed = post.status === "removed"
  return {
    subject: removed ? `Your bulletin post was taken down: ${post.title}` : `Your bulletin post needs a change: ${post.title}`,
    preview: removed ? "IPN leadership took your post down." : "IPN leadership sent your post back with a note.",
    eyebrow: removed ? "Post taken down" : "Post sent back",
    headline: post.title,
    greeting: `Hi ${recipientFirstName},`,
    body: [
      removed ? "IPN leadership took your post off the bulletin and left this note:" : "IPN leadership read your post and left this note:",
      post.review_note ?? "",
    ].filter(Boolean),
    afterDetails: [removed ? "Reply to this email if you have a question." : "Edit the post and send it again when you are ready."],
    buttonLabel: removed ? "See your post" : "Edit your post",
    buttonUrl: postUrl,
    receiptReason: "You are receiving this because you posted on the IPN bulletin.",
  }
}

export function interestEmailContent(post: BulletinPost, recipientFirstName: string, member: { name: string; context: string | null; email: string }, postUrl: string) {
  return {
    subject: `${member.name} is interested in your study`,
    preview: `${member.name} would like to hear more about ${post.title}.`,
    eyebrow: "Study interest",
    headline: post.title,
    greeting: `Hi ${recipientFirstName},`,
    body: [`${member.name} is interested in your study and agreed to share their email with you.`],
    person: { name: member.name, context: member.context },
    details: [{ label: "Email", value: member.email }],
    afterDetails: ["Please use this address only to talk about this study."],
    buttonLabel: "See everyone interested",
    buttonUrl: postUrl,
    receiptReason: "You are receiving this because you posted a study on the IPN bulletin.",
  }
}
