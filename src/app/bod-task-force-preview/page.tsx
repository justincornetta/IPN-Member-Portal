import type { Metadata } from "next"
import BodTaskForcePrototype from "@/components/bod-task-force/BodTaskForcePrototype"

// Unlisted demo for the Dec 8 BoD call. No login, no backend writes: all
// edits live in this browser's localStorage.
export const metadata: Metadata = {
  title: "IPN Task-Force PM & BoD Deck Prototype",
  robots: { index: false, follow: false },
}

export default function BodTaskForcePreviewPage() {
  return <BodTaskForcePrototype />
}
