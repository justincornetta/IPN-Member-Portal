"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import icon from "../../assets/purple_icon.png"
import NeuralBackground from "@/components/NeuralBackground"

// The same six features and descriptions as the "Member portal" section of
// intercollegiatepsychedelics.net. Only the icons and titles show; the
// description appears on hover, focus or tap so the card stays compact.
const FEATURES = [
  {
    label: "Events & meetups",
    description: "RSVP for IPN events and meetups at conferences.",
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4.5" width="18" height="16.5" rx="2" /><path d="M8 2.5v4M16 2.5v4M3 9.5h18M9 15l2 2 4-4" />
      </svg>
    ),
  },
  {
    label: "Conferences",
    description: "Browse and sign up for upcoming conferences, with IPN-exclusive member discount codes.",
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-6V7Z" /><path d="M13 5v2M13 11v2M13 17v2" />
      </svg>
    ),
  },
  {
    label: "Member directory",
    description: "Find members in your area and connect with people who share your interests.",
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" /><circle cx="9.5" cy="7.5" r="3.5" /><path d="M21 20v-1.5a4 4 0 0 0-3-3.87M16 4.13a3.5 3.5 0 0 1 0 6.75" />
      </svg>
    ),
  },
  {
    label: "Discounts & resources",
    description: "Access a growing collection of IPN-exclusive discounts and resources.",
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 4.5h6a4 4 0 0 1 4 4V21a3 3 0 0 0-3-3H2V4.5ZM22 4.5h-6a4 4 0 0 0-4 4V21a3 3 0 0 1 3-3h7V4.5Z" />
      </svg>
    ),
  },
  {
    label: "WhatsApp community",
    description: "Join announcements, event-specific chats, and conversations with other members.",
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22l5.9-2Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" />
      </svg>
    ),
  },
  {
    label: "Future programming",
    description: "Get access to future programs, including IPN Connect, Mentorship, and more.",
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 21v-9" /><path d="M12 12c0-3.9 2.7-6.5 7-7 0 4.3-2.6 7-7 7Z" /><path d="M12 14.5C12 11.4 9.8 9.4 5 9c0 3.6 2.3 5.5 7 5.5Z" />
      </svg>
    ),
  },
]

export default function Home() {
  const cardRef = useRef<HTMLElement>(null)
  const featuresRef = useRef<HTMLUListElement>(null)
  const [openFeature, setOpenFeature] = useState<number | null>(null)

  // A tap opens a description; tapping elsewhere or pressing Escape closes it.
  useEffect(() => {
    if (openFeature === null) return
    const close = (event: PointerEvent) => {
      if (!featuresRef.current?.contains(event.target as Node)) setOpenFeature(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenFeature(null)
    }
    document.addEventListener("pointerdown", close)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", close)
      document.removeEventListener("keydown", escape)
    }
  }, [openFeature])

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-4 font-sans sm:px-6 sm:py-16">
      <NeuralBackground avoidRef={cardRef} />

      <main ref={cardRef} className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-5 rounded-2xl border border-zinc-200 bg-white px-5 py-6 text-center shadow-xl sm:gap-8 sm:px-8 sm:py-12">

        {/* Identity */}
        <div className="flex flex-col items-center gap-3 sm:gap-4">
          <Image src={icon} alt="IPN" height={48} width={48} className="h-11 w-auto sm:h-12" />
          <p className="text-sm font-semibold text-ipn sm:text-base">Intercollegiate Psychedelics Network</p>
          <div className="flex flex-col gap-1.5 sm:gap-2">
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 sm:text-5xl">
              Member Portal
            </h1>
            <p className="mx-auto max-w-md text-sm leading-6 text-zinc-500 sm:text-lg sm:leading-relaxed">
              A unified home for IPN&apos;s growing community of students,
              researchers, and professionals.
            </p>
          </div>
        </div>

        {/* Features: the six from the website. Hover, focus or tap shows the description. */}
        <ul ref={featuresRef} className="grid w-full grid-cols-3 gap-x-2 gap-y-3 sm:gap-x-4 sm:gap-y-4">
          {FEATURES.map((f, index) => {
            const open = openFeature === index
            const column = index % 3
            const align = column === 0 ? "left-0" : column === 2 ? "right-0" : "left-1/2 -translate-x-1/2"
            return (
              <li
                key={f.label}
                className="relative"
                onPointerEnter={(event) => event.pointerType === "mouse" && setOpenFeature(index)}
                onPointerLeave={(event) => event.pointerType === "mouse" && setOpenFeature((current) => (current === index ? null : current))}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  aria-describedby={open ? `feature-tip-${index}` : undefined}
                  onClick={() => setOpenFeature(open ? null : index)}
                  onFocus={(event) => event.currentTarget.matches(":focus-visible") && setOpenFeature(index)}
                  onBlur={() => setOpenFeature((current) => (current === index ? null : current))}
                  className={`group flex w-full flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipn sm:py-2.5 ${open ? "bg-ipn-light/60" : "hover:bg-ipn-light/40"}`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ipn-light text-ipn sm:h-9 sm:w-9">{f.icon}</span>
                  <span className="text-xs font-semibold leading-4 text-zinc-800 sm:text-sm sm:leading-5">{f.label}</span>
                </button>
                {open && (
                  <p
                    id={`feature-tip-${index}`}
                    role="tooltip"
                    className={`absolute top-full z-20 mt-1 w-52 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left text-xs leading-5 text-zinc-600 shadow-lg sm:w-56 ${align}`}
                  >
                    {f.description}
                  </p>
                )}
              </li>
            )
          })}
        </ul>

        {/* CTAs */}
        <div className="flex flex-col items-center gap-3">
          <div className="grid w-full grid-cols-1 gap-3 sm:flex sm:w-auto">
            <Link
              href="/register"
              className="btn btn-primary btn-lg flex items-center justify-center"
            >
              Create account
            </Link>
            <Link
              href="/login"
              className="flex min-h-11 items-center justify-center rounded-lg border border-zinc-300 bg-white/80 px-6 py-2.5 text-sm font-medium text-zinc-700 shadow-sm backdrop-blur-sm transition hover:bg-zinc-50"
            >
              Sign in
            </Link>
          </div>

        </div>

      </main>
    </div>
  )
}
