/**
 * Emailing the whole membership is off until it is switched on, the same way
 * event registration reminders are. MEMBER_NOTIFICATION_MODE still decides
 * whether anything is really sent.
 */
export function bulletinBroadcastEnabled(env: Record<string, string | undefined> = process.env) {
  return env.BULLETIN_BROADCAST_ENABLED?.trim().toLowerCase() === "true"
}
