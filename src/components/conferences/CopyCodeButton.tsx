"use client"

import { useState } from "react"

export default function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API unavailable — no-op, code is still visible to select/copy manually.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? `Copied ${code}` : `Copy code ${code}`}
      className="inline-flex min-h-11 flex-shrink-0 items-center gap-3 rounded-lg border-2 border-dashed border-sun-dark bg-[#fffaea] px-3.5 py-2 transition hover:bg-[#fff4cc]"
    >
      <span className="font-mono text-base font-bold tracking-wider text-sun-ink">{code}</span>
      <span className={`text-sm font-semibold ${copied ? "text-[#17633a]" : "text-ipn"}`}>
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  )
}
