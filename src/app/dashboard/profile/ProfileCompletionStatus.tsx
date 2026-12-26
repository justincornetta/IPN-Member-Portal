import type { ProfileCompletionField, ProfileCompletionItem } from "./profile-completion"

/** What is still missing, each item leading to its field. Nothing is shown once the profile is complete. */
export default function ProfileCompletionStatus({
  completedCount,
  totalCount,
  items,
  onFocusField,
}: {
  completedCount: number
  totalCount: number
  items: ProfileCompletionItem[]
  onFocusField: (field: ProfileCompletionField) => void
}) {
  const missing = items.filter((item) => !item.complete)
  if (missing.length === 0) return null

  return (
    <section aria-labelledby="profile-completion-heading" className="rounded-2xl bg-ipn-soft p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="profile-completion-heading" className="text-base font-semibold text-zinc-900">
          Finish your profile
        </h2>
        <p className="text-sm tabular-nums text-zinc-700">{completedCount} of {totalCount} done</p>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-white"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={totalCount}
        aria-valuenow={completedCount}
        aria-label={`${completedCount} of ${totalCount} profile essentials complete`}
      >
        <div className="h-full rounded-full bg-ipn" style={{ width: `${(completedCount / totalCount) * 100}%` }} />
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {missing.map((item) => (
          <li key={item.field}>
            <button
              type="button"
              onClick={() => onFocusField(item.field)}
              className="btn btn-secondary btn-sm min-h-11 sm:min-h-9"
            >
              {item.actionLabel}
              {item.detailLabel && <span className="font-normal text-zinc-600">({item.detailLabel})</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
