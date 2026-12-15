import { createHash, timingSafeEqual } from "node:crypto"
import {
  date,
  object,
  text,
  WorkflowError,
  type WorkflowRequest
} from "./domain.ts"

// The IPN Finances bot acts on the expense approver's authority through the same
// applyChange and leadership_save_request path as the admin page. Activity is
// recorded under this name instead of the approver's.
export const FINANCE_BOT_NAME = "IPN Finances (bot)"
export const FINANCE_BOT_ACTIONS = [
  "approve",
  "purchase",
  "reimburse",
  "cancel",
  "settle"
] as const
export type FinanceBotAction = (typeof FINANCE_BOT_ACTIONS)[number]
type Step = {
  action: Exclude<FinanceBotAction, "settle">
  input: Record<string, unknown>
  now?: Date
}

// Constant-time comparison of a bearer key against the configured secret.
export function financeBotKeyMatches(
  authorization: string | null,
  secret: string | undefined
) {
  if (!secret || secret.length < 32) return false
  const provided = /^Bearer (.+)$/.exec(authorization || "")?.[1] || ""
  const digest = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(digest(provided), digest(secret))
}

export function isFinanceBotAction(value: string): value is FinanceBotAction {
  return (FINANCE_BOT_ACTIONS as readonly string[]).includes(value)
}

const today = (now: Date) => now.toISOString().slice(0, 10)

// Approval defaults to now. A past approvedDate records when Justin approved
// outside the portal; it cannot be in the future or before submission.
function approveStep(
  r: WorkflowRequest,
  v: Record<string, unknown>,
  now: Date
): Step {
  const approvedDate = date(v.approvedDate, "Approval date", false)
  const input = { action: "approve", expectedMonth: v.expectedMonth ?? "" }
  if (!approvedDate || approvedDate === today(now))
    return { action: "approve", input }
  if (approvedDate > today(now) || approvedDate < r.submittedAt.slice(0, 10))
    throw new WorkflowError(
      "Use an approval date between submission and today."
    )
  return {
    action: "approve",
    input,
    now: new Date(approvedDate + "T17:00:00.000Z")
  }
}

// "Personal" means the requester paid and is owed a reimbursement; Relay or
// Reconsider means IPN paid directly, which completes the request.
function purchaseStep(v: Record<string, unknown>): Step {
  const account = text(v.paymentAccount, "Payment account", true, 20)
  if (!["Personal", "Relay", "Reconsider"].includes(account))
    throw new WorkflowError("Choose Personal, Relay or Reconsider.")
  return {
    action: "purchase",
    input: {
      action: "purchase",
      paymentMethod: account === "Personal" ? "personal" : "ipn_card",
      account: account === "Personal" ? "" : account,
      actualAmountCents: v.actualAmount,
      purchaseDate: v.purchaseDate,
      receiptUrl: v.receiptUrl ?? ""
    }
  }
}

function reimburseStep(v: Record<string, unknown>): Step {
  return {
    action: "reimburse",
    input: {
      action: "reimburse",
      paidDate: v.paidDate,
      account: v.reimbursementAccount ?? v.account
    }
  }
}

// Translate one bot call into the admin page's change input. Only the listed
// fields pass through; applyChange enforces every transition rule.
export function financeBotStep(
  r: WorkflowRequest,
  action: Exclude<FinanceBotAction, "settle">,
  body: unknown,
  now = new Date()
): Step {
  if (r.kind !== "expense")
    throw new WorkflowError("The finance bot only changes expense requests.")
  const v = object(body)
  if (action === "approve") return approveStep(r, v, now)
  if (action === "purchase") return purchaseStep(v)
  if (action === "reimburse") return reimburseStep(v)
  const note = text(v.note, "Note", true, 500)
  return { action: "cancel", input: { action: "cancel", note } }
}

// The next step that moves a request toward reimbursed (or purchased, when IPN
// paid directly). Returns null once nothing is left, so retries are safe.
export function nextSettleStep(
  r: WorkflowRequest,
  body: unknown,
  now = new Date()
): Step | null {
  if (r.kind !== "expense")
    throw new WorkflowError("The finance bot only changes expense requests.")
  if (r.status === "pending") {
    // Check the dates up front so a bad call does not leave a half-settled request.
    const step = financeBotStep(r, "approve", body, now)
    const v = object(body)
    const approved = today(step.now ?? now)
    const purchased = date(v.purchaseDate, "Purchase date")
    if (purchased < approved)
      throw new WorkflowError(
        "The purchase date is before the approval date. Pass approvedDate on or before the purchase."
      )
    const paid = date(v.paidDate, "Reimbursement date", false)
    if (paid && paid < purchased)
      throw new WorkflowError("The reimbursement date is before the purchase.")
    return step
  }
  if (r.status === "approved") return financeBotStep(r, "purchase", body, now)
  if (r.status === "awaiting_reimbursement")
    return financeBotStep(r, "reimburse", body, now)
  if (r.status === "purchased" || r.status === "reimbursed") return null
  throw new WorkflowError(
    "Only pending or approved expenses can be settled.",
    409
  )
}
