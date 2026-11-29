import type { ComponentType, ReactNode, SVGProps } from "react"

/** One labelled event detail (When, Where, With, Attending) with a soft violet icon tile. */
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
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-ipn-light text-ipn">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</dt>
        <dd className="mt-0.5 text-[15px] leading-6 text-zinc-800">{children}</dd>
      </div>
    </div>
  )
}
