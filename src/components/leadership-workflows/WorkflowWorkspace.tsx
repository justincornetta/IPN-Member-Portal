"use client"
import {
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode
} from "react"
import {
  MEDIA_FORMATS,
  EXISTING_EVENT_HINT,
  MEDIA_EXAMPLES,
  MEDIA_QUESTIONS,
  mediaDateHint,
  mediaDateLabel,
  mediaDeadline,
  mediaFormats,
  mediaPlatformChoices,
  mediaPostCaption,
  mediaStages,
  missingPublicationFields,
  emptyEventFields,
  hasEventFields,
  toggleMediaPlatform,
  EVENT_FIELD_LABELS,
  EXPENSE_STATUSES,
  MEDIA_STATUSES,
  STATUS_LABELS,
  usd,
  unpaidCents,
  type Bootstrap,
  type EventFields,
  type Kind,
  type MediaBrief,
  type PublicationField,
  type Person,
  type WorkflowRequest
} from "@/lib/leadership-workflows/domain"

import { matchInstagramPost, type PostMatch } from "@/lib/leadership-workflows/post-match"
import MediaCalendar from "./MediaCalendar"
import MediaDrafts from "./MediaDrafts"
import MediaIntakeForm from "./MediaIntakeForm"
import MediaList, {
  MEDIA_COLUMNS,
  mediaListValue,
  sortMediaRequests,
  type MediaSortKey,
  type SortDirection
} from "./MediaList"
import StatusFilter from "./StatusFilter"

const input =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-ipn focus:ring-2 focus:ring-ipn/15"
const primary =
  "rounded-lg bg-ipn px-4 py-2.5 text-sm font-medium text-white hover:bg-ipn-dark disabled:opacity-50"
const secondary =
  "rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
const emptyMedia: MediaBrief = {
  type: "announcement",
  team: "",
  brief: "",
  postedBy: "",
  urgent: false,
  platforms: ["Media to advise"],
  format: "Media to advise",
  formats: ["Media to advise"],
  needsCopyHelp: false,
  headline: "",
  caption: "",
  additionalDetails: "",
  links: [],
  eventId: "",
  eventDetails: "",
  deliverables: [],
  productionOwnerId: "",
  publisherId: ""
}
function EventFieldInputs({
  fields,
  onChange
}: {
  fields: EventFields
  onChange: (patch: Partial<EventFields>) => void
}) {
  return (
    <>
      {EVENT_FIELD_LABELS.map(([key, label]) => (
        <div
          key={key}
          className={key === "kind" || key === "time" ? undefined : "sm:col-span-2"}
        >
          <Field label={label}>
            <input
              placeholder={MEDIA_EXAMPLES.event[key]}
              className={input}
              value={fields[key]}
              onChange={(e) => onChange({ [key]: e.target.value })}
            />
          </Field>
        </div>
      ))}
    </>
  )
}
const REVIEW_SLACK_HINT =
  "During review, this also posts to the request’s Slack thread."

