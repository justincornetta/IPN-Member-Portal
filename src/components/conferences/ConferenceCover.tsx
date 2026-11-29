import Image from "next/image"

type ConferenceCoverProps = {
  imageUrl: string | null
  category: string | null
  hasMeetup?: boolean
  className?: string
  sizes: string
  priority?: boolean
}

export default function ConferenceCover({
  imageUrl,
  category,
  hasMeetup = false,
  className = "",
  sizes,
  priority = false,
}: ConferenceCoverProps) {
  return (
    <div className={`relative aspect-video overflow-hidden bg-plum ${className}`}>
      {!imageUrl && (
        // No photo yet: the brand panel (fibre artwork and IPN mark), never a loud gradient.
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/neural/quiet-synapses-full-width.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/ipn-mark-white.png" alt="" className="absolute left-1/2 top-1/2 h-1/5 w-auto -translate-x-1/2 -translate-y-1/2 opacity-90" />
        </>
      )}
      {imageUrl && (
        <>
          <Image
            src={imageUrl}
            alt=""
            fill
            priority={priority}
            sizes={sizes}
            unoptimized
            className="object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/5" />
        </>
      )}

      {category && (
        <span className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-1 text-[11px] font-medium text-zinc-800 shadow-sm backdrop-blur-sm sm:left-4 sm:top-4">
          {category}
        </span>
      )}
      {hasMeetup && (
        <span className="absolute right-3 top-3 rounded-md bg-ipn px-2 py-1 text-[11px] font-medium text-white shadow-sm sm:right-4 sm:top-4">
          IPN meetup
        </span>
      )}
    </div>
  )
}
