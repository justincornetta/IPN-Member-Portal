import { NextResponse } from "next/server"
import { unsubscribeFromBulletin } from "@/lib/bulletin/unsubscribe"

/** One-click unsubscribe, called by Gmail and Apple Mail (RFC 8058). */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  try {
    return (await unsubscribeFromBulletin(token))
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Unknown link" }, { status: 404 })
  } catch (error) {
    console.error("[bulletin] unsubscribe failed:", error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "Try again" }, { status: 500 })
  }
}

/** Someone who opens the address gets the page with a button; opening alone changes nothing. */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return NextResponse.redirect(new URL(`/bulletin/unsubscribe/${encodeURIComponent(token)}`, request.url))
}
