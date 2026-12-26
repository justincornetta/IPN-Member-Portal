import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"

/** Search box for a list on the same page. The placeholder says what is searched; the label is for screen readers. */
export default function SearchField({
  label,
  placeholder,
  value,
  onChange,
  className = "",
}: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{label}</span>
      <MagnifyingGlassIcon
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-h-11 w-full rounded-xl border border-zinc-300 bg-white pl-9 pr-3 text-base text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-ipn focus:ring-2 focus:ring-ipn/20 sm:text-sm"
      />
    </label>
  )
}
