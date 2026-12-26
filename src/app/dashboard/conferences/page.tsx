import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { listPublishedConferences, listPastConferences } from "@/lib/conferences/queries"
import {
  mergeCompletedAndHistoricalConferences,
  splitConferencesByEndDate,
} from "@/lib/conferences/lifecycle"
import ConferencesGrid from "./ConferencesGrid"

export default async function ConferencesPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const [publishedConferences, historicalConferences] = await Promise.all([
    listPublishedConferences(),
    listPastConferences(),
  ])
  const { upcoming: conferences, completed } = splitConferencesByEndDate(publishedConferences)
  const pastConferences = mergeCompletedAndHistoricalConferences(completed, historicalConferences)

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Conferences</h1>
      <ConferencesGrid conferences={conferences} pastConferences={pastConferences} />
    </div>
  )
}
