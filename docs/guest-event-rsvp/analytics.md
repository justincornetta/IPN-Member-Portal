# Event RSVP analytics

## What this answers

Admin → Analytics → Engagement → Zoom includes an **Event RSVP journey** report directly above **Zoom event detail**. It uses the existing filters at the top of the Zoom view; there are no separate RSVP date controls. It measures use of the public event landing-page flow while retaining existing portal styling. Its default view has one aggregate row per event. Open an event to compare guest RSVP, sign-in plus RSVP, and already signed-in paths, or search the member activity list by name/email. The member list shows sessions, paths, action counts, account creation and last activity (UTC). It helps identify submission failures and see whether guests continue to account registration.

The report is separate from the official combined RSVP total used in Slack and event records. A successful response can confirm an existing RSVP, so browser confirmations are not new attendee counts. Calendar clicks are intent signals, not attendance. Join-link clicks are no longer collected or shown (Dec 2026): the public landing page no longer offers a Join event button, so people join from the link in their email instead.

## Collection and reporting

1. The public event component records a landing view, form open, submission, confirmation or error. A signed-in member who already has an RSVP records that on the view (`alreadyRsvped: true`). A fresh RSVP still records `modal_open` and `modal_close` when the confirmation pop-up is shown or closed; those stages are kept for stored rows and are no longer shown in the report. Add to Calendar option clicks record `calendar` with a `calendarType` of `google`, `apple` or `outlook`, and may still include a `surface` of `confirmation_modal` or `landing_card`. The Add to Calendar opener itself is not counted. The optional membership signup link records `signup`.
2. The existing first-party analytics endpoint accepts the fixed `event_rsvp` metadata vocabulary in a `curated_click` envelope. This reuses the current event-name allowlist; no migration or provider is added.
3. Server sanitization allows only event slug, stage, path, an allowlisted calendar type and surface on calendar clicks, and `alreadyRsvped` on view events in RSVP metadata. The retired `join` stage is rejected for new posts, and historical join rows stay in the database but are ignored by the report. It discards form names/email/passwords, arbitrary metadata, raw error text, referrers, private URLs and query strings. Existing random session/anonymous identifiers and authenticated user association remain governed by the existing analytics pipeline; this is not anonymous telemetry.
4. The existing admin data loader feeds the report. Event totals count each stage once per browser session and event across all paths, even after retries or switching from guest to sign-in. The expandable path breakdown deduplicates within each path and can overlap; do not sum its rows to derive event totals. The server replaces raw session IDs with response-local numeric groups for aggregation. Member actions use only the user ID attached by the server to each individual observation, never a session-wide inferred identity. Existing profile names/emails are joined in the admin report, not collected in the browser payload. A shared browser can contain multiple members; each receives only their own authenticated observations. Registration success can identify a newly created member without attributing earlier guest actions to them. Calendar actions immediately after sign-in retain that sign-in path.
5. A recorded account-creation success is attributed to the latest preceding event signup click in the same browser session. Clicking signup alone is not account creation. Analytics failures never block RSVP, login or navigation.

## Calculations and limits

