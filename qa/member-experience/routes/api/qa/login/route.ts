import { NextResponse, type NextRequest } from "next/server"
import { QA_USERS, resetQaState } from "@/lib/qa-fixtures/engine"
import { WHATS_NEW_COOKIE } from "@/lib/whats-new/since"

// Local preview only: choose which fictional member is signed in.
export function GET(request: NextRequest) {
  const url = request.nextUrl
  const as = url.searchParams.get("as")
  if (url.searchParams.get("reset") === "1") resetQaState()
  const next = url.searchParams.get("next") || "/dashboard"
  const response = NextResponse.redirect(new URL(next.startsWith("/") ? next : "/dashboard", request.url))
  const id = as === "new" ? QA_USERS.newMember.id : as === "active" ? QA_USERS.activeMember.id : null
  if (id) response.cookies.set("qa-user", id, { path: "/", sameSite: "lax" })
  else response.cookies.delete("qa-user")
  // Start a fresh visit, so "What's new" counts from the member's last visit again.
  response.cookies.set(WHATS_NEW_COOKIE, "", { path: "/dashboard", maxAge: 0 })
  return response
}
