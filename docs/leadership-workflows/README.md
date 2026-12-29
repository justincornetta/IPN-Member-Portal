# IPN leadership workflows — local review

Branch: `feature/leadership-workflows`. Production routes: `/dashboard/admin/media` and `/dashboard/admin/expenses`. Admin navigation also links to Analytics, Content and Leadership.

The workflow schema was provisioned and verified in the existing Member Portal Supabase project on October 5, 2026. Slack/Sheets credentials are now saved in Netlify for production, and the Slack approval callback is configured. The application remains unmerged, and integrations remain **off** in every context. Live notification delivery and tracker writes have not been tested. Schema, server access and shared navigation touch Luke's ownership areas and were flagged for review. Justin clarified that a second review is optional for this rollout. See [Supabase setup verification](supabase-setup.md).

## Media intake and SOP

Retained from the [original Canva SOP](https://www.canva.com/design/DAGbUiV46dw/-mNispYBjORjmihqzo_IYw/edit): idea name, requester/date, team/project, brief, platforms, formats, headline and post caption (consolidating the original body/caption fields), supporting material, deadline, acceptance and producer.

Added or clarified: event/announcement/campaign/educational request types; event/meetup prefill; “Media to advise”; copywriting help; urgent flag; a single required **When does this need to be posted by?** date; needs-information notes; one Media owner for production through publication; a monthly calendar of deadlines, scheduled posts and actual posting dates; final asset links; review history; published links and actual posting dates. The image generator is outside this scope. The original uncommitted media pilot remains untouched in the brand-guidelines project.

The media workflow uses one **Save** button for owner assignment, status, review notes, scheduled date, final asset and publication fields. The order is Media owner → Move request to → asset and publication fields → Save. On desktop this form sits beside the request; on phones it follows it. There is no publication disclosure or posting checklist. All fields validate before one request revision, audit entry and outbox batch are persisted. Missing-information notes, asset-change review resets and published-record locking remain enforced. When a save is blocked, the panel names the missing fields (Final asset link, Actual posting date) next to Save and highlights them; the API returns the same messages. Older multi-output requests retain their saved outputs and can still save owner/status updates.

The six main statuses are **Submitted → Accepted → Assigned: In Progress → Draft Complete: Pending Review → Approved: Ready to Publish → Published**. **Needs information** and **Cancelled** remain exception statuses. All stages are visible in the dropdown; saving validates required owner, final asset and publication details. Selecting Approved records final review. Existing `in_production` records display under Assigned: In Progress; stored status identifiers remain compatible. Moving backwards clears final review.

**Delete request** requires confirmation and removes a media request from the queue/calendar. A `deletedAt`/`deletedBy` marker remains in its existing JSON record alongside its activity history, using the same revision-checked database save. Deleted requests cannot be reopened or edited through the workflow API, and outstanding notifications are skipped based on the latest saved record. Cancelled requests remain visible. This does not add expense deletion or a user-facing restore interface.

**Drafts.** A media request can be saved before it is sent (status `draft`, stored in the same JSON record with no schema change). Drafts are visible only to their creator under **My drafts**, are excluded from the queue, calendar, filters, request history and every Slack or DM job, and can be reopened, edited, deleted (soft delete, same `deletedAt`/`deletedBy` fields) or sent. `POST /api/admin/workflows` with `action: "save_draft"` creates or updates a draft and requires the current `revision` for an existing one; sending reuses the normal submit call with the draft's id, which runs full validation and then posts the #media-space parent. Draft saves are recorded as `draft_saved` activity and hidden from a sent request's history.

1. Leadership submits a brief in Admin → Media Requests. An optional **Additional details for the media team** field appears directly above Submit request, outside the collapsible copy section. It stores extra context, preferences and instructions, shows them in a labeled request detail section, and remains editable. These notes are separate from the published copy. A submission notifies private `#media-space` in one parent message that tags the media review lead (`DIRECTOR_SLACK_ID` in `slack-media.ts`) and lists the key request fields, including the requested post-by date and the media team's planned post date. Later Standard updates (status, owner, or planned post date) edit that parent in place and post a short thread reply. Needs information, Cancelled, and Published replies are also sent to the channel. Edits to an existing request also update the parent and post a thread reply headed "Request edited by …" that lists each changed field: short fields as ~old~ → new, and long fields (caption, brief or event description, notes, files) with the new text quoted. Edits tag the submitter and the media owner. Saving the edit form without changes posts nothing and leaves the status alone; a real edit to in-progress work moves it back to Draft Complete: Pending Review and the reply says so. Suggestions left in the portal while a draft is pending review (review notes or comments) post to the thread and tag the submitter and media owner; other comments do not post. Replacing the draft link during review asks both reviewers to look again. The submitter is tagged on replies when a Slack ID can be resolved; the review lead is tagged again only when a draft is ready for review; a new owner is tagged only on the assignment reply. The parent channel and timestamp are stored on the request record.
2. The media review lead requests missing information or accepts it, then assigns the Media owner.
3. The team tracks Assigned: In Progress → Draft Complete: Pending Review → Approved: Ready to Publish → Published. Each request tracks one piece of content, with one Media owner and direct fields for a scheduled date, final asset link (any https address), published link and actual posting date. There is no add/remove content item or second content status. Submit separate requests when outputs need separate tracking; intake still supports multiple formats and platforms.
4. Saving an actual posting date marks the request Published from any stage; the published link is optional. Choosing Published fills in the date (the matched Instagram post, else a past scheduled date, else today) and the Instagram link when the daily analytics snapshot holds a post within 7 days whose caption shares at least 75% of the title words. A lone post on the scheduled day with other wording is offered, never filled in. Matching runs on page load (`src/lib/leadership-workflows/post-match.ts`), so a request published before the refresh shows its Instagram post afterwards without being edited. LinkedIn, newsletter and email links stay manual. Requests that include LinkedIn alongside another platform, or leave the platform to Media, get their own optional LinkedIn post link, which must be a linkedin.com address and is added to the Slack reply when the request is published. Moving a request to Draft Complete: Pending Review posts the draft link in its Slack thread and asks the submitter to check it against the request and the media review lead to check it against the brand guidelines; Replies with suggestions belong in that thread. Slack shows a preview only when it can open the link. Final review is not required first, but a media owner is. Published records retain their final record. Changing a reviewed final asset requires review again. Media activity/comments collapse by default; expense history remains open.

Submitted media requests use bold headings, without nested boxes or dividers, for Brief and event details, Draft copy, Links and assets, Notes for the Media team, Production and publication, and Activity history. Overview metadata is labeled in a responsive grid above them. Empty optional sections are omitted. Identical brief/event detail text is displayed once without changing either stored field; distinct text remains visible. Posting-link instructions remain highlighted.

The media queue uses a list with Idea Name, Request Type, Submitter, Submitted date, Status, Media Owner and Post by. The last column is the requested posting deadline. Default sorting is earliest deadline first; all columns sort through their headers. Text search includes title, type, submitter, status, owner, deadline, team and brief. The status filter takes several statuses at once (expenses still filter by one). Status filtering, urgent indicators, row opening and keyboard access remain available; sorting survives opening a detail and returning to the queue. Narrow screens show the idea, status and Post by columns; the rest is on the request.

All eligible leadership can view and edit the queue. The media review lead's ownership is an operating convention; separate media editing permissions are deliberately deferred. Urgent does not bypass review. Platforms and formats may be left for Media to advise. Formats use a multi-select dropdown, including Email Campaign; requested platforms include Email. Submission requires selecting copywriting help or providing a post caption. There is no separate headline: the Post caption holds the headline or opening line, full message, key details and call to action. Older headline and body text is combined with the caption in both the detail and edit form, and saved as caption on edit; identical text is not repeated. Field helpers explain the brief, deadlines, copy and ownership. The Media calendar uses portal request deadlines and publication records, with search/status filters, month navigation and a mobile agenda. Cancelled requests are excluded; it does not connect to an external calendar. Acceptance means the brief is usable for production; Ready to post records final review separately.


Three optional questions (`MEDIA_QUESTIONS` in `domain.ts`) ask for past posts or designs to reuse or match, who will be shown or named and whether they agreed, and partners to tag or credit. Example text for every form box is in `MEDIA_EXAMPLES`. They appear on the new and edit forms, the request page and Slack edit replies.

The optional **Link to include** intake section sits above Draft copy and captures one audience destination URL plus required placement instructions (for example, Instagram bio or email button). It is separate from Drive/Canva source assets, appears prominently near the top of the request detail, and is included in the Slack media notification template. Posting a request with a destination requires the Media owner to check that the link was included in its specified location. The server records the confirming person/date; editing the URL or placement clears confirmation and returns accepted work for review. This is manual confirmation, not automatic verification of the live platform. Existing requests without a destination retain their normal posting flow.

## Expense process

Cost inputs show a $45.00 example and accept digits with up to two decimal places, without currency symbols. Expense discussion takes place in Slack; the portal retains automatic activity history and approval/rejection notes.

The approver dashboard combines Relay and Reconsider balances in one Total IPN funds card, with separate amounts, evidence dates and Reconsider estimate labeling. Approved unpaid commitments remain separate and are not deducted from recorded funds.

Only preapproval intake is supported: automatic submitter plus Expense, Purpose, Cost (USD), and optional item/expense link. Justin alone approves or rejects, including his own submissions; Justin is the default IPN-card purchaser. Leadership sees its own expenses; Justin sees all.

Both expense tabs use a list with Expense, Purpose, Submitter, Submitted date, Cost and Status columns. Rows open the existing detail view, including keyboard access through the expense title. Cost shows the requested amount until purchase, then the actual amount. Long purposes are limited to two lines in the list; full text remains in the detail. Search/status filters apply to the list, and horizontal scrolling keeps every column available on mobile.

Pending/rejected/cancelled submissions are in **Requests**. Approved commitments and completed expenses are in **Approved expenses**. Approval does not change actual cash. An expected spending month can be set during approval or later; undated commitments are counted and flagged separately from monthly forecasting.

After approval, record the actual purchase amount/date. IPN card payments record the paying account on the request and the Expense Requests tab. The bank row in Transactions is the only cash record; it is matched to the request by Request ID at month close. A preapproved personal payment stays Awaiting reimbursement until Justin records the IPN reimbursement date/account. Receipts are linked after purchase and may be added later. No receipt or media file is uploaded to Supabase. Material edits require approval again; actual spending above the approved cap is rejected. Unpaid requests can be cancelled. Existing historic reimbursements remain in the finance model rather than creating retrospective approval requests.

Slack channel notifications have Approve, Reject and Open in Portal actions. Approval uses a signed callback, Justin's verified Slack ID (`U061Z7YC3DX`) and the current revision. Rejection collects a reason in a modal. Status changes notify submitters by Slack DM, with portal-email lookup or explicit profile-to-Slack mapping; failed delivery remains queued. No expense emails are sent.

The initial notification shows dated recorded Relay cash, cash after the proposed purchase, cash after other approved commitments, and separate estimated Reconsider holdings. The projection conservatively assumes unpaid commitments come from Relay; it is not a live bank balance.

Bank CSV import and matching are deferred from the initial portal UI. The existing secured backend remains available for a later reconciliation workflow: it matches imported bank metadata to recorded payments, rather than pulling expenses from Sheets. Matching checks account/amount and cannot append another expense; the database enforces one request per matched bank transaction. Current operations are approval → purchase → receipt, followed by bank/ledger checks in the finance tracker.

## Finance tracker cleanup — completed October 5

[Original tracker](https://docs.google.com/spreadsheets/d/1hG9oRgo19vH9HH54kYIWDy8YeJaQdUtNJdJAARpfnmE/edit) · [Backup before cleanup](https://docs.google.com/spreadsheets/d/12aL_XfESae--VU_s9Q8f0o4D0APij9PVLrN_U7Y22hQ/edit)

- Dashboard: dated balances, recurring cost, confirmed runway, confirmed/expected cash chart, receivables and unresolved evidence.
- Accounts: Relay versus sponsor-held funds; immutable evidence checkpoints; subsequent actual ledger activity; sponsorship receivable linked to Forecast Inputs.
- Transactions: original A:I records preserved; J:L adds Request ID, Receipt Link and Bank Transaction ID. Actual IPN payments only.
- Expense Requests: native table with approval, scheduling, purchase, reimbursement, receipt and portal metadata. Empty until live integration is configured; edit requests in the portal.
- Recurring Expenses: original vendor amounts and start/end dates retained.
- Forecast Inputs: Pending/Confirmed replaces scenario tiers; settlement status remains separate. Paid/cancelled rows are excluded. Portal-linked copies are excluded to avoid counting a request twice.
- Forecast Model: eight visible columns; actuals plus remaining recurring costs and dated commitments; confirmed versus including pending cash. Hidden I:K supports the dashboard chart only.
- Checks/Sources: reconciliations, missing receipt/date flags, duplicate payments and documented assumptions.

Balance evidence dates have been retained; cleanup does not refresh bank evidence. Sponsor-held cash and Mailchimp billing remain provisional. The existing amount owed to Justin is treated as a confirmed obligation, with itemization still needed. The sponsorship pledge and possible July 2027 costs remain pending. Checked cash roll-up, forecast anchor, known obligation timing and December endpoints against independent calculations.

Only actual movements after a checkpoint date change its account balance, so already-included historic transactions are not subtracted twice. Checkpoints represent end-of-day evidence. When updating a checkpoint later, reconcile the forecast anchor as well; the current forecast deliberately retains the September 29 anchor. Manual forecast items must be marked Paid when their payment enters Transactions. Internal transfers require both account sides so combined holdings stay correct. The forecast is bounded through December 2028 and live sync through row 1000; expand deliberately when needed.

## Production setup status and remaining rollout

1. **Completed:** applied `supabase/migrations/20261005221104_leadership_requests.sql` to the existing Member Portal project `plgzakxecjlzepzeqiio`. It stores metadata, history, queued deliveries and imported bank metadata; no storage bucket. Verified Justin as sole approver, RLS expense privacy, shared leadership media reads, server-only writes and audit atomicity. The local filename matches the registered remote migration version; do not apply the schema a second time.
2. **Configured:** reused the existing IPN Bot (`A0AFG4Z0C0H`) in workspace `T040P37ER1T`; verified all required bot scopes including `users:read.email`, plus membership in `#media-space` (`C088ZJBM0QY`) and the user-created `#expense-tracking` (`C0C6EB4P6MV`). Saved bot token, signing secret, workspace ID and channel IDs in Netlify's production context. Credentials are marked secret and have no public framework prefix. Slack interactivity is enabled with `https://members.intercollegiatepsychedelics.net/api/slack/expenses`; that production route remains unavailable until this PR is merged and deployed. Ensure the media review lead (currently Justin) has an eligible portal profile assigned to the Media team through the existing Leadership tab; a Slack identity does not create a portal account.
3. **Configured:** reused the existing `ipn-analytics-reader` service account in Google Cloud project `ipn-membership`. Verified authentication and read access to the shared finance tracker using the configured email/private key. Saved those credentials and the tracker ID in Netlify's production context, with the private key marked secret. No real tracker rows were written during setup. Connected app credentials are not available to the deployed portal.
4. `WORKFLOW_INTEGRATION_MODE=off` is saved for all Netlify contexts. Credentials are restricted to the production context, so previews cannot deliver to the real Slack channels or tracker. After review, merge and deploy; then enable `live` only in production for an explicitly authorized controlled first submission. Environment changes require a deployment to take effect. Verify channel delivery, Justin-only approval, submitter DM, tracker synchronization and a single recorded payment before broader rollout. Explicit Slack mappings live in `leadership_workflow_settings.slack_user_ids` if portal/Slack emails differ.
5. Durable outbox retries via the scheduled Netlify function. Justin can retry pending integrations in the portal. Sheets row allocation is protected by a shared database lease across workers; sync uses current request state and stable Request IDs. Failed external delivery never rolls back a saved request.

## Local verification

`npm ci`, `npm run qa:install`, `npm run lint`, `npm run build`, `node --test --experimental-strip-types tests/leadership-bootstrap.test.mjs tests/leadership-workflows.test.mjs tests/leadership-worker.test.mjs`, `npm run qa:local`.

The local preview binds only to localhost, requires the explicit development flag, and is unavailable in production. Start with `npm run workflow:dev`, then visit `http://127.0.0.1:4327/workflow-preview/media` or `/workflow-preview/expenses`. It uses sample people and writes only ignored local JSON. No sign-in is needed: use “Preview as” to switch roles. Preview navigation stays within these two workflows; other Admin tabs are disabled because real authentication is intentionally disconnected. Runtime Slack/Sheets deliveries are disabled. The preview uses a bounded viewport with its own content scroll pane and a full-height desktop sidebar; mobile keeps the workflow links without the desktop sidebar. Empty detail sections are omitted to reduce spacing.

Browser QA covers the six-stage media dropdown, visible publication fields, confirmed deletion versus cancellation, submit/approve/purchase/receipt, expense privacy and preapproved reimbursement, complete media production/review/publication with a single owner, multi-format and Email selection, required copy choice, decimal-only costs, media calendar dates and leap months, mobile event prefill/calendar, authentication redirects, CSRF, unauthorized approval, stale revisions and invalid Slack signatures. Database tests apply the actual migration in PGlite and check RLS, server-only mutation access, audit/outbox atomicity and the shared sheet lease. Live Slack delivery and deployed service-account sync remain untested until credentials are configured.

Credential setup checks: Slack authentication/scopes/channel membership passed; configured Google credentials authenticated and read tracker metadata successfully. A correctly signed local callback from an unauthorized test user returned the Justin-only response without recording an expense decision. The deploy preview rejected an invalid signature (401); the unmerged production callback returned 404 as expected. No channel messages, DMs or financial records were created by these checks.

Signed-in preview fix: the loader selected a nonexistent `conferences.title` column; conferences use `name`, and the unused title selection is now removed. A bootstrap regression test executes the real server handler against a database fixture matching the existing event/conference columns, checking empty queues and meetup prefills with integrations off. It reproduced the original HTTP 500 and passes after the fix. The corrected conference selection also succeeds against the live Supabase Data API. The expense list browser fixture now uses the current purchase date so it remains valid after the UTC day changes.

Full repository suite: 183/184 passed after syncing with the latest main. The unchanged Instagram archive test fixture uses account `123` against the current snapshot's different account and fails with “Instagram snapshot account mismatch”; unrelated to these workflows. The production build's existing middleware deprecation warning remains. Rollout preparation upgraded Next.js/eslint-config-next to 16.3.8, Sharp to 0.35.5, and compatible lockfile dependencies. `npm audit --omit=dev` now reports zero findings; five high findings remain in the development-only ESLint glob dependency chain. The suggested forced fix downgrades Next.js lint configuration and was not applied.

## Review screenshots

![Expense flow with sample data](screenshots/expenses.png)

![Media publication flow with sample data](screenshots/media.png)

![Mobile event prefill](screenshots/mobile.png)

![Media calendar with sample data](screenshots/calendar.png)

![Updated media intake form](screenshots/media-form.png)

![Expense list with sample data](screenshots/expense-list.png)

![Expense list on mobile](screenshots/expense-list-mobile.png)

![Media queue list with sample data](screenshots/media-list.png)

![Media queue list on mobile](screenshots/media-list-mobile.png)

![One media workflow Save button](screenshots/media-single-save.png)

![Organized media request sections](screenshots/media-detail.png)

![Media request sections on mobile](screenshots/media-detail-mobile.png)

![Combined expense funds card](screenshots/expense-funds.png)

![Media publishing link intake](screenshots/media-link-intake.png)

Controlled live test: see [live test plan](live-test-plan.md). Server-managed `WORKFLOW_EXCLUDED_REQUEST_IDS` quarantines simulated preview records without deleting their history; excluded requests are hidden from live workflow reads, cannot be mutated, and delivery jobs are skipped.
