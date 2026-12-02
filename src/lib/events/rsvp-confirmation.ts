/** Join guidance for the post-RSVP sheet. The public page never shows a join button. */
export function joinInstructions(online: boolean, member: boolean, hasJoinLink: boolean) {
  if (!online) return "We’ll email your confirmation now and remind you 24 hours and 1 hour before it starts."
  if (member) {
    return hasJoinLink
      ? "Join with the link in your confirmation email, or from the event page in the portal starting 24 hours before it starts."
      : "We’ll email you the join link before the event starts. It will also open on the event page in the portal 24 hours before."
  }
  return hasJoinLink
    ? "Join with the link in your confirmation email. We’ll also include it in your reminder emails 24 hours and 1 hour before the event."
    : "We’ll email you the join link before the event starts."
}
