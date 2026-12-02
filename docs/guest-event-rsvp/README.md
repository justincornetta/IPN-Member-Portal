# Event RSVP and optional IPN registration

[PR #70](https://github.com/justincornetta/IPN-Member-Portal/pull/70) is prepared for production. Justin approved removing the hosted test experience on November 3, 2026. The PR is not merged. Existing portal styling and the complete event description are retained.

## How it works

1. Visitors choose **Have an account? Sign in & RSVP** or **New to IPN? RSVP as a guest** on the event page. Signed-in members RSVP with one click; existing registrants see confirmation.
2. Event-specific sign-in verifies the member and saves the RSVP automatically. Generic login does not enroll anyone. If login succeeds but saving fails, the member stays signed in and can retry.
3. Guests provide first name, last name and email. Saving queues confirmation and eligible reminders atomically, then opens a confirmation pop-up (close with the X, Escape or a backdrop tap) with Add to Calendar options and how-to-join instructions that point to the confirmation email. Members get the same pop-up, which also mentions the portal event page. After it closes, the landing card shows You're registered and Add to Calendar only; there is no Join event button on the public page, and Add to Calendar is not offered before RSVP. The private guest access page keeps its Join event link. Retries do not duplicate registrations.
4. **Join IPN free** opens existing four-step registration. A 30-minute tab-local handoff prefills editable name/email without placing personal details in the URL. Membership is optional; the RSVP remains saved independently. Verified email ownership is required before linking guest RSVPs to an account.
5. Guest RSVP is on by default for every event that can take portal RSVPs (migration `20261128193838`); admins can turn it off per event. The guest form explains the emails below, and follow-ups can be unsubscribed from at any time. Guests are not subscribed to future-event alerts or a newsletter.

## Email behavior

| Message | Timing | Audience |
| --- | --- | --- |
| Confirmation | Queued with RSVP; processing starts after the response | Every new guest RSVP |
| 24-hour reminder | 24 hours before the event; skipped if already passed | Active guests |
| 1-hour reminder | 1 hour before the event; skipped if already passed | Active guests |
| Thanks for joining (feedback by reply to info@) | When the event ends | Every active guest; includes a Join IPN invite unless they have an account. Members get the same thank-you from the member reminder run. |
| Join IPN follow-up | 3 days after event end | Guests without an account who have not unsubscribed |
| Membership invitation (retired) | 24 hours after event end | Only rows queued before Nov 28, 2026 |

The worker runs every ten minutes, so due messages may arrive up to one interval later. Signed management links allow viewing/canceling an RSVP and unsubscribing from follow-ups. Cancellation suppresses remaining event messages; unsubscribing leaves the RSVP and reminders active. Zoom attendance is not stored live, so the thank-you goes to everyone who RSVP'd.

The outbox persists an immutable payload and Resend idempotency key before sending. Leases prevent concurrent delivery; five failed attempts or 23 hours after first attempt require manual review. Converted guests retain their original ledger so member reminders do not double-send. Review uncertain deliveries in Resend before retrying; do not purge their ledger.

## Post-event emails, November 28

- Applied `supabase/migrations/20261128193838_guest_rsvp_default_and_post_event_emails.sql` to project `plgzakxecjlzepzeqiio` (the filename matches its recorded remote version; do not reapply). Guest RSVP now defaults on, the new email kinds and `unsubscribed_at` exist, and `register_guest_event` remains security definer with no anon/authenticated execute.
- Regenerated `GUEST_EVENT_TOKEN_SECRET` in Netlify Production. There were zero guest registrations at the time, so no existing links were affected.

## Production preparation completed November 3

- Applied the additive migration to Supabase project `plgzakxecjlzepzeqiio`. The repository filename matches its recorded remote version: `supabase/migrations/20261103123749_guest_event_rsvp.sql`. Do not reapply it to this project. New installations still need this migration; the older `supabase/schema.sql` bootstrap does not contain it.
- Verified RLS on all three guest tables and no anonymous/authenticated table access. Server-only RPCs, origin/input checks, a honeypot, persistent rate limits and signed management links protect the guest path. Rotating the signing key invalidates existing links.
- Saved `GUEST_EVENT_RSVP_ENABLED=true`, `GUEST_EVENT_EMAIL_MODE=live` and a random server signing secret in Netlify's **Production context only**. The secret uses plan-supported Builds/Functions/Runtime scopes; non-secret flags use all scopes. No deploy-preview values were added.
- Verified existing Supabase/Resend variables, canonical HTTPS site URL and event sender settings are present. The sender remains `IPN Events <events@members.intercollegiatepsychedelics.net>` with the IPN reply-to address.
- Enabled guest RSVP only for the published Global Psychedelic Week event. Other events remain opt-in. Recordings, ticket-required and external-registration events are excluded.
- Read-only checks found zero guest registrations and zero email jobs. No live RSVP, test account or email was created. The current production build lacks this feature; it activates after merge and deployment.

Production builds run `npm run release:check` before building. It checks required configuration and reads the required schema without changing data. Missing prerequisites stop publication. Netlify's `CONTEXT` may be absent inside functions, so delivery uses the Production-scoped email setting; explicitly non-production contexts still refuse guest sends. Background handlers retain the platform's deploy-preview guard.

## Hosted preview after cleanup

[Event landing page](https://deploy-preview-70--ipn-member-portal.netlify.app/events/global-psychedelic-week-so-you-want-to-be-a-psychedelic-professional)

The preview no longer has fixture events, sample passwords, fake sessions, test banners, simulated signup, an email inbox or special view query parameters. `/event-preview/emails`, `/join` and `/api/events/membership` are removed. Optional signup uses ordinary `/register`.

Guest enrollment is enabled only in Production, so its button is absent on the deploy preview. Ordinary member login, RSVP and registration use the connected backend. **The hosted preview is no longer a safe sandbox for test submissions.** Use local QA to exercise guest/member flows without side effects.

## Isolated local QA

```sh
npm ci
npm run qa:install
npm run qa:guest-events
```

For manual review run `npm run guest-events:dev`, then open http://localhost:4331/events/guest-rsvp-preview . Use `localhost`, matching the server's request origin. The runner creates an ignored `.qa-guest/` copy with fixture Supabase/action boundaries. It strips integration credentials, never copies `.env` files, intercepts account creation and never queues real email. Shipping code imports no mock modules.

Only in this local copy: `member@example.com` / `preview-password` exercises sign-in; `rsvp-retry@example.com` with the same password exercises partial-success retry. Browser tests set isolated cookies for other states. Query parameters cannot impersonate members. Registration uses the real UI; location lookup returns no candidates and final account creation is intercepted with a QA error. These substitutions are not deployed.

The fixture reproduces the November 3, 2026 event and expires after its end. Update timestamps for future QA. Location details and related events remain in production but are absent from the fixture.

## Verification and limits

Locked dependencies and browser runtime installed. Lint and production build pass. Seventy-three focused checks cover validation, transactional SQL, consent, verified-email linking, counts, cancellation rollback, leases, delivery deduplication, auth restrictions and existing registration/onboarding. Ten browser workflows cover 1440/1280/390px, full content, guest/member flows, focus/keyboard behavior, retries, duplicate submission, direct registration, short-phone scrolling and removed routes.

The migration passed PGlite tests before application. The release checker successfully read production schema using existing Supabase credentials; local placeholder email/signing values were used for that read-only exercise. Actual Production variable presence/scopes were verified separately through Netlify. Mock email tests do not establish inbox delivery, provider verification or live auth success. No live account/email test was performed. RSVP and conversion are not attendance measurements.

Fresh read-only visual review returned **GO** at all three widths, with local guest/member interaction and no browser warnings/errors. See [design review](design-qa.md). Historical concept/sandbox images remain as design history, not current instructions. Current evidence: [guest dialog](screenshots/1440-form.png), [member login](screenshots/1280-login-modal.png), [direct registration](screenshots/390-optional-signup.png).

## Release and undo

Merge remains Justin's decision. Luke's review is not required for auth or schema changes. Monitor failed/review email jobs and the scheduled function after release. Disabling global/per-event guest flags stops enrollment and guest delivery, so account for existing registrants first. Keep additive tables and the ledger during rollback. New production builds require enabled flags by design; roll back to the prior deployment if the feature must be withdrawn completely.
