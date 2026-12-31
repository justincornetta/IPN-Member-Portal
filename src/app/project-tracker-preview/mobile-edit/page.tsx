import type { Metadata } from "next"
import MobileEdit from "@/components/project-tracker-preview/MobileEdit"

export const metadata: Metadata = {
  title: "Edit Meeting Updates | IPN Member Portal",
  description: "Prototype page for checking meeting updates before they are saved.",
  robots: { index: false, follow: false },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ batch?: string | string[] }> }) {
  const { batch } = await searchParams
  return <MobileEdit batchId={typeof batch === "string" ? batch : null} />
}
