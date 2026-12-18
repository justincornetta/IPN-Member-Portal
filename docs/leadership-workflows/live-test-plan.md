# Controlled live workflow test

## Preparation

PR #65 is still unmerged. Keep `WORKFLOW_INTEGRATION_MODE=off` until the deployment and queue review are complete. Justin explicitly waived the optional second review for this rollout. Production credentials are configured; deploy previews do not receive them.

Preflight on October 5, 2026:

- Slack bot authentication passed in the IPN workspace. Bot membership in `#media-space` and `#expense-tracking` passed.
- Google service-account authentication and read access to the finance tracker passed.
- The existing mixer media request is Accepted, with five pending delivery jobs.
- The expense named **Testing** is marked Purchased for $45.00, with eight pending delivery jobs. Justin confirmed it is simulated and authorized its exclusion. Set `WORKFLOW_EXCLUDED_REQUEST_IDS` to its stable ID (`e6e42ae8-9f5e-416d-986e-1bf105f4a222`) in all deployed contexts. This hides it from live workflow reads, denies mutations, and marks delivery jobs skipped while preserving its original history.
- The October 6, 2026 expense named **TEST — Slack approval check (do not purchase)** ($1.00, request `6d4e4dce-0a2a-4c08-8ea6-5cfe34e6d6ab`) was a controlled Slack/Sheets live test and synced to Expense Requests row 6. It is built into `BUILT_IN_EXCLUDED_REQUEST_IDS` so it stays hidden from live workflow reads, cannot be mutated, and new delivery jobs are skipped. The existing sheet row is not removed automatically.
- Slack submission tags go to the configured media review lead (currently Kat Hernas, `U0CTY40AZ8E`). The Slack ID is independent of a portal profile. Agnes previously had no matching portal profile.
- Next.js and Sharp runtime dependencies were updated for the recorded security advisories. Verify the updated lockfile and browser QA before publishing.

## Deployment

1. Publish the verified dependency update and merge PR #65 through GitHub under Justin’s rollout authorization.
2. Wait for production deployment. With integrations still off, confirm both signed-in Admin routes load and the Slack expense callback exists.
3. Resolve the simulated expense and inspect every remaining pending job. Older job snapshots may generate multiple historical notifications; retain only the deliveries intended for this test with an explicit audit explanation.
4. Enable `live` only for the production context and redeploy. The scheduled worker can deliver queued jobs automatically; changing the environment is not limited to the request currently open in the browser.

## Media

Use the existing real mixer request rather than resubmitting it. Confirm its notification appears in `#media-space`, tags the configured media review lead (currently Kat Hernas), and opens the correct production request. Confirm owner assignment and review/status saves persist together, the scheduled date appears in the calendar, and final-review checks remain enforced. Do not mark the actual request Published until content has really been published, with its final asset, publication URL/date recorded.

## Expenses

Have a leadership member submit a real intended expense. Verify:

1. `#expense-tracking` receives the details, current dated Relay cash projection, and Approve/Reject actions.
2. Justin clicks Approve in Slack. The portal changes to approved/awaiting purchase, the submitter receives a Slack DM, and exactly one Expense Requests row is synchronized by stable Request ID.
3. Approval leaves actual cash unchanged.
4. After a real purchase, record actual amount/date, Relay as paying account, and a receipt link. Verify the Expense Requests row is updated to Purchased and that the portal did not add or change a Transactions row. The bank row remains the only cash record and is matched by Request ID at close.
5. Refresh/retry and verify the tracker still contains one Expense Requests row and that Transactions is unchanged by the portal.

Test rejection with another clearly identified, unpurchased request and verify the reason and submitter notification. Verify another leader cannot approve or see a different member's expense. Validate reimbursement only for an actual preapproved personal payment; simulated purchase/reimbursement tests require a separate test tracker.

## Completion and rollback

Compare the portal, Slack, Expense Requests, Transactions, and activity history. Integration jobs should complete without persistent delivery errors. If delivery is wrong, set production integrations back to `off` and redeploy; saved portal requests remain intact. Investigate external records before retrying. Do not clear or fabricate recorded bank balances to make a test pass.
