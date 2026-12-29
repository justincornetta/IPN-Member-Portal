import type { ComponentType, ReactNode, SVGProps } from "react"

/** One labelled event detail (When, Where, With, Attending) with its icon. */
export default function EventFact({
  icon: Icon,
  label,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Icon className="mt-0.5 h-5 w-5 flex-none text-zinc-500" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-sm font-semibold leading-6 text-zinc-900">{label}</dt>
        <dd className="text-[15px] leading-6 text-zinc-700">{children}</dd>
      </div>
    </div>
  )
}
