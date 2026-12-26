import Image from "next/image"

export function BrandLockup() {
  return (
    <div className="flex items-center gap-3">
      <Image src="/onboarding/ipn-logo.png" alt="" width={44} height={44} priority className="h-10 w-10 rounded-full sm:h-11 sm:w-11" />
      <span className="text-sm font-semibold leading-tight text-white max-sm:sr-only">
        Intercollegiate
        <br />
        Psychedelics Network
      </span>
    </div>
  )
}
