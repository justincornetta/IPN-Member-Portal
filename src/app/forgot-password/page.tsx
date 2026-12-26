"use client"

import { useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { sendPasswordResetEmail } from "@/lib/auth/actions"
import AuthCard, { AuthError, AuthField } from "@/components/auth/AuthCard"

function ForgotPasswordCard() {
  const searchParams = useSearchParams()
  const expired = searchParams.get("expired") === "1"
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const email = (new FormData(e.currentTarget).get("email") as string).trim()
    const result = await sendPasswordResetEmail(email)
    if (result?.error) {
      setError(result.error)
      setLoading(false)
    } else {
      setSent(true)
    }
  }

  return (
    <AuthCard
      title={sent ? "Check your inbox" : "Reset your password"}
      intro={
        sent
          ? "A reset link is on its way. It may take a minute to arrive."
          : expired
            ? "Your reset link has expired. Enter your email to get a new one."
            : undefined
      }
    >
      {!sent && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <AuthField id="email" label="Email" type="email" autoComplete="email" autoFocus />
          <AuthError message={error} />
          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? "Sending…" : "Email me a reset link"}
          </button>
        </form>
      )}
      <p className="mt-4 text-center text-sm">
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-ipn hover:underline sm:min-h-0">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordCard />
    </Suspense>
  )
}
