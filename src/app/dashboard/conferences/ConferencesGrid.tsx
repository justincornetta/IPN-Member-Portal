"use client"

import { useMemo } from "react"
import ConferenceCard from "@/components/conferences/ConferenceCard"
import PastConferenceCard from "@/components/conferences/PastConferenceCard"
import EmptyState from "@/components/ui/EmptyState"
import SearchField from "@/components/ui/SearchField"
import { useUrlParam, useUrlSearch } from "@/lib/use-url-param"
import type { ConferenceRecord, PastConferenceRecord } from "@/lib/conferences/types"

const ALL_CATEGORIES = "all"
export default function ConferencesGrid({
  conferences,
  pastConferences,
}: {
  conferences: ConferenceRecord[]
  pastConferences: PastConferenceRecord[]
}) {
  const [tab, setTab] = useUrlParam("tab", "upcoming")
  const [query, setQuery] = useUrlSearch()
  const [category, setCategory] = useUrlParam("category", ALL_CATEGORIES)

  const categories = useMemo(
    () => Array.from(new Set(conferences.map((conference) => conference.category))),
    [conferences],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return conferences
      .filter((conference) => category === ALL_CATEGORIES || conference.category === category)
      .filter((conference) =>
        q
          ? conference.name.toLowerCase().includes(q) ||
            (conference.city ?? "").toLowerCase().includes(q) ||
            (conference.organizer ?? "").toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  }, [conferences, query, category])

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Upcoming or past" className="tab-row">
        {([["upcoming", "Upcoming"], ["past", "Past"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={(tab === "past" ? "past" : "upcoming") === id}
            onClick={() => setTab(id)}
            className="tab"
          >
            {label}
          </button>
        ))}
      </div>

      {tab !== "past" ? (
        conferences.length === 0 ? (
          <EmptyState title="No upcoming conferences right now." />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                label="Search conferences by name, city, or organizer"
                placeholder="Search name, city or organizer"
                value={query}
                onChange={setQuery}
                className="w-full sm:w-72"
              />
              {categories.length > 1 && (
                <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
                  {[ALL_CATEGORIES, ...categories].map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={category === item}
                      onClick={() => setCategory(item)}
                      className="chip"
                    >
                      {item === ALL_CATEGORIES ? "All" : item}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filtered.length ? (
              <div className="grid min-w-0 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((conference, index) => (
                  <ConferenceCard key={conference.id} conference={conference} priority={index === 0} />
                ))}
              </div>
            ) : (
              <EmptyState title="No conferences match.">
                <button
                  type="button"
                  onClick={() => {
                    setQuery("")
                    setCategory(ALL_CATEGORIES)
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Clear filters
                </button>
              </EmptyState>
            )}
          </>
        )
      ) : pastConferences.length ? (
        <div className="grid min-w-0 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {pastConferences.map((conference) => (
            <PastConferenceCard key={conference.id} conference={conference} />
          ))}
        </div>
      ) : (
        <EmptyState title="No past conferences yet." />
      )}
    </div>
  )
}
