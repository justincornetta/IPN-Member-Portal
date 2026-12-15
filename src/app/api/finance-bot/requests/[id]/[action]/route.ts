import { WorkflowError, type WorkflowRequest } from "@/lib/leadership-workflows/domain"
import {
  FINANCE_BOT_NAME,
  financeBotKeyMatches,
  financeBotStep,
  isFinanceBotAction,
  nextSettleStep
} from "@/lib/leadership-workflows/finance-bot"
import {
  change,
  readJson,
  readRequest,
  type Context
} from "@/lib/leadership-workflows/server"
import { createAdminClient } from "@/lib/supabase/admin"

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } })

// The bot acts with the expense approver's permissions, recorded under its own name.
async function financeBotContext(): Promise<Context> {
  const db = createAdminClient()
  const { data: settings, error } = await db
    .from("leadership_workflow_settings")
    .select("expense_approver_id")
    .eq("singleton", true)
    .single()
  if (error || !settings)
    throw new WorkflowError(
      "Leadership workflows are awaiting database setup.",
      503
    )
  return {
    db,
    user: {
      id: settings.expense_approver_id,
      name: FINANCE_BOT_NAME,
      email: "",
      team: "Strategy and Operations"
    },
    approverId: settings.expense_approver_id,
    demo: false
  }
}

// POST /api/finance-bot/requests/:id/(approve|purchase|reimburse|cancel|settle)
// Authorization: Bearer FINANCE_BOT_API_KEY. Each step saves through the same
// path as the admin page, so the activity log, sheet sync and Slack still run.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; action: string }> }
) {
  if (
    !financeBotKeyMatches(
      request.headers.get("authorization"),
      process.env.FINANCE_BOT_API_KEY
    )
  )
    return reply({ ok: false, error: "Unauthorized." }, 401)
  try {
    const { id, action } = await params
    if (!isFinanceBotAction(action))
      throw new WorkflowError("Unknown finance bot action.", 404)
    const body = await readJson(request)
    const c = await financeBotContext()
    let r: WorkflowRequest = await readRequest(c, id)
    const steps: string[] = []
    if (action === "settle") {
      // At most approve, purchase and reimburse; finished steps are skipped.
      for (let step = nextSettleStep(r, body); step; step = nextSettleStep(r, body)) {
        if (steps.length === 3) throw new Error("Settle did not finish.")
        r = await change(c, id, { ...step.input, revision: r.revision }, step.now)
        steps.push(step.action)
      }
    } else {
      const step = financeBotStep(r, action, body)
      const revision = (body as { revision?: unknown }).revision ?? r.revision
      r = await change(c, id, { ...step.input, revision }, step.now)
      steps.push(step.action)
    }
    return reply({
      ok: true,
      data: { id: r.id, status: r.status, revision: r.revision, steps }
    })
  } catch (e) {
    const status = e instanceof WorkflowError ? e.status : 500
    if (status === 500)
      console.error(
        "Finance bot request failed",
        e instanceof Error ? e.message : e
      )
    return reply(
      {
        ok: false,
        error:
          e instanceof WorkflowError
            ? e.message
            : "Unable to complete this request. Please try again."
      },
      status
    )
  }
}
