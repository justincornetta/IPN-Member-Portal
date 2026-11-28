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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900 sm:text-4xl">Conferences</h1>
        <p className="mt-2 max-w-2xl text-base leading-7 text-zinc-600">
          Conferences IPN members are heading to, with member discounts, IPN meetups and
          who&apos;s going. RSVP so other members can find you there.
        </p>
      </div>

      <ConferencesGrid conferences={conferences} pastConferences={pastConferences} />
    </div>
  )
}
