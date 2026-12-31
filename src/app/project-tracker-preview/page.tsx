import type { Metadata } from "next"
import TrackerApp from "@/components/project-tracker-preview/TrackerApp"

export const metadata: Metadata = {
  title: "Project Tracker Prototype | IPN Member Portal",
  description: "Prototype of the IPN project tracker and director review.",
  robots: { index: false, follow: false },
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const entries = Object.entries(await searchParams).flatMap(([key, value]) => (typeof value === "string" ? [[key, value]] : []))
  return <TrackerApp initialSearch={entries.length ? `?${new URLSearchParams(entries)}` : ""} />
}