function Field({
  label,
  children,
  hint
}: {
  label: string
  children: ReactNode
  hint?: string
}) {
  const fieldId = useId()
  return (
    <label
      htmlFor={fieldId}
      className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-700"
    >
      <span>{label}</span>
      {isValidElement(children)
        ? cloneElement(
            children as ReactElement<{
              id?: string
              "aria-label"?: string
              "aria-describedby"?: string
            }>,
            {
              id: fieldId,
              "aria-label": label,
              "aria-describedby": hint ? `${fieldId}-hint` : undefined
            }
          )
        : children}
      {hint && (
        <span
          id={`${fieldId}-hint`}
          className="text-xs font-normal text-zinc-500"
        >
          {hint}
        </span>
      )}
    </label>
  )
}
function Badge({ record }: { record: WorkflowRequest }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${["posted", "delivered", "purchased", "reimbursed"].includes(record.status) ? "bg-emerald-50 text-emerald-800" : record.status === "rejected" || record.status === "cancelled" ? "bg-zinc-100 text-zinc-600" : "bg-ipn-light text-ipn"}`}
    >
      {STATUS_LABELS[record.status]}
    </span>
  )
}
type Save = (body: Record<string, unknown>) => Promise<void>
export default function WorkflowWorkspace({
  kind,
  demo = false
}: {
  kind: Kind
  demo?: boolean
}) {
  const [data, setData] = useState<Bootstrap | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState(""),
    [creating, setCreating] = useState(false),
    [editingDraft, setEditingDraft] = useState<WorkflowRequest | null>(null),
    [filter, setFilter] = useState<string[]>([]),
    [search, setSearch] = useState(""),
    [demoUser, setDemoUser] = useState("approver"),
    [expenseTab, setExpenseTab] = useState("requests"),
    [mediaView, setMediaView] = useState("queue"),
    [mediaSort, setMediaSort] = useState<MediaSortKey>("deadline"),
    [mediaDirection, setMediaDirection] = useState<SortDirection>("asc")
  const headers = useCallback(
    () => ({
      "Content-Type": "application/json",
      ...(demo ? { "x-workflow-demo-user": demoUser } : {})
    }),
    [demo, demoUser]
  )
  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/workflows", {
        headers: headers(),
        cache: "no-store"
      })
      const result = await response.json()
      if (!result.ok) throw new Error(result.error)
      setData(result.data)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load requests.")
    }
  }, [headers])
  useEffect(() => {
    let alive = true
    fetch("/api/admin/workflows", { headers: headers(), cache: "no-store" })
      .then((r) => r.json())
      .then((r) => {
        if (alive) {
          if (!r.ok) throw new Error(r.error)
          setData(r.data)
          setError("")
          setSelected(
            new URLSearchParams(window.location.search).get("request") || ""
          )
        }
      })
      .catch((e) => {
        if (alive) setError(e.message)
      })
    return () => {
      alive = false
    }
  }, [headers])
  const save: Save = async (body) => {
    setBusy(true)
    setError("")
    try {
      const response = await fetch(
        selected && !creating
          ? `/api/admin/workflows/${selected}`
          : "/api/admin/workflows",
        {
          method: selected && !creating ? "PATCH" : "POST",
          headers: headers(),
          body: JSON.stringify(body)
        }
      )
      const result = await response.json()
      if (!result.ok) throw new Error(result.error)
      if (result.data?.id) {
        setSelected(result.data.deletedAt ? "" : result.data.id)
        if (kind === "expense")
          setExpenseTab(
            [
              "approved",
              "awaiting_reimbursement",
              "purchased",
              "reimbursed"
            ].includes(result.data.status)
              ? "approved"
              : "requests"
          )
      }
      setCreating(false)
      setEditingDraft(null)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.")
      throw e
    } finally {
      setBusy(false)
    }
  }
  // Saving a draft keeps the person in the wizard and never navigates away.
  async function saveDraft(body: Record<string, unknown>) {
    const response = await fetch("/api/admin/workflows", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body)
    })
    const result = await response.json()
    if (!result.ok) throw new Error(result.error)
    await load()
    return result.data as WorkflowRequest
  }
  async function deleteDraft(draft: WorkflowRequest) {
    setBusy(true)
    setError("")
    try {
      const response = await fetch(`/api/admin/workflows/${draft.id}`, {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ action: "delete", revision: draft.revision })
      })
      const result = await response.json()
      if (!result.ok) throw new Error(result.error)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to delete the draft.")
    } finally {
      setBusy(false)
    }
  }
  const extra: Save = async (body) => {
    setBusy(true)
    setError("")
    try {
      const r = await fetch("/api/admin/workflows", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(body)
      })
      const result = await r.json()
      if (!result.ok) throw new Error(result.error)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to complete action.")
    } finally {
      setBusy(false)
    }
  }
  const records = (data?.requests ?? []).filter((r) => r.kind === kind),
    current = records.find((r) => r.id === selected),
    isApprover = data?.user.id === data?.approverId
  const visible = records.filter(
    (r) =>
      (kind !== "expense" ||
        [
          "approved",
          "awaiting_reimbursement",
          "purchased",
          "reimbursed"
        ].includes(r.status) ===
          (expenseTab === "approved")) &&
      (!filter.length || filter.includes(r.status === "in_production" ? "assigned" : r.status)) &&
      (!search ||
        [
          r.title,
          r.requesterName,
          r.media?.team,
          r.media?.brief,
          r.expense?.purpose,
          ...(r.kind === "media"
            ? MEDIA_COLUMNS.map((column) =>
                mediaListValue(r, column.key, data?.people ?? [])
              )
            : [])
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()))
  )
  const sortedMedia =
    kind === "media"
      ? sortMediaRequests(
          visible,
          data?.people ?? [],
          mediaSort,
          mediaDirection
        )
      : []
  function sortMedia(key: MediaSortKey) {
    if (key === mediaSort)
      setMediaDirection((current) => (current === "asc" ? "desc" : "asc"))
    else {
      setMediaSort(key)
      setMediaDirection(key === "submitted" ? "desc" : "asc")
    }
  }
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 text-zinc-900 sm:p-8">
      {demo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          <span>
            Local preview · no sign-in needed · sample people · notifications
            and tracker writes disabled
          </span>
          <label className="flex items-center gap-2">
            Preview as
            <select
              aria-label="Preview as"
              disabled={busy}
              className={input}
              value={demoUser}
              onChange={(e) => {
                setDemoUser(e.target.value)
                setData(null)
                setSelected("")
                setCreating(false)
              }}
            >
              <option value="approver">Justin</option>
              <option value="member">Leadership member</option>
            </select>
          </label>
        </div>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {kind === "expense" && (
            <p className="text-xs font-semibold uppercase tracking-wider text-ipn">
              IPN leadership
            </p>
          )}
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
            {kind === "media" ? "Media Requests" : "Expense Submissions"}
          </h1>
          {kind === "expense" && (
            <p className="mt-2 max-w-xl text-sm text-zinc-500">
              {isApprover
                ? "Review requests, record purchases, and keep receipts."
                : "Get approval before spending, then keep the receipt with your request."}
            </p>
          )}
        </div>
        <button
          // An open request has its own primary button, Save.
          className={kind === "media" && current ? secondary : primary}
          disabled={!data || busy || (kind === "media" && creating)}
          onClick={() => {
            setCreating(true)
            setEditingDraft(null)
            setSelected("")
            setError("")
          }}
        >
          {kind === "media" ? "New media request" : "Submit expense"}
        </button>
      </header>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}
      {!data && !error && (
        <p role="status" className="text-sm text-zinc-500">
          Loading requests…
        </p>
      )}
      {data && kind === "expense" && isApprover && (
        <div className="grid gap-3 sm:grid-cols-3">
          <section
            aria-label="IPN funds"
            className="rounded-xl border border-zinc-200 bg-white p-5 sm:col-span-2"
          >
            <p className="text-xs text-zinc-500">Total IPN funds</p>
            <p className="mt-2 text-2xl font-semibold">
              {data.cash
                ? usd(data.cash.relayCents + data.cash.reconsiderCents)
                : "Not connected"}
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              {data.cash
                ? "Includes estimated Reconsider holdings."
                : "Connect the finance tracker to show dated balances."}
            </p>
            {data.cash && (
              <dl className="mt-4 grid gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-zinc-500">Recorded Relay cash</dt>
                  <dd className="mt-1 text-base font-semibold">
                    {usd(data.cash.relayCents)}
                  </dd>
                  <dd className="mt-1 text-xs text-zinc-500">
                    As of {data.cash.relayAsOf}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">
                    Reconsider-held funds
                  </dt>
                  <dd className="mt-1 text-base font-semibold">
                    {usd(data.cash.reconsiderCents)}
                  </dd>
                  <dd className="mt-1 text-xs text-zinc-500">
                    Estimated · as of {data.cash.reconsiderAsOf}
                  </dd>
                </div>
              </dl>
            )}
          </section>
          <Stat
            title="Approved unpaid commitments"
            value={usd(records.reduce((n, r) => n + unpaidCents(r), 0))}
            note={`${records.filter((r) => unpaidCents(r) && !r.expense?.expectedMonth).length} without an expected spending month`}
          />
        </div>
      )}
      {data && kind === "expense" && (
        <nav
          aria-label="Expense views"
          className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3"
        >
          {[
            { id: "requests", label: "Requests" },
            { id: "approved", label: "Approved expenses" }
          ].map((tab) => (
            <button
              key={tab.id}
              disabled={busy}
              aria-pressed={expenseTab === tab.id}
              className={expenseTab === tab.id ? primary : secondary}
              onClick={() => {
                setExpenseTab(tab.id)
                setSelected("")
                setCreating(false)
                setFilter([])
              }}
            >
              {tab.label}
            </button>
          ))}
          <p className="basis-full text-xs text-zinc-500">
            Approved requests are commitments. Only completed IPN payments
            reduce recorded cash and appear in Transactions.
          </p>
        </nav>
      )}
      {data && kind === "media" && (
        <nav
          aria-label="Media views"
          className="flex flex-wrap gap-1"
        >
          {[
            { id: "queue", label: "Request queue" },
            { id: "calendar", label: "Media calendar" },
            {
              id: "drafts",
              label: `My drafts${data.drafts?.length ? ` (${data.drafts.length})` : ""}`
            }
          ].map((view) => (
            <button
              key={view.id}
              disabled={busy}
              aria-pressed={mediaView === view.id}
              className={`min-h-11 rounded-lg px-2 text-sm sm:px-4 font-medium ${mediaView === view.id ? "bg-ipn-soft text-ipn-dark" : "text-zinc-600 hover:bg-zinc-100"}`}
              onClick={() => {
                setMediaView(view.id)
                setSelected("")
                setCreating(false)
              }}
            >
              {view.label}
            </button>
          ))}
        </nav>
      )}
      {creating && data ? (
        <RequestForm
          key={`new-${kind}-${editingDraft?.id ?? ""}`}
          kind={kind}
          data={data}
          busy={busy}
          save={save}
          saveDraft={saveDraft}
          draft={editingDraft ?? undefined}
          close={() => {
            setCreating(false)
            setEditingDraft(null)
          }}
        />
      ) : current && data ? (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              {current.kind === "expense" && <Badge record={current} />}
              <h2 className={`text-xl font-semibold ${current.kind === "expense" ? "mt-3" : ""}`}>{current.title}</h2>
              {current.kind === "media" && (
                <p className="mt-1 text-sm text-zinc-600">{STATUS_LABELS[current.status]}</p>
              )}
              {current.kind === "expense" && (
                <p className="mt-1 text-sm text-zinc-500">
                  {current.requesterName} · Submitted{" "}
                  {current.submittedAt.slice(0, 10)} ·{" "}
                  {usd(current.expense!.amountCents)}
                </p>
              )}
            </div>
            <button
              className={secondary}
              onClick={() => {
                setSelected("")
                setError("")
              }}
            >
              Back to queue
            </button>
          </div>
          <RequestDetail
            key={`${current.id}:${current.revision}`}
            record={current}
            data={data}
            busy={busy}
            save={save}
          />
        </section>
      ) : kind === "media" && mediaView === "drafts" && data ? (
        <MediaDrafts
          drafts={data.drafts ?? []}
          busy={busy}
          open={(draft) => {
            setEditingDraft(draft)
            setCreating(true)
            setError("")
          }}
          remove={deleteDraft}
        />
      ) : (
        <section aria-label="Request queue" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              aria-label="Search requests"
              placeholder="Search requests…"
              className={`${input} max-w-sm`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {kind === "media" ? (
              <StatusFilter statuses={MEDIA_STATUSES} selected={filter} onChange={setFilter} />
            ) : (
              <select
                aria-label="Filter by status"
                className={`${input} max-w-xs`}
                value={filter[0] ?? ""}
                onChange={(e) => setFilter(e.target.value ? [e.target.value] : [])}
              >
                <option value="">All statuses</option>
                {EXPENSE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            )}
            {kind === "expense" && (
              <button className={secondary} onClick={() => void load()}>
                Refresh
              </button>
            )}
          </div>
          {kind === "media" && mediaView === "calendar" ? (
            <MediaCalendar
              records={visible}
              open={(id) => {
                setSelected(id)
                setError("")
              }}
            />
          ) : (
            <>
              {kind === "expense" ? (
                <ExpenseList
                  records={visible}
                  open={(id) => {
                    setSelected(id)
                    setError("")
                  }}
                />
              ) : (
                <MediaList
                  records={sortedMedia}
                  people={data?.people ?? []}
                  sortKey={mediaSort}
                  direction={mediaDirection}
                  sort={sortMedia}
                  open={(id) => {
                    setSelected(id)
                    setError("")
                  }}
                />
              )}
              {data && visible.length === 0 && (
                <div className={`rounded-xl bg-white p-10 text-center ${kind === "expense" ? "border border-dashed border-zinc-300" : ""}`}>
                  <p className="font-medium">
                    {records.length
                      ? "No matching requests"
                      : "No requests yet"}
                  </p>
                  <p className="mt-2 text-sm text-zinc-500">
                    {kind === "media"
                      ? "Start with an idea or an upcoming event."
                      : "Submit an expense before making the purchase."}
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      )}
      {data && isApprover && kind === "expense" && !creating && !selected && (
        <details className="rounded-xl border border-zinc-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer font-medium">
            Integration status
          </summary>
          <p className="mt-3 text-zinc-600">
            Slack: {data.integrations.slack ? "Configured" : "Awaiting setup"} ·
            Finance tracker:{" "}
            {data.integrations.sheets ? "Configured" : "Awaiting setup"} ·
            Pending deliveries: {data.integrations.pending}
          </p>
          <button
            className={`${secondary} mt-3`}
            disabled={busy}
            onClick={() => void extra({ action: "retry" })}
          >
            Retry pending deliveries
          </button>
        </details>
      )}
    </main>
  )
}
function ExpenseList({
  records,
  open
}: {
  records: WorkflowRequest[]
  open: (id: string) => void
}) {
  return (
    <div>
      <div
        role="region"
        aria-label="Expense list"
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-zinc-200 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ipn"
      >
        <table className="w-full min-w-[820px] text-left text-sm">
          <caption className="sr-only">
            Expense requests. Select an expense to open its details.
          </caption>
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            <tr>
              {[
                "Expense",
                "Purpose",
                "Submitter",
                "Submitted date",
                "Cost",
                "Status"
              ].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className={`px-4 py-3 ${label === "Cost" ? "text-right" : ""}`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {records.map((r) => (
              <tr
                key={r.id}
                onClick={() => open(r.id)}
                className="cursor-pointer hover:bg-ipn-light/40 focus-within:bg-ipn-light/40"
              >
                <th
                  scope="row"
                  className="min-w-44 max-w-60 px-4 py-4 font-medium"
                >
                  <button
                    aria-label={`Open expense: ${r.title}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      open(r.id)
                    }}
                    className="w-full break-words text-left text-ipn hover:underline focus:outline-none focus-visible:underline"
                  >
                    {r.title}
                  </button>
                </th>
                <td className="min-w-48 max-w-80 whitespace-pre-wrap break-words px-4 py-4 text-zinc-600">
                  <p className="line-clamp-2" title={r.expense!.purpose}>
                    {r.expense!.purpose}
                  </p>
                </td>
                <td className="px-4 py-4 text-zinc-600">{r.requesterName}</td>
                <td className="whitespace-nowrap px-4 py-4 text-zinc-600">
                  <time dateTime={r.submittedAt}>
                    {new Date(r.submittedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric"
                    })}
                  </time>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right font-medium tabular-nums">
                  {usd(r.expense!.actualAmountCents ?? r.expense!.amountCents)}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  <Badge record={r} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        Select a row to open the expense. Cost shows the requested amount until
        a purchase is recorded, then the actual cost. Scroll sideways on smaller
        screens to see all columns.
      </p>
    </div>
  )
}
function Stat({
  title,
  value,
  note
}: {
  title: string
  value: string
  note: string
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5">
      <p className="text-xs font-medium text-zinc-500">{title}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className="mt-2 text-xs text-zinc-500">{note}</p>
    </div>
  )
}
function RequestForm({
  kind,
  data,
  busy,
  save,
  saveDraft,
  draft,
  close,
  record
}: {
  kind: Kind
  data: Bootstrap
  busy: boolean
  save: Save
  saveDraft?: (body: Record<string, unknown>) => Promise<WorkflowRequest>
  draft?: WorkflowRequest
  close: () => void
  record?: WorkflowRequest
}) {
  const [id] = useState(() => record?.id || crypto.randomUUID()),
    [title, setTitle] = useState(record?.title || ""),
    [media, setMedia] = useState<MediaBrief>(
      record?.media
        ? {
            ...record.media,
            headline: "",
            body: undefined,
            caption: mediaPostCaption(record.media)
          }
        : { ...emptyMedia, team: data.user.team || "" }
    ),
    [links, setLinks] = useState(
      record?.media?.links.map((l) => l.url).join("\n") || ""
    ),
    [purpose, setPurpose] = useState(record?.expense?.purpose || ""),
    [amount, setAmount] = useState(
      record?.expense ? (record.expense.amountCents / 100).toFixed(2) : ""
    ),
    [itemUrl, setItemUrl] = useState(record?.expense?.itemUrl || ""),
    [copyChoice, setCopyChoice] = useState(
      record?.media
        ? record.media.needsCopyHelp
          ? "help"
          : mediaPostCaption(record.media)
            ? "self"
            : ""
        : ""
    )
  const m = (patch: Partial<MediaBrief>) =>
    setMedia((previous) => ({ ...previous, ...patch }))
  const eventFields = media.eventFields ?? emptyEventFields()
  // Older requests kept event details as one block of text.
  const legacyEventDetails =
    !media.eventFields && Boolean(media.eventDetails.trim())
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await save({
        id,
        kind,
        title,
        ...(record ? { action: "edit", revision: record.revision } : {}),
        ...(kind === "media"
          ? {
              media: {
                ...media,
                eventFields:
                  media.type === "event" && !legacyEventDetails
                    ? eventFields
                    : undefined,
                links: links
                  .split(/\n/)
                  .map((url) => ({
                    label: "Supporting material",
                    url: url.trim()
                  }))
                  .filter((l) => l.url)
              }
            }
          : { expense: { purpose, amountCents: amount, itemUrl } })
      })
    } catch {}
  }
  if (kind === "media" && !record) {
    return <MediaIntakeForm data={data} initialMedia={draft?.media ?? media} draft={draft} busy={busy} save={save} saveDraft={saveDraft!} close={close} />
  }
  return (
    <form
      onSubmit={submit}
      className={kind === "media" ? "" : "rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"}
    >
      <h2 className="mb-5 text-lg font-semibold">
        {record
          ? "Edit request"
          : kind === "media"
            ? "New media brief"
            : "Request approval before spending"}
      </h2>
      <div className="grid gap-5 sm:grid-cols-2">
        {kind === "expense" && (
          <Field
            label="Submitter"
            hint="Filled in automatically from your portal profile."
          >
            <input
              className={`${input} bg-zinc-50`}
              value={record?.requesterName || data.user.name}
              readOnly
            />
          </Field>
        )}
        <Field
          label={kind === "media" ? "Name" : "Expense"}
          hint={
            kind === "media"
              ? undefined
              : "Name the item or service you want to purchase."
          }
        >
          <input
            className={input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={180}
          />
        </Field>
        {kind === "expense" ? (
          <>
            <div className="sm:col-span-2">
              <Field label="Purpose">
                <textarea
                  className={input}
                  rows={3}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  required
                />
              </Field>
            </div>
            <Field
              label="Cost (USD)"
              hint="For example, $45.00: enter 45.00 using numbers and up to two decimal places, without the $ sign."
            >
              <input
                type="text"
                inputMode="decimal"
                pattern="[0-9]+([.][0-9]{1,2})?"
                placeholder="45.00"
                className={input}
                value={amount}
                onChange={(e) => {
                  if (/^\d*(\.\d{0,2})?$/.test(e.target.value))
                    setAmount(e.target.value)
                }}
                required
              />
            </Field>
            <Field
              label="Link to item / expense"
              hint="Optional if there is no purchase page."
            >
              <input
                type="url"
                className={input}
                value={itemUrl}
                onChange={(e) => setItemUrl(e.target.value)}
                placeholder="https://…"
              />
            </Field>
          </>
        ) : (
          <>
            <Field
              label="Type"
            >
              <select
                className={input}
                value={media.type}
                onChange={(e) =>
                  m({
                    type: e.target.value as MediaBrief["type"],
                    eventId: "",
                    eventDetails: "",
                    eventFields: undefined
                  })
                }
              >
                <option value="event">Event</option>
                <option value="announcement">Announcement</option>
                <option value="campaign">Campaign</option>
                <option value="educational">Educational content</option>
              </select>
            </Field>
            <Field
              label="Team or project"
            >
              <input
                className={input}
                placeholder={MEDIA_EXAMPLES.team}
                value={media.team}
                onChange={(e) => m({ team: e.target.value })}
                required
              />
            </Field>
            {media.type === "event" && (
              <>
                <div className="sm:col-span-2">
                  <Field
                    label="Existing event"
                    hint={EXISTING_EVENT_HINT}
                  >
                    <select
                      className={input}
                      value={media.eventId}
                      onChange={(e) => {
                        const ev = data.events.find(
                          (x) => x.id === e.target.value
                        )
                        m({
                          eventId: ev?.id || "",
                          eventDetails: "",
                          eventFields: ev
                            ? { ...ev.fields }
                            : emptyEventFields(),
                          brief: ev?.description || "",
                          ...(ev?.registrationUrl
                            ? { destinationUrl: ev.registrationUrl }
                            : {}),
                          postedBy: ev?.postedBy || "",
                          postedByTbd: false
                        })
                        setTitle(ev?.title || "")
                      }}
                    >
                      <option value="">
                        Write an event brief from scratch
                      </option>
                      {data.events.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                {legacyEventDetails ? (
                  <div className="sm:col-span-2">
                    <Field
                      label="Event details"
                      hint="Written before events had separate fields. Select an event above to switch to the new fields."
                    >
                      <textarea
                        className={`${input} resize-y`}
                        rows={4}
                        value={media.eventDetails}
                        onChange={(e) => m({ eventDetails: e.target.value })}
                      />
                    </Field>
                  </div>
                ) : (
                  <EventFieldInputs
                    fields={eventFields}
                    onChange={(patch) =>
                      m({ eventFields: { ...eventFields, ...patch } })
                    }
                  />
                )}
              </>
            )}
            <div className="sm:col-span-2">
              <Field
                label={media.type === "event" ? "Event description" : "What's it about?"}
              >
                <textarea
                  className={`${input} resize-y`}
                  rows={media.type === "event" ? 6 : 4}
                  placeholder={media.type === "event" ? MEDIA_EXAMPLES.eventBrief : MEDIA_EXAMPLES.brief}
                  value={media.brief}
                  onChange={(e) => m({ brief: e.target.value })}
                  required
                />
              </Field>
            </div>
            <label className="flex min-h-11 items-start gap-2 py-1 text-sm sm:col-span-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={Boolean(media.assetOnly)}
                onChange={(e) =>
                  m({
                    assetOnly: e.target.checked,
                    platforms: [mediaPlatformChoices(e.target.checked)[0]]
                  })
                }
              />
              <span>
                <span className="font-medium">
                  Asset for partner/internal use, not posted
                </span>
              </span>
            </label>
            <div>
              <Field
                label={mediaDateLabel(media)}
                hint={mediaDateHint(media)}
              >
                <input
                  type="date"
                  className={`${input} disabled:bg-zinc-50 disabled:text-zinc-400`}
                  value={media.postedBy}
                  onChange={(e) => m({ postedBy: e.target.value })}
                  disabled={media.postedByTbd}
                  required={!media.postedByTbd}
                />
              </Field>
              <label className="mt-1 flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(media.postedByTbd)}
                  onChange={(e) =>
                    m({ postedByTbd: e.target.checked, postedBy: "" })
                  }
                />
                Date is TBD
              </label>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium text-zinc-700">
                Formats
              </p>
              <details className="relative rounded-lg border border-zinc-300 bg-white">
                <summary
                  aria-label="Media format"
                  className="cursor-pointer px-3 py-2.5 text-sm"
                >
                  {mediaFormats(media).join(", ") || "Choose formats"}
                </summary>
                <div
                  role="group"
                  aria-label="Media format options"
                  className="flex flex-col gap-3 border-t border-zinc-200 p-3"
                >
                  {MEDIA_FORMATS.map((format) => (
                    <label
                      key={format}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={mediaFormats(media).includes(format)}
                        onChange={(e) => {
                          const current = mediaFormats(media)
                          const selected = e.target.checked
                            ? format === "Media to advise"
                              ? [format]
                              : [
                                  ...current.filter(
                                    (f) => f !== "Media to advise"
                                  ),
                                  format
                                ]
                            : current.filter((f) => f !== format)
                          const formats = selected.length
                            ? selected
                            : ["Media to advise"]
                          m({ formats, format: formats.join(", ") })
                        }}
                      />
                      {format}
                    </label>
                  ))}
                </div>
              </details>
            </div>
            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-medium text-zinc-700">
                {media.assetOnly ? "Where will it be used?" : "Where should it go?"}
              </p>
              <div className="flex flex-wrap gap-4">
                {mediaPlatformChoices(media.assetOnly).map((platform) => (
                  <label
                    key={platform}
                    className="flex min-h-11 items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={media.platforms.includes(platform)}
                      onChange={() =>
                        m({
                          platforms: toggleMediaPlatform(
                            media.platforms,
                            platform,
                            media.assetOnly
                          )
                        })
                      }
                    />
                    {platform}
                  </label>
                ))}
              </div>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium sm:col-span-2">
              <input
                type="checkbox"
                checked={media.urgent}
                onChange={(e) => m({ urgent: e.target.checked })}
              />
              Urgent
            </label>
            <label className="flex min-h-11 items-start gap-2 py-1 text-sm sm:col-span-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={Boolean(media.placeholder)}
                onChange={(e) => m({ placeholder: e.target.checked })}
              />
              <span>
                <span className="font-medium">
                  Placeholder, not ready for production
                </span>
              </span>
            </label>
            <section
              aria-label="Link for readers"
              className="sm:col-span-2"
            >
              <h3 className="text-base font-semibold">
                Link for readers (optional)
              </h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Field
                  label="Destination URL"
                >
                  <input
                    type="url"
                    className={input}
                    placeholder={MEDIA_EXAMPLES.destinationUrl}
                    value={media.destinationUrl || ""}
                    onChange={(e) => m({ destinationUrl: e.target.value })}
                  />
                </Field>
                <Field
                  label="Where to include the link"
                >
                  <input
                    className={input}
                    placeholder={MEDIA_EXAMPLES.linkPlacement}
                    value={media.linkPlacement || ""}
                    required={Boolean(media.destinationUrl?.trim())}
                    maxLength={1000}
                    onChange={(e) => m({ linkPlacement: e.target.value })}
                  />
                </Field>
              </div>
            </section>
            <div className="sm:col-span-2">
              <h3 className="text-base font-semibold">Copy and files</h3>
              <div className="mt-3 flex flex-col gap-4">
                  <Field
                    label={media.assetOnly ? "Who's writing partner captions? (optional)" : "Who's writing the copy?"}
                  >
                    <select
                      className={input}
                      value={copyChoice}
                      required={!media.assetOnly}
                      onChange={(e) => {
                        setCopyChoice(e.target.value)
                        m({ needsCopyHelp: e.target.value === "help" })
                      }}
                    >
                      <option value="">
                        {media.assetOnly
                          ? "No partner captions needed"
                          : "Choose one"}
                      </option>
                      <option value="help">Help me write it</option>
                      <option value="self">I&apos;ll write it</option>
                    </select>
                  </Field>
                  {media.assetOnly ? (
                    <>
                      <Field
                        label="Partner captions"
                      >
                        <textarea
                          className={`${input} resize-y`}
                          rows={14}
                          placeholder={MEDIA_EXAMPLES.partnerCaption}
                          value={media.caption}
                          onChange={(e) => m({ caption: e.target.value })}
                        />
                      </Field>
                      <Field
                        label="Usage notes (optional)"
                      >
                        <textarea
                          className={input}
                          rows={3}
                          maxLength={10000}
                          placeholder={MEDIA_EXAMPLES.usageNotes}
                          value={media.usageNotes || ""}
                          onChange={(e) => m({ usageNotes: e.target.value })}
                        />
                      </Field>
                    </>
                  ) : copyChoice && (
                    <>
                      <Field
                        label="Post caption"
                      >
                        <textarea
                          className={`${input} resize-y`}
                          rows={14}
                          placeholder={MEDIA_EXAMPLES.caption}
                          value={media.caption}
                          onChange={(e) => m({ caption: e.target.value })}
                        />
                      </Field>
                    </>
                  )}
                  <Field
                    label="Drive or Canva files to use (optional)"
                  >
                    <textarea
                      className={input}
                      rows={3}
                      placeholder={MEDIA_EXAMPLES.links}
                      value={links}
                      onChange={(e) => setLinks(e.target.value)}
                    />
                  </Field>
                  {MEDIA_QUESTIONS.map(({ key, label, placeholder }) => (
                    <Field key={key} label={`${label} (optional)`}>
                      <textarea
                        className={input}
                        rows={2}
                        maxLength={2000}
                        placeholder={placeholder}
                        value={media[key] || ""}
                        onChange={(e) => m({ [key]: e.target.value })}
                      />
                    </Field>
                  ))}
              </div>
            </div>
            <div className="col-span-full">
              <Field
                label="Notes for the Media team (optional)"
              >
                <textarea
                  className={input}
                  rows={4}
                  maxLength={10000}
                  placeholder={MEDIA_EXAMPLES.additionalDetails}
                  value={media.additionalDetails || ""}
                  onChange={(e) => m({ additionalDetails: e.target.value })}
                />
              </Field>
            </div>
          </>
        )}
      </div>
      <div className="mt-6 flex gap-3">
        <button disabled={busy} className={primary}>
          {busy ? "Saving…" : record ? "Save changes" : "Submit request"}
        </button>
        <button type="button" className={secondary} onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  )
}
function MediaSection({
  title,
  children
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section aria-label={title}>
      <h3 className="text-base font-bold text-zinc-900">{title}</h3>
      <div className="mt-2 space-y-4">{children}</div>
    </section>
  )
}

function displayDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC"
      })
    : value
}
function LinkedText({ value }: { value: string }) {
  return value.split(/(https:\/\/[^\s<>"]*[^\s<>".,;:!?)])/).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all text-ipn underline">{part}</a>
    ) : (
      part
    )
  )
}
function MediaRequestSummary({ record: r }: { record: WorkflowRequest }) {
  const media = r.media!
  const caption = mediaPostCaption(media)
  const eventDetails = media.eventDetails.trim()
  const eventFields = hasEventFields(media.eventFields) ? media.eventFields : undefined
  const brief = media.brief.trim()
  const requestType = {
    event: "Event",
    announcement: "Announcement",
    campaign: "Campaign",
    educational: "Educational content"
  }[media.type]
  const overview = [
    [mediaDateLabel(media), displayDate(mediaDeadline(media)) || "Not set"],
    ...(media.assetOnly
      ? [["Use", "Asset for partner/internal use, not posted by IPN"]]
      : []),
    ["Platforms", media.platforms.join(", ")],
    ["Formats", mediaFormats(media).join(", ")],
    ["Type", requestType],
    ["Team or project", media.team],
    ["Submitter", r.requesterName],
    ["Submitted", displayDate(r.submittedAt.slice(0, 10))]
  ]
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Request overview">
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          {overview.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="font-semibold text-zinc-600">{label}</dt>
              <dd className="mt-1 break-words text-zinc-900">{value}</dd>
            </div>
          ))}
          {media.urgent && (
            <div>
              <dt className="font-semibold text-zinc-600">Priority</dt>
              <dd className="mt-1 font-semibold text-amber-700">Urgent</dd>
            </div>
          )}
          {media.placeholder && (
            <div>
              <dt className="font-semibold text-zinc-600">Production</dt>
              <dd className="mt-1 font-semibold text-amber-700">
                Placeholder, not ready for production
              </dd>
            </div>
          )}
        </dl>
      </section>
      {eventFields && (
        <MediaSection title="Event details">
          <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            {EVENT_FIELD_LABELS.filter(([key]) => eventFields[key]).map(
              ([key, label]) => (
                <div key={key} className="min-w-0">
                  <dt className="font-semibold text-zinc-600">{label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-zinc-900">
                    {eventFields[key]}
                  </dd>
                </div>
              )
            )}
          </dl>
        </MediaSection>
      )}
      <MediaSection
        title={
          eventFields
            ? "Event description"
            : eventDetails
              ? "Brief and event details"
              : "Request brief"
        }
      >
        {brief !== eventDetails && (
          <div>
            {eventDetails && !eventFields && (
              <h4 className="mb-2 text-sm font-semibold">Brief</h4>
            )}
            <p className="whitespace-pre-wrap break-words text-sm leading-6">
              {brief}
            </p>
          </div>
        )}
        {eventDetails && !eventFields && (
          <div>
            <h4 className="mb-2 text-sm font-semibold">Event details</h4>
            <p className="whitespace-pre-wrap break-words text-sm leading-6">
              {eventDetails}
            </p>
          </div>
        )}
      </MediaSection>
      {(media.needsCopyHelp || caption || media.usageNotes) && (
        <MediaSection title={media.assetOnly ? "Partner captions and usage notes" : "Draft copy"}>
          {media.needsCopyHelp && (
            <p className="text-sm">The Media team writes the copy.</p>
          )}
          {[
            [media.assetOnly ? "Partner captions" : "Post caption", caption],
            ["Usage notes", media.usageNotes || ""]
          ].map(([label, value]) => value ? (
              <div key={label}>
                <h4 className="text-sm font-semibold text-zinc-700">{label}</h4>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">
                  {value}
                </p>
              </div>
            ) : null
          )}
        </MediaSection>
      )}
      {(media.destinationUrl || media.links.length > 0) && (
        <MediaSection title="Links and assets">
          {media.destinationUrl && (
            <section
              aria-label="Requested publishing link"
            >
              <h4 className="text-sm font-semibold text-zinc-700">Link for readers</h4>
              <a
                href={media.destinationUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 block break-all text-sm text-ipn underline"
              >
                {media.destinationUrl}
              </a>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                <span className="font-semibold">Where to include it:</span>{" "}
                {media.linkPlacement}
              </p>
            </section>
          )}
          {media.links.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-zinc-700">
                Supporting materials
              </h4>
              <ul className="space-y-3">
                {media.links.map((link, i) => (
                  <li key={i} className="text-sm">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-ipn underline"
                    >
                      {link.label} {i + 1}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </MediaSection>
      )}
      {MEDIA_QUESTIONS.map(({ key, label }) => media[key] ? (
        <MediaSection key={key} title={label}>
          <p className="whitespace-pre-wrap break-words text-sm leading-6">
            <LinkedText value={media[key]} />
          </p>
        </MediaSection>
      ) : null)}
      {media.additionalDetails && (
        <MediaSection title="Notes for the Media team">
          <p className="whitespace-pre-wrap break-words text-sm leading-6">
            {media.additionalDetails}
          </p>
        </MediaSection>
      )}
    </div>
  )
}

function RequestDetail({
  record: r,
  data,
  busy,
  save
}: {
  record: WorkflowRequest
  data: Bootstrap
  busy: boolean
  save: Save
}) {
  const [editing, setEditing] = useState(false),
    [note, setNote] = useState("")
  const apply = (body: Record<string, unknown>) =>
    save({ revision: r.revision, ...body })
  const run = (body: Record<string, unknown>) =>
    void apply(body).catch(() => {})
  if (editing)
    return (
      <RequestForm
        kind={r.kind}
        data={data}
        busy={busy}
        save={save}
        close={() => setEditing(false)}
        record={r}
      />
    )
  return (
    <div className={r.kind === "media" ? "grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem]" : "flex flex-col gap-4"}>
      {r.kind === "media" ? (
        <>
          <MediaRequestSummary record={r} />
          <div className="lg:row-span-3">
            <Production
              record={r}
              people={data.people}
              match={matchInstagramPost(r, data.instagramPosts, data.requests)}
              busy={busy}
              save={apply}
            />
          </div>
        </>
      ) : (
        <ExpenseDetail record={r} data={data} busy={busy} save={apply} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        {![
          "posted",
          "purchased",
          "reimbursed",
          "awaiting_reimbursement",
          "cancelled"
        ].includes(r.status) && (
          <button
            className={`${secondary} self-start`}
            onClick={() => setEditing(true)}
          >
            Edit request
          </button>
        )}
        {r.kind === "media" && (
          <button
            className={`${secondary} self-start text-red-700`}
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Delete “${r.title}”? It will be removed from the queue and calendar. Cancel keeps the request visible instead.`))
                run({ action: "delete" })
            }}
          >
            Delete request
          </button>
        )}
      </div>
      <details
        open={r.kind === "expense"}
        className={r.kind === "expense" ? "border-t border-zinc-200 pt-4" : ""}
      >
        <summary className="cursor-pointer text-sm">
          <h3 className={r.kind === "media" ? "inline text-base font-bold" : "inline font-semibold"}>
            Activity history{" "}
            <span className="ml-1 font-normal text-zinc-500">
              ({data.activity.filter((a) => a.requestId === r.id).length})
            </span>
          </h3>
        </summary>
        <ol className="mt-3 space-y-3">
          {data.activity
            .filter((a) => a.requestId === r.id)
            .map((a) => (
              <li key={a.id}>
                <p className="flex flex-wrap gap-x-3 text-xs text-zinc-500">
                  <span>{a.actorName}</span>
                  <span>{a.event.replace(/_/g, " ")}</span>
                  <span>{new Date(a.createdAt).toLocaleString()}</span>
                </p>
                {a.note && (
                  <p className="mt-1 whitespace-pre-wrap text-sm">{a.note}</p>
                )}
              </li>
            ))}
        </ol>
        {r.kind === "media" && (
          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              run({ action: "comment", note })
            }}
          >
            <Field
              label="Add a comment"
              hint={r.status === "director_review" ? REVIEW_SLACK_HINT : undefined}
            >
              <textarea
                className={input}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
              />
            </Field>
            <button
              disabled={busy || !note.trim()}
              className={`${secondary} self-start`}
            >
              Add comment
            </button>
          </form>
        )}
      </details>
    </div>
  )
}
function PersonSelect({
  label,
  value,
  people,
  onChange,
  unassignedLabel = "Unassigned"
}: {
  label: string
  value: string
  people: Person[]
  onChange: (value: string) => void
  unassignedLabel?: string
}) {
  return (
    <Field label={label}>
      <select
        className={input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{unassignedLabel}</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </Field>
  )
}
function InstagramMatch({
  match: { post, by },
  onUse
}: {
  match: PostMatch
  onUse?: () => void
}) {
  const day = new Date(`${post.date}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  })
  return (
    <div role="group" aria-label="Instagram post" className="text-sm">
      <p className="font-medium text-zinc-900">
        {by === "title"
          ? `Instagram post found, ${day}`
          : `Possible Instagram post, ${day}. The date matches but the wording doesn't.`}
      </p>
      <p className="mt-1 line-clamp-2 text-zinc-600">{post.caption}</p>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <a href={post.url} target="_blank" rel="noreferrer" className="text-ipn underline">View post</a>
        {onUse && <button type="button" onClick={onUse} className="text-ipn underline">Use this link and date</button>}
      </div>
    </div>
  )
}
function Production({
  record: r,
  people,
  match,
  busy,
  save
}: {
  record: WorkflowRequest
  people: Person[]
  match: PostMatch | null
  busy: boolean
  save: Save
}) {
  const [owner, setOwner] = useState(r.media!.productionOwnerId)
  const [status, setStatus] = useState(r.status === "in_production" ? "assigned" : r.status)
  const [reviewNote, setReviewNote] = useState("")
  const publication = r.media!.deliverables[0]
  const [details, setDetails] = useState({
    scheduledDate: publication?.scheduledDate || "",
    assetUrl: publication?.assetUrl || "",
    publishedUrl: publication?.publishedUrl || "",
    linkedinUrl: publication?.linkedinUrl || "",
    postedDate: publication?.postedDate || ""
  })
  const locked = r.status === "posted"
  const assetOnly = Boolean(r.media!.assetOnly)
  const legacyMultiple = r.media!.deliverables.length > 1
  // A LinkedIn-only request needs just the one Published link.
  const { platforms } = r.media!
  const asksLinkedin =
    Boolean(publication?.linkedinUrl) ||
    platforms.includes("Media to advise") ||
    (platforms.includes("LinkedIn") && platforms.length > 1)
  const [problem, setProblem] = useState<{
    message: string
    fields: PublicationField[]
  } | null>(null)
  // Choosing Published fills in what we already know; moving away clears it.
  const [filled, setFilled] = useState<Partial<typeof details>>({})
  const changeStatus = (next: typeof status) => {
    setStatus(next)
    if (assetOnly || legacyMultiple) return
    if (next === "posted") {
      const today = new Date().toLocaleDateString("en-CA")
      const post = match?.by === "title" ? match.post : null
      const scheduled = details.scheduledDate
      const known: Partial<typeof details> = {}
      if (!details.publishedUrl && post) known.publishedUrl = post.url
      if (!details.postedDate)
        known.postedDate =
          post?.date || (scheduled && scheduled <= today ? scheduled : today)
      setFilled(known)
      update(known)
    } else {
      const undo: Partial<typeof details> = {}
      for (const key of ["publishedUrl", "postedDate"] as const)
        if (filled[key] && details[key] === filled[key]) undo[key] = ""
      setFilled({})
      update(undo)
    }
  }
  const update = (patch: Partial<typeof details>) => {
    setDetails({ ...details, ...patch })
    if (problem)
      setProblem({
        ...problem,
        fields: problem.fields.filter((field) => !(field in patch))
      })
  }
  const invalid = (field: PublicationField) =>
    problem?.fields.includes(field) || undefined
  const fieldClass = (field: PublicationField) =>
    invalid(field) ? `${input} border-red-500 ring-2 ring-red-500/15` : input
  const name = (id?: string) =>
    people.find((person) => person.id === id)?.name || "Unassigned"
  return (
    <section aria-label="Production and publication" >
      <h3 className="text-base font-bold">Production and publication</h3>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const missing = legacyMultiple
            ? null
            : missingPublicationFields(r.status, status, assetOnly, details) ||
              (!owner &&
              !assetOnly &&
              (status === "posted" || details.postedDate)
                ? {
                    message: "Select a media owner before recording publication.",
                    fields: []
                  }
                : null)
          setProblem(missing)
          if (missing) {
            const first = missing.fields[0]
            if (first)
              form
                .querySelector<HTMLInputElement>(`[data-field="${first}"]`)
                ?.focus()
            return
          }
          void save({
            action: "media_save",
            ownerId: owner,
            status,
            note: reviewNote,
            publication: details
          }).catch((e) =>
            setProblem({
              message: e instanceof Error ? e.message : "Unable to save.",
              fields: []
            })
          )
        }}
      >
        <fieldset disabled={busy || locked} className="mt-4 flex flex-col gap-4">
            <PersonSelect label="Media owner" people={people} value={owner} onChange={setOwner} />
            {(r.media!.acceptedAt || r.media!.reviewedAt) && (
              <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
                {r.media!.acceptedAt && (
                  <div>
                    <dt className="font-semibold text-zinc-600">Accepted by</dt>
                    <dd className="mt-1">{name(r.media!.acceptedBy)}, {displayDate(r.media!.acceptedAt.slice(0, 10))}</dd>
                  </div>
                )}
                {r.media!.reviewedAt && (
                  <div>
                    <dt className="font-semibold text-zinc-600">Approved by</dt>
                    <dd className="mt-1">{name(r.media!.reviewedBy)}, {displayDate(r.media!.reviewedAt.slice(0, 10))}</dd>
                  </div>
                )}
              </dl>
            )}
              <Field label="Move request to">
                <select className={input} value={status} onChange={(e) => changeStatus(e.target.value as typeof status)}>
                  {mediaStages(assetOnly).map((stage) => (
                    <option key={stage} value={stage}>{STATUS_LABELS[stage]}</option>
                  ))}
                </select>
              </Field>
              {!locked && (
                <Field
                  label={status === "needs_information" ? "What information is missing?" : "Review notes"}
                  hint={r.status === "director_review" && status !== "needs_information" ? REVIEW_SLACK_HINT : undefined}
                >
                  <textarea className={input} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} rows={3} maxLength={8000} required={status === "needs_information" && status !== r.status} />
                </Field>
              )}
            {legacyMultiple ? (
              <div className="space-y-3 text-sm">
                <p>This older request contains several outputs. Their saved records are retained below; use separate requests for future work.</p>
                {r.media!.deliverables.map((item) => (
                  <div key={item.id}>
                    <p className="font-medium">{item.name} ({item.platform})</p>
                    <p className="text-xs text-zinc-500">{item.status.replace(/_/g, " ")}</p>
                    {item.assetUrl && <a href={item.assetUrl} target="_blank" rel="noreferrer" className="mr-3 text-ipn underline">Final asset</a>}
                    {item.publishedUrl && <a href={item.publishedUrl} target="_blank" rel="noreferrer" className="text-ipn underline">Published content</a>}
                    {item.postedDate && <p>Posted {item.postedDate}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <>
                  <Field label="Final asset link">
                    <input type="url" data-field="assetUrl" aria-invalid={invalid("assetUrl")} className={fieldClass("assetUrl")} value={details.assetUrl} onChange={(e) => update({ assetUrl: e.target.value })} />
                  </Field>
                  <Field label={assetOnly ? "Planned delivery date" : "Scheduled posting date"}>
                    <input type="date" className={input} value={details.scheduledDate} onChange={(e) => update({ scheduledDate: e.target.value })} />
                  </Field>
                {!assetOnly && <>
                  <Field label="Published link (optional)">
                    <input type="url" className={input} value={details.publishedUrl} onChange={(e) => update({ publishedUrl: e.target.value })} />
                  </Field>
                  {asksLinkedin && (
                    <Field label="LinkedIn post link (optional)">
                      <input type="url" className={input} value={details.linkedinUrl} onChange={(e) => update({ linkedinUrl: e.target.value })} />
                    </Field>
                  )}
                  <Field label="Actual posting date">
                    <input type="date" data-field="postedDate" aria-invalid={invalid("postedDate")} className={fieldClass("postedDate")} value={details.postedDate} onChange={(e) => update({ postedDate: e.target.value })} />
                  </Field>
                </>}
                {match && (!details.publishedUrl || details.publishedUrl === match.post.url) && (
                  <InstagramMatch
                    match={match}
                    onUse={
                      locked || details.publishedUrl
                        ? undefined
                        : () => update({ publishedUrl: match.post.url, postedDate: match.post.date })
                    }
                  />
                )}
              </>
            )}
          {problem && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {problem.message}
            </p>
          )}
          {!locked && <button className={`${primary} self-start`}>{busy ? "Saving…" : "Save"}</button>}
        </fieldset>
      </form>
    </section>
  )
}

function ExpenseDetail({
  record: r,
  data,
  busy,
  save
}: {
  record: WorkflowRequest
  data: Bootstrap
  busy: boolean
  save: Save
}) {
  const e = r.expense!,
    approver = data.user.id === data.approverId
  const [note, setNote] = useState(""),
    [month, setMonth] = useState(e.expectedMonth),
    [paymentMethod, setMethod] = useState(approver ? "ipn_card" : "personal"),
    [actual, setActual] = useState(
      ((e.actualAmountCents ?? e.amountCents) / 100).toFixed(2)
    ),
    [purchaseDate, setDate] = useState(new Date().toISOString().slice(0, 10)),
    [account, setAccount] = useState("Relay"),
    [receipt, setReceipt] = useState(e.receiptUrl)
  const run = (body: Record<string, unknown>) => void save(body).catch(() => {})
  return (
    <div className="flex flex-col gap-5">
      <p className="whitespace-pre-wrap text-sm">{e.purpose}</p>
      {e.itemUrl && (
        <a
          href={e.itemUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-ipn underline"
        >
          Item / expense link
        </a>
      )}
      {e.approvedAt && (
        <p className="text-xs text-zinc-500">
          Approved by Justin · {e.approvedAt.slice(0, 10)} ·{" "}
          {usd(e.approvedAmountCents!)}
          {e.expectedMonth
            ? ` · Expected ${e.expectedMonth}`
            : " · Spending month not scheduled"}
        </p>
      )}
      {e.purchaseDate && (
        <p className="text-sm">
          Purchased {e.purchaseDate} · {usd(e.actualAmountCents!)} ·{" "}
          {e.paymentMethod === "personal" ? "Paid personally" : e.account}
          {e.paidDate ? ` · IPN payment ${e.paidDate}` : ""}
        </p>
      )}
      {e.receiptUrl && (
        <a
          href={e.receiptUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-ipn underline"
        >
          View saved receipt
        </a>
      )}
      {r.status === "pending" && approver && (
        <div className="grid gap-4 rounded-xl bg-ipn-light p-4 sm:grid-cols-2">
          <Field label="Expected spending month (optional)">
            <input
              type="month"
              className={input}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </Field>
          <Field label="Decision note / rejection reason">
            <textarea
              className={input}
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <div className="flex gap-3">
            <button
              disabled={busy}
              className={primary}
              onClick={() =>
                run({ action: "approve", expectedMonth: month, note })
              }
            >
              Approve expense
            </button>
            <button
              disabled={busy || !note.trim()}
              className={secondary}
              onClick={() => run({ action: "reject", note })}
            >
              Reject expense
            </button>
          </div>
        </div>
      )}
      {r.status === "approved" && (
        <form
          className="grid gap-4 rounded-xl border border-zinc-200 p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            run({
              action: "purchase",
              actualAmountCents: actual,
              purchaseDate,
              paymentMethod,
              account,
              receiptUrl: receipt
            })
          }}
        >
          <h3 className="font-semibold sm:col-span-2">Record the purchase</h3>
          <Field label="Paid with">
            <select
              className={input}
              value={approver ? paymentMethod : "personal"}
              onChange={(e) => setMethod(e.target.value)}
            >
              {approver && <option value="ipn_card">IPN debit card</option>}
              <option value="personal">
                Personal funds — reimbursement needed
              </option>
            </select>
          </Field>
          <Field
            label="Actual cost (USD)"
            hint="For example, $45.00: enter 45.00 without the $ sign. The amount must stay within the approved cost."
          >
            <input
              type="text"
              inputMode="decimal"
              pattern="[0-9]+([.][0-9]{1,2})?"
              placeholder="45.00"
              className={input}
              value={actual}
              onChange={(e) => {
                if (/^\d*(\.\d{0,2})?$/.test(e.target.value))
                  setActual(e.target.value)
              }}
              required
            />
          </Field>
          <Field label="Purchase date">
            <input
              type="date"
              className={input}
              value={purchaseDate}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          {approver && paymentMethod === "ipn_card" && (
            <Field label="Payment account">
              <select
                className={input}
                value={account}
                onChange={(e) => setAccount(e.target.value)}
              >
                <option>Relay</option>
                <option>Reconsider</option>
              </select>
            </Field>
          )}
          <Field
            label="Receipt link (Drive / Canva)"
            hint="Add the receipt now or save it after purchase."
          >
            <input
              type="url"
              className={input}
              value={receipt}
              onChange={(e) => setReceipt(e.target.value)}
            />
          </Field>
          <button className={`${primary} justify-self-start`} disabled={busy}>
            Record purchase
          </button>
        </form>
      )}
      {r.status === "awaiting_reimbursement" && approver && (
        <form
          className="grid gap-4 rounded-xl bg-ipn-light p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            run({ action: "reimburse", paidDate: purchaseDate, account })
          }}
        >
          <h3 className="font-semibold sm:col-span-2">
            Record reimbursement payment
          </h3>
          <Field label="Reimbursement payment date">
            <input
              type="date"
              className={input}
              value={purchaseDate}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Payment account">
            <select
              className={input}
              value={account}
              onChange={(e) => setAccount(e.target.value)}
            >
              <option>Relay</option>
              <option>Reconsider</option>
            </select>
          </Field>
          <button disabled={busy} className={`${primary} justify-self-start`}>
            Mark reimbursed
          </button>
        </form>
      )}
      {["purchased", "awaiting_reimbursement", "reimbursed"].includes(
        r.status
      ) && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            run({ action: "receipt", receiptUrl: receipt })
          }}
        >
          <Field label="Add or update receipt link">
            <input
              type="url"
              className={input}
              value={receipt}
              onChange={(e) => setReceipt(e.target.value)}
              required
              placeholder="Google Drive or Canva link"
            />
          </Field>
          <button disabled={busy} className={`${secondary} self-start`}>
            Save receipt
          </button>
        </form>
      )}
      {approver &&
        ["approved", "awaiting_reimbursement"].includes(r.status) && (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              run({ action: "schedule", expectedMonth: month })
            }}
          >
            <Field label="Expected spending month">
              <input
                type="month"
                className={input}
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </Field>
            <button className={secondary} disabled={busy}>
              Save spending month
            </button>
          </form>
        )}
      {["pending", "approved", "rejected"].includes(r.status) && (
        <button
          disabled={busy}
          className={`${secondary} self-start`}
          onClick={() => run({ action: "cancel" })}
        >
          Cancel request
        </button>
      )}
    </div>
  )
}
