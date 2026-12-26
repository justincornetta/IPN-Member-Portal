"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import AuthCard, { AuthError, AuthField } from "@/components/auth/AuthCard"

export default function ResetPasswordPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const fd = new FormData(e.currentTarget)
    const password = fd.get("password") as string
    const confirm = fd.get("confirm") as string

    if (password.length < 8) {
      setError("Password must be at least 8 characters")
      return
    }
    if (password !== confirm) {
      setError("Passwords don't match")
      return
    }

    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    router.push("/dashboard")
  }

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField id="password" label="New password" type="password" autoComplete="new-password" autoFocus placeholder="At least 8 characters" />
        <AuthField id="confirm" label="Confirm password" type="password" autoComplete="new-password" />
        <AuthError message={error} />
        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading ? "Updating…" : "Update password"}
        </button>
      </form>
    </AuthCard>
  )
}
