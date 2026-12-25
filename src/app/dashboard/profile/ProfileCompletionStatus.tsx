import type { ProfileCompletionField, ProfileCompletionItem } from "./profile-completion"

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
  // Nothing left to do: no card. Finished items drop off the list as they are completed.
  if (completedCount === totalCount) return null
  const remaining = items.filter((item) => !item.complete)

  return (
    <section
      aria-labelledby="profile-completion-heading"
      className="rounded-2xl border border-ipn-rule bg-white p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="profile-completion-heading" className="text-lg font-semibold text-zinc-900">
          Complete your profile
        </h2>
        <p className="shrink-0 text-sm text-zinc-600" aria-live="polite">
          {completedCount} of {totalCount} done
        </p>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-ipn-soft"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={totalCount}
        aria-valuenow={completedCount}
        aria-label={`${completedCount} of ${totalCount} profile essentials complete`}
      >
        <div
          className="h-full rounded-full bg-ipn transition-[width] motion-reduce:transition-none"
          style={{ width: `${(completedCount / totalCount) * 100}%` }}
        />
      </div>

      <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
        {remaining.map((item) => (
          <li key={item.field} className="flex min-h-11 items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-900">{item.label}</p>
              {item.detailLabel && <p className="text-xs text-zinc-600">{item.detailLabel}</p>}
            </div>
            <button
              type="button"
              onClick={() => onFocusField(item.field)}
              className="min-h-11 shrink-0 rounded-md px-1 text-right text-sm font-semibold text-ipn underline-offset-4 hover:underline"
            >
              {item.actionLabel}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
