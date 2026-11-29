// Shared copy for the "Thanks for joining" email that goes to everyone who
// RSVP'd, members and guests alike. Replies are the feedback channel, so the
// email always replies to the IPN inbox, whatever EVENT_EMAIL_REPLY_TO says.

export const FEEDBACK_INBOX = "info@intercollegiatepsychedelics.net"

export const FEEDBACK_PROMPTS = {
  title: "Hit reply and tell us",
  items: [
    "What could we improve?",
    "Is there anything you would change about the event?",
    "What topics do you want to learn or hear more about?",
  ],
}

export function thanksSubject(title: string) {
  return `Thanks for joining ${title}`
}

export function thanksBody(title: string) {
  return [
    `Thank you for being part of ${title}. We hope you left with something useful, and maybe a new connection or two.`,
    "We’d love to hear how it went. Just reply to this email. A sentence or two is plenty, and the IPN team reads every response.",
  ]
}

export function feedbackMailto(title: string) {
  return `mailto:${FEEDBACK_INBOX}?subject=${encodeURIComponent(`Feedback: ${title}`)}`
}

/** When an event is over: its end time, or its start when no end is set. */
export function eventEndTime(event: { starts_at: string; ends_at?: string | null }) {
  return new Date(event.ends_at ?? event.starts_at).getTime()
}

/**
 * The thank-you goes out once the event ends. The scheduler runs every 10
 * minutes; anything older than this window is left alone so a deploy or an
 * outage never sends a stale "thanks" days later.
 */
export const THANKS_SEND_WINDOW_MS = 6 * 60 * 60 * 1000

/** The thank-you is due from the moment an event ends, for a few hours. */
export function postEventThanksDue(event: { starts_at: string; ends_at?: string | null }, now: Date) {
  const end = eventEndTime(event)
  const nowMs = now.getTime()
  return Number.isFinite(end) && end <= nowMs && nowMs - end < THANKS_SEND_WINDOW_MS
}