- **Submissions, Confirmations and Errors:** Submissions count sessions that tried to submit. Confirmations plus Errors can be higher than Submissions when the same session fails and later succeeds.
- **Submission success:** session/event groups containing both `submit` and `confirmed`, divided by session/event groups containing `submit`, rounded to a whole percent. Retries are deduplicated, so a session can appear in both Errors and Confirmations.
- **Visitor to RSVP %:** sessions that confirmed, divided by unique visit sessions whose first page view was not already RSVPed, rounded to a whole percent, or `-` when there are no eligible visits. The event row also splits this by first view: signed-in (`member` path) vs logged-out (`visitor` path). Logged-out visits always count as not-yet-RSVPed. Signed-in members who already have an RSVP are excluded from the denominator when that view includes `alreadyRsvped: true`. Older views do not have this flag, so some already-registered members may still be included. Sessions with no recorded page view are left out of this rate.
- **Calendar clicks and type:** session/event groups with a calendar option click, with a split by Google, Apple and Outlook. Clicks from before this update have no type and count only in the total, so the split may not match the total.
- **Unique member calendar clicks:** distinct identified member accounts with a calendar click in the selected events.
- **Account creations:** session/event groups with an attributed `registration_success`. This is account creation, not verified email, subsequent onboarding or later-session conversion.
- **Shared event filters:** the report consumes the exact final event list used by Zoom event detail, after event-label overrides, exclusions, From date, To date, Program and Type. Dates select the event date using the existing Zoom semantics, not the date someone clicked or RSVPed. All retained observations for matching events count, including activity before the event date. Granularity controls the existing time charts; event and member tables remain one row per event/member, just like Zoom event detail. Filter selections use the existing URL state and survive reload. Events are matched by stable portal IDs (including linked historical Zoom rows), never by guessed titles. Unmapped events are omitted from this Zoom report.
- **Retention:** data is limited to the portal's existing raw-event retention window (90 days); older observations may roll out, and existing RSVPs are not backfilled.
- **Member drill-down:** one row per server-recorded member ID per selected event. Sessions and each stage deduplicate across paths for that member. Last activity is the latest linked observation for the selected event. Name/email search affects only the member list, not event totals. Sessions without linked member activity remain counted in event totals. This is an observed activity list, not the authoritative current RSVP roster; it cannot expose names for anonymous guest traffic.
- **Coverage:** public event landing pages and the shared signup handoff (also available from a guest access page). That signup click is recorded under the canonical public event URL; private tokens are discarded. Existing portal/RSVP reports remain available. Other guest access-page actions, email delivery/open rates, later-session attribution, cancellations and actual attendance are outside this report.
- **Collection gaps:** browser blocking, disabled storage, closing a page, failed requests and user/profile exclusions in the existing loader can undercount. Production-mode deploy previews follow the existing analytics collection behavior; use the isolated local QA runner for tests, not live credentials or public test submissions.
- This report is directional product analytics, not a reconciliation ledger or proof of delivered email.

## Validation and local review

Run `npm ci`, `npm run qa:install`, `npm run lint`, `npm run build`, and the focused analytics tests:

```
node --test --experimental-strip-types tests/event-rsvp-analytics.test.mjs tests/analytics-reliability.test.mjs
npm run guest-events:dev
npm run qa:guest-events
```

The local runner copies the app into ignored `.qa-guest` and replaces integration boundaries. Its observation capture and `/rsvp-analytics-review` fixture are added only to that disposable copy. No analytics database writes, real RSVP records, Slack posts or emails occur. The normal app ships no new test route.

- Populated report: http://localhost:4331/rsvp-analytics-review?report=engagement&view=zoom
- Integrated admin fixture: http://localhost:4331/analytics-review?report=engagement&view=zoom
- RSVP flow: http://localhost:4331/events/guest-rsvp-preview
- Current table screenshot: `analytics-1440.png`. A short before-and-after video is in `analytics-table-before-after.mp4`. The 1280 and 390 PNG files remain from the previous table layout.

Independent product-design review: **GO** at 1440, 1280 and 390 px, including full admin context, keyboard/date filtering, mobile table scrolling and empty states. The final Zoom placement/shared-filter revision received GO after review of both event lists at 1440/1280/390: date/program/type, overrides/exclusions, empty selections, member search and keyboard/mobile scrolling. The report appears immediately above Zoom event detail and is absent from Member Portal Activity. Automated checks cover cross-path deduplication and shared-browser identity boundaries. Lint/build, 37 focused analytics tests and 15 browser scenarios pass. No observed browser warnings/errors or material blockers. Populated data is synthetic; production collection and attribution have not been exercised.

## Rollout and undo

No migration, production configuration change or backfill is required. Review and publish the feature PR, then separately approve merge. Collection starts after deployment; inspect real organic observations and the report after rollout. Revert the feature commit to remove new collection/reporting; existing analytics records and official RSVP records remain intact.
