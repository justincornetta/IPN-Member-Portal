import type { ReactNode } from "react"

/** What a list shows when it has nothing: what is missing, and one way forward. */
export default function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-10 text-center">
      <p className="text-[15px] font-medium text-zinc-800">{title}</p>
      {children}
    </div>
  )
}
