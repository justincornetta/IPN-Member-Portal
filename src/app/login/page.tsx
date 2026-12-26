"use client"

import { useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { signIn } from "@/lib/auth/actions"
import { getPortalAnalyticsContext, trackPortalEvent } from "@/lib/portal-analytics/client"
import AuthCard, { AuthError, AuthField } from "@/components/auth/AuthCard"

function LoginCard() {
  const searchParams = useSearchParams()
  const next = searchParams.get("next") ?? ""
  const urlError = searchParams.get("error")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const fd = new FormData(e.currentTarget)
    const analytics = getPortalAnalyticsContext()
    trackPortalEvent("sign_in_submit")
    const result = await signIn(
      fd.get("email") as string,
      fd.get("password") as string,
      next || undefined,
      analytics,
    )
    if (result?.error) {
      setError(result.error)
      setLoading(false)
    }
  }

  return (
    <AuthCard title="Sign in">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField id="email" label="Email" type="email" autoComplete="email" />
        <div>
          <AuthField id="password" label="Password" type="password" autoComplete="current-password" />
          <Link href="/forgot-password" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-ipn hover:underline sm:min-h-8">
            Forgot password?
          </Link>
        </div>
        <AuthError message={error ?? urlError} />
        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-zinc-600">
        New to IPN?{" "}
        <Link
          href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
          className="inline-flex min-h-11 items-center font-medium text-ipn hover:underline sm:min-h-0"
        >
          Create account
        </Link>
      </p>
    </AuthCard>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginCard />
    </Suspense>
  )
}
