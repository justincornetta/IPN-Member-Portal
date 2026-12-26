import type { ComponentType, ReactNode, SVGProps } from "react"

/** One event detail (When, Where, With). The icon is the visible label; the name is there for screen readers. */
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
      <dt className="mt-0.5 flex-none text-ipn">
        <Icon className="h-5 w-5" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0 text-[15px] leading-6 text-zinc-800">{children}</dd>
    </div>
  )
}
