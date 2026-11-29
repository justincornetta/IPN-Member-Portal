import { buildGoogleCalendarUrl, buildOutlookCalendarUrl, formatEventDateTime } from "../events/calendar"
import type { EventRecord } from "../events/types"
import {
  absoluteImageUrl,
  renderBrandEmail,
  renderBrandText,
  type BrandEmail,
  type BrandEmailDetail,
  type BrandEmailLink,
} from "../email/brand-email"
import { FEEDBACK_PROMPTS, feedbackMailto, thanksBody, thanksSubject } from "../events/post-event"
import type { GuestEmailKind, GuestRegistration } from "./domain"
import { safeWebUrl } from "./domain"

export { escapeHtml } from "../email/brand-email"

type GuestEmailInput = {
  kind: GuestEmailKind
  event: EventRecord
  guest: GuestRegistration
  site: string
  token: string
  /** False once the guest has an IPN account, so the Join IPN invite is left out. */
  invite?: boolean
}

function isOnline(event: EventRecord) {
  if (event.join_url) return true
  const location = `${event.location_label ?? ""} ${event.location_details ?? ""}`
  return !location.trim() || /online|zoom|virtual|google meet|teams/i.test(location)
}

// Guests use the same Brand v1 layout as members. They have no portal login, so
// every link points at a public page or at their private RSVP link instead of /dashboard.
export function renderGuestEmail({ kind, event, guest, site, token, invite = true }: GuestEmailInput) {
  const manageUrl = site + "/events/rsvp/" + encodeURIComponent(token)
  const unsubscribeUrl = manageUrl + "?action=unsubscribe"
  const eventPage = site + "/events/" + encodeURIComponent(event.slug)
  const registerUrl = site + "/register?next=" + encodeURIComponent("/events/" + event.slug)
  const join = safeWebUrl(event.join_url)
  const online = isOnline(event)
  const when = formatEventDateTime(event.starts_at, event.ends_at, event.timezone)
  const image = absoluteImageUrl(event.thumbnail_url, site)
  const calendarEvent = { ...event, join_url: join, url: eventPage }
  const calendar: BrandEmailLink[] = [
    { label: "Google Calendar", href: buildGoogleCalendarUrl(calendarEvent) },
    { label: "Apple Calendar", href: site + "/api/events/" + encodeURIComponent(event.slug) + "/calendar" },
    { label: "Outlook", href: buildOutlookCalendarUrl(calendarEvent) },
  ]
  const details: BrandEmailDetail[] = [
    { label: "When", value: when },
    { label: "Where", value: event.location_label ?? event.location_details ?? "Online" },
    ...(event.speakers?.trim() ? [{ label: "With", value: event.speakers.trim() }] : []),
    ...(join
      ? [{ label: "Join link", value: join, href: join }]
      : online ? [{ label: "Join link", value: "We’ll email it before the event starts" }] : []),
  ]
  const manageLink = { label: "View or cancel your RSVP", href: manageUrl }
  const unsubscribeLink = { label: "Unsubscribe from follow-ups", href: unsubscribeUrl }
  const joinCallout = invite
    ? {
        title: "Join IPN, it’s free",
        body: "Members RSVP in one tap, see every upcoming event, and meet students and early-career professionals across the psychedelic field.",
        link: { label: "Create your free account", href: registerUrl },
      }
    : null
  const base = {
    greeting: `Hi ${guest.first_name},`,
    image: image ? { src: image, alt: event.title } : null,
    home: { label: "Event page", href: eventPage },
  }
  const reason = "You’re receiving this because you RSVP’d as a guest for this IPN event."

  let email: BrandEmail & { subject: string }
  let marketing = false
  if (kind === "rsvp_confirmation") {
    email = {
      ...base,
      subject: "RSVP confirmed: " + event.title,
      preview: `You’re registered for ${event.title}.`,
      eyebrow: "You’re going",
      headline: event.title,
      body: [
        "You’re registered. No IPN account is needed to attend.",
        online
          ? "We’ll email you 24 hours and 1 hour before it starts, with the join link."
          : "We’ll email you a reminder 24 hours and 1 hour before it starts.",
      ],
      calendar,
      details,
      primary: join ? { label: "Join event", href: join } : { label: "View your RSVP", href: manageUrl },
      secondary: join ? [manageLink] : [],
      callout: joinCallout,
      closing: ["Questions? Reply to this email or write to info@intercollegiatepsychedelics.net.", "See you there!"],
      receiptReason: reason,
      footerLinks: [manageLink],
    }
  } else if (kind === "reminder_24h" || kind === "reminder_1h") {
    const soon = kind === "reminder_1h"
    email = {
      ...base,
      subject: (soon ? "Starting soon: " : "Tomorrow: ") + event.title,
      preview: soon ? `${event.title} is starting soon.` : `${event.title} is coming up tomorrow.`,
      eyebrow: soon ? "Starting soon" : "Tomorrow",
      headline: event.title,
      body: soon
        ? [join ? "Your IPN event starts soon. Use the button below when you’re ready to join." : "Your IPN event starts soon. Your RSVP page has the latest joining details."]
        : ["A quick reminder that your IPN event is tomorrow.", ...(online ? ["We’ll send one more reminder an hour before it starts."] : [])],
      calendar: soon ? [] : calendar,
      details,
      primary: join ? { label: "Join event", href: join } : { label: "View joining details", href: manageUrl },
      secondary: [manageLink],
      closing: soon ? [] : ["See you there!"],
      receiptReason: reason,
      footerLinks: [manageLink],
    }
  } else if (kind === "post_event_thanks") {
    marketing = invite
    email = {
      ...base,
      subject: thanksSubject(event.title),
      preview: "We’d love to hear how it went. Just hit reply.",
      eyebrow: "Thanks for joining",
      headline: event.title,
      body: thanksBody(event.title),
      prompts: FEEDBACK_PROMPTS,
      primary: { label: "Reply with feedback", href: feedbackMailto(event.title) },
      callout: joinCallout,
      closing: ["Thanks again for coming. We hope to see you at the next one!"],
      receiptReason: reason,
      footerLinks: invite ? [unsubscribeLink] : [],
    }
  } else {
    // membership_followup, and the older opt-in membership_invitation.
    marketing = true
    email = {
      ...base,
      subject: "Come to the next one as an IPN member",
      preview: "IPN membership is free. Here’s what you get.",
      eyebrow: "From IPN",
      headline: "Keep the conversation going",
      body: [
        `Thanks again for joining ${event.title}. If it was your kind of thing, there’s a lot more where that came from.`,
        "IPN membership is free. Members RSVP to events in one tap, get reminders and recordings, and connect with students and early-career professionals in psychedelic science, medicine and policy.",
      ],
      primary: { label: "Join IPN, it’s free", href: registerUrl },
      closing: ["Not for you right now? No problem. This is the last note we’ll send about joining."],
      receiptReason: reason,
      footerLinks: [unsubscribeLink],
    }
  }

  const { subject, ...layout } = email
  return {
    subject,
    html: renderBrandEmail(layout, site),
    text: renderBrandText(layout),
    ...(marketing ? { headers: {
      "List-Unsubscribe": "<" + site + "/api/events/guest-preferences?token=" + encodeURIComponent(token) + ">",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    } } : {}),
  }
}
