type Props = {
  src?: string | null
  className?: string
  /** Photos (conference covers) fill the frame; event graphics are never cropped. */
  fit?: "contain" | "cover"
}

/**
 * Event artwork is a complete graphic, so never crop it to fill a frame.
 * Events without artwork get the brand panel instead of a lone logo.
 */
export default function EventArtwork({ src, className = "", fit = "contain" }: Props) {
  if (!src) {
    return (
      <div className={`relative aspect-[2/1] overflow-hidden bg-plum ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/neural/quiet-synapses-full-width.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/ipn-mark-white.png" alt="" className="absolute left-1/2 top-1/2 h-1/4 w-auto -translate-x-1/2 -translate-y-1/2" />
      </div>
    )
  }

  return (
    <div className={`relative aspect-[2/1] overflow-hidden bg-[#f6f1fb] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className={`absolute inset-0 h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
      />
    </div>
  )
}
