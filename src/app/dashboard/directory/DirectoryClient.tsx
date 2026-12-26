"use client"

import dynamic from "next/dynamic"
import { useState, useEffect, useId, useTransition, useCallback, useMemo, useRef } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { PERSONA_OPTIONS } from "@/lib/constants/registration"
import type {
  ConnectionEntry,
  DirectoryMapCity,
  DirectoryMember,
  DirectoryParams,
  DirectoryContact,
} from "@/lib/directory/types"
import { AdjustmentsHorizontalIcon, CheckIcon, ChevronRightIcon, XMarkIcon } from "@heroicons/react/24/outline"
import { memberAffiliation, memberStage, memberLocation } from "@/lib/directory/presentation"
import { directoryQueryKey, reconcileDirectoryMembers } from "@/lib/directory/browsing-state"
import { memberMatchesDirectorySearch } from "@/lib/directory/search"
import { loadMoreDirectoryMembers } from "@/lib/directory/actions"
import MemberProfileModal, { getInitials } from "@/components/directory/MemberProfileModal"
import Dialog from "@/components/ui/Dialog"
import EmptyState from "@/components/ui/EmptyState"
import SearchField from "@/components/ui/SearchField"
import RequestsPanel, { type ConnectionRow } from "./RequestsPanel"

const MapDirectoryView = dynamic(() => import("./MapDirectoryView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[680px] items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-sm font-medium text-zinc-500">
      Loading map…
    </div>
  ),
})

const PERSONAS = PERSONA_OPTIONS.map((o) => o.value)
type DirectoryView = "list" | "map"

function directoryViewFromParam(value: string | null): DirectoryView {
  return value === "map" || value === "globe" ? "map" : "list"
}

function MemberCard({
  member,
  connectionEntry,
  isSelf,
  onOpen,
}: {
  member: DirectoryMember
  connectionEntry?: ConnectionEntry
  isSelf: boolean
  onOpen: (m: DirectoryMember) => void
}) {
  const name = [member.first_name, member.last_name].filter(Boolean).join(" ") || "Member"
  const affiliation = memberAffiliation(member)
  const metadata = [memberStage(member.persona), memberLocation(member)].filter(Boolean).join(" · ")
  const isConnected = connectionEntry?.status === "accepted"

  return (
    <button
      type="button"
      onClick={() => onOpen(member)}
      aria-label={`View ${name}'s profile${isSelf ? " (you)" : ""}${isConnected ? " (connected)" : ""}`}
      data-analytics-event="curated_click"
      data-analytics-id={`directory-profile-card-${member.id}`}
      data-analytics-label="Directory profile card"
      className="group flex min-w-0 w-full items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 text-left transition-colors hover:border-ipn/40 sm:items-start sm:gap-4 sm:p-4"
    >
      <span className="relative mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ipn text-base font-semibold text-white sm:h-14 sm:w-14 sm:text-lg">
        {member.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={member.avatar_url} alt="" width={56} height={56} className="h-full w-full rounded-full object-cover" />
        ) : getInitials(member.first_name, member.last_name)}
        {isConnected && <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-green-700 p-0.5 ring-2 ring-white"><CheckIcon className="h-3 w-3" aria-hidden="true" /></span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base leading-snug font-semibold text-zinc-900 [overflow-wrap:anywhere] group-hover:text-ipn">{name}</span>
        {affiliation && <span className="mt-0.5 block text-sm leading-5 text-zinc-700 [overflow-wrap:anywhere]">{affiliation}</span>}
        {metadata && <span className="mt-0.5 block text-sm leading-5 text-zinc-600 [overflow-wrap:anywhere]">{metadata}</span>}
      </span>
      <ChevronRightIcon className="h-4 w-4 shrink-0 text-zinc-500 sm:hidden" aria-hidden="true" />
    </button>
  )
}


const FILTER_INPUT =
  "min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-base text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-ipn focus:ring-2 focus:ring-ipn/20 sm:text-sm"

function CheckboxGroup({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string
  options: string[]
  selected: string[]
  onToggle: (option: string) => void
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-zinc-900">{legend}</legend>
      <div className="mt-1 max-h-52 overflow-y-auto">
        {options.map((option) => (
          <label key={option} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[15px] text-zinc-800">
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={() => onToggle(option)}
              className="h-4 w-4 flex-none accent-ipn"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Uses the shared dialog, so Escape, focus and the phone sheet all behave like the rest of the portal. */
function FilterDialog({
  open,
  onClose,
  personas,
  onTogglePersona,
  school,
  onSchool,
  schools,
  field,
  onField,
  tags,
  onToggleTag,
  availableTags,
  onApply,
  onClear,
  hasActiveFilters,
}: {
  open: boolean
  onClose: () => void
  personas: string[]
  onTogglePersona: (p: string) => void
  school: string
  onSchool: (v: string) => void
  schools: string[]
  field: string
  onField: (v: string) => void
  tags: string[]
  onToggleTag: (t: string) => void
  availableTags: string[]
  onApply: () => void
  onClear: () => void
  hasActiveFilters: boolean
}) {
  const titleId = useId()
  const schoolListId = useId()

  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId} className="sm:max-w-lg">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onApply()
        }}
      >
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <h2 id={titleId} className="text-xl font-semibold text-zinc-900">Filter members</h2>
          <CheckboxGroup legend="Stage" options={PERSONAS} selected={personas} onToggle={onTogglePersona} />
          <label className="block text-sm font-semibold text-zinc-900">
            School or affiliation
            <input
              type="text"
              list={schoolListId}
              value={school}
              autoComplete="off"
              onChange={(event) => onSchool(event.target.value)}
              className={`mt-1.5 font-normal ${FILTER_INPUT}`}
            />
            <datalist id={schoolListId}>
              {schools.map((option) => <option key={option} value={option} />)}
            </datalist>
          </label>
          <label className="block text-sm font-semibold text-zinc-900">
            Field
            <input
              type="text"
              placeholder="e.g. Neuroscience"
              value={field}
              onChange={(event) => onField(event.target.value)}
              className={`mt-1.5 font-normal ${FILTER_INPUT}`}
            />
          </label>
          {availableTags.length > 0 && (
            <CheckboxGroup legend="Interests" options={availableTags} selected={tags} onToggle={onToggleTag} />
          )}
        </div>
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-zinc-200 bg-white px-5 py-3 sm:px-6">
          {hasActiveFilters && (
            <button type="button" onClick={onClear} className="btn btn-quiet">
              Clear all
            </button>
          )}
          <button type="submit" className="btn btn-primary">
            Show members
          </button>
        </div>
      </form>
    </Dialog>
  )
}

/** An active filter. The whole chip removes it. */
function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" onClick={onRemove} aria-label={`Remove filter: ${label}`} className="chip">
      {label}
      <XMarkIcon className="ml-1.5 h-4 w-4" aria-hidden="true" />
    </button>
  )
}

type Props = {
  members: DirectoryMember[]
  hasMore: boolean
  mapCities: DirectoryMapCity[]
  totalMemberCount: number
  showSchoolTab: boolean
  currentParams: DirectoryParams
  schools: string[]
  availableTags: string[]
  connectionMap: Record<string, ConnectionEntry>
  currentUserId: string
  pendingRequestCount: number
  connections?: {
    accepted: ConnectionRow[]
    incoming: ConnectionRow[]
    outgoing: ConnectionRow[]
  }
}

export default function DirectoryClient({
  members,
  hasMore: initialHasMore,
  mapCities,
  totalMemberCount,
  showSchoolTab,
  currentParams,
  schools,
  availableTags,
  connectionMap: initialConnectionMap,
  currentUserId,
  pendingRequestCount,
  connections,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const view = directoryViewFromParam(searchParams.get("view"))
  const [searchInput, setSearchInput] = useState(currentParams.q)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerPersonas, setDrawerPersonas] = useState<string[]>(currentParams.personas)
  const [drawerSchool, setDrawerSchool] = useState(currentParams.school)
  const [drawerField, setDrawerField] = useState(currentParams.field)
  const [drawerTags, setDrawerTags] = useState<string[]>(currentParams.tags)
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  const [loadedMembers, setLoadedMembers] = useState(members)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loadingMore, setLoadingMore] = useState(false)
  const queryKey = directoryQueryKey(currentParams, view, currentUserId)
  const queryKeyRef = useRef(queryKey)
  useEffect(() => { queryKeyRef.current = queryKey }, [queryKey])
  const loadingMoreRef = useRef(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [serverSnapshot, setServerSnapshot] = useState({ queryKey, members, connections: initialConnectionMap })
  const [connectionState, setConnectionState] = useState(() => ({
    source: initialConnectionMap,
    value: initialConnectionMap,
  }))

  if (serverSnapshot.queryKey !== queryKey) {
    setServerSnapshot({ queryKey, members, connections: initialConnectionMap })
    setLoadedMembers(members)
    setHasMore(initialHasMore)
    setSelectedMemberId(null)
    setSearchInput(currentParams.q)
    setLoadError(null)
    setLoadingMore(false)
  } else if (serverSnapshot.members !== members || serverSnapshot.connections !== initialConnectionMap) {
    setServerSnapshot({ queryKey, members, connections: initialConnectionMap })
    setLoadedMembers(reconcileDirectoryMembers(loadedMembers, members, initialConnectionMap, currentUserId))
    // A refresh of page one cannot restore a "load more" button already exhausted.
    if (loadedMembers.length <= members.length) setHasMore(initialHasMore)
  }

  const filteredMembers = useMemo(
    () => loadedMembers.filter((member) => memberMatchesDirectorySearch(member, searchInput)),
    [loadedMembers, searchInput],
  )

  async function loadMore() {
    if (loadingMoreRef.current) return
    const requestedQuery = queryKey
    loadingMoreRef.current = true
    setLoadingMore(true)
    setLoadError(null)
    try {
      const result = await loadMoreDirectoryMembers(loadedMembers.length, {
        tab: currentParams.tab, personas: currentParams.personas, school: currentParams.school,
        field: currentParams.field, tags: currentParams.tags,
      })
      if (queryKeyRef.current !== requestedQuery) return
      if (result.error !== undefined) { setLoadError("More members could not load. Please try again."); return }
      setLoadedMembers((previous) => reconcileDirectoryMembers(previous, result.members, connMap, currentUserId))
      setHasMore(result.hasMore)
    } catch {
      if (queryKeyRef.current === requestedQuery) setLoadError("More members could not load. Please try again.")
    } finally {
      loadingMoreRef.current = false
      if (queryKeyRef.current === requestedQuery) setLoadingMore(false)
    }
  }
  const filteredMapCities = useMemo(() => {
    if (!searchInput.trim()) return mapCities

    return mapCities
      .map((city) => {
        const cityMembers = city.members.filter((member) =>
          memberMatchesDirectorySearch(member, searchInput),
        )

        return {
          ...city,
          members: cityMembers,
          memberCount: cityMembers.length,
        }
      })
      .filter((city) => city.memberCount > 0)
  }, [mapCities, searchInput])
  const filteredMapMembers = useMemo(
    () => filteredMapCities.flatMap((city) => city.members),
    [filteredMapCities],
  )
  const selectedMember = useMemo(
    () =>
      (view === "map" ? filteredMapMembers : filteredMembers)
        .find((member) => member.id === selectedMemberId) ?? null,
    [filteredMapMembers, filteredMembers, selectedMemberId, view],
  )
  const mapMemberCount = useMemo(
    () => filteredMapCities.reduce((total, city) => total + city.memberCount, 0),
    [filteredMapCities],
  )
  const mapRenderKey = useMemo(
    () =>
      filteredMapCities
        .map((city) => `${city.id}:${city.memberCount}`)
        .join("|") || "empty",
    [filteredMapCities],
  )
  if (connectionState.source !== initialConnectionMap) {
    setConnectionState({ source: initialConnectionMap, value: initialConnectionMap })
  }
  const connMap = connectionState.value
  const closeModal = useCallback(() => setSelectedMemberId(null), [setSelectedMemberId])
  const openMember = useCallback((member: DirectoryMember) => {
    setSelectedMemberId(member.id)
  }, [setSelectedMemberId])
  const updateConnectionMap = useCallback((memberId: string, entry: ConnectionEntry, contact?: DirectoryContact | null) => {
    setLoadedMembers((current) => current.map((member) => member.id === memberId
      ? { ...member, contact: entry.status === "accepted" ? contact ?? null : null } : member))
    setConnectionState((current) => {
      return {
        source: current.source,
        value: { ...current.value, [memberId]: entry },
      }
    })
  }, [setLoadedMembers, setConnectionState])

  const buildUrl = useCallback((
    overrides: Partial<DirectoryParams>,
    viewOverride: DirectoryView = view,
  ) => {
    const merged = { ...currentParams, q: searchInput, ...overrides }
    const p = new URLSearchParams()
    if (merged.q) p.set("q", merged.q)
    merged.personas.forEach((v) => p.append("persona", v))
    if (merged.school) p.set("school", merged.school)
    if (merged.field) p.set("field", merged.field)
    if (merged.tab && merged.tab !== "all") p.set("tab", merged.tab)
    merged.tags.forEach((v) => p.append("tag", v))
    if (viewOverride === "map") p.set("view", "map")
    const qs = p.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }, [currentParams, pathname, searchInput, view])

  // Filtering the already-loaded page is instant, but the loaded page is
  // capped — once the debounced query settles, also re-fetch from the server
  // (uncapped) so search actually reaches the whole directory, not just
  // whatever happened to be loaded already.
  useEffect(() => {
    const trimmed = searchInput.trim()
    if (trimmed === currentParams.q) return

    const timer = setTimeout(() => {
      startTransition(() => router.replace(buildUrl({ q: trimmed })))
    }, 300)
    return () => clearTimeout(timer)
  }, [buildUrl, currentParams.q, searchInput, router])

  function setTab(tab: string) {
    startTransition(() => router.replace(buildUrl({ tab })))
  }

  function setDirectoryView(nextView: DirectoryView) {
    startTransition(() => router.replace(buildUrl({}, nextView), { scroll: false }))
  }

  function openDrawer() {
    setDrawerPersonas(currentParams.personas)
    setDrawerSchool(currentParams.school)
    setDrawerField(currentParams.field)
    setDrawerTags(currentParams.tags)
    setDrawerOpen(true)
  }

  function toggleDrawerPersona(p: string) {
    setDrawerPersonas((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    )
  }

  function applyFilters() {
    startTransition(() =>
      router.replace(
        buildUrl({ personas: drawerPersonas, school: drawerSchool, field: drawerField, tags: drawerTags }),
      ),
    )
    setDrawerOpen(false)
  }

  function clearFilters() {
    setDrawerPersonas([])
    setDrawerSchool("")
    setDrawerField("")
    setDrawerTags([])
    startTransition(() => router.replace(buildUrl({ personas: [], school: "", field: "", tags: [] })))
    setDrawerOpen(false)
  }

  const hasActiveFilters =
    currentParams.personas.length > 0 || !!currentParams.school || !!currentParams.field || currentParams.tags.length > 0
  const activeFilterCount =
    currentParams.personas.length +
    (currentParams.school ? 1 : 0) +
    (currentParams.field ? 1 : 0) +
    currentParams.tags.length
  const drawerHasChanges =
    drawerPersonas.length > 0 || !!drawerSchool || !!drawerField || drawerTags.length > 0
  const isMapView = view === "map"
  const hasSettledSearch = searchInput.trim() === currentParams.q
  const displayedMemberCount = hasSettledSearch
    ? totalMemberCount
    : (isMapView ? mapMemberCount : filteredMembers.length)
  const replaceWith = (overrides: Partial<DirectoryParams>) =>
    startTransition(() => router.replace(buildUrl(overrides)))

  return (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Community</h1>

      <div role="group" aria-label="Members to show" className="tab-row mt-2">
        {(["all", ...(showSchoolTab ? ["school"] : []), "connections"] as string[]).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={currentParams.tab === tab}
            onClick={() => setTab(tab)}
            className="tab"
          >
            {tab === "all" ? "All members" : tab === "school" ? "Your schools" : "Connections"}
            {tab === "connections" && pendingRequestCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
                {pendingRequestCount > 9 ? "9+" : pendingRequestCount}
                <span className="sr-only"> pending requests</span>
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-4">
      {currentParams.tab === "connections" ? (
        <RequestsPanel
          userId={currentUserId}
          accepted={connections?.accepted ?? []}
          incoming={connections?.incoming ?? []}
          outgoing={connections?.outgoing ?? []}
        />
      ) : (
      <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          label="Search members by name, school, or keywords"
          placeholder="Search name, school or keyword"
          value={searchInput}
          onChange={setSearchInput}
          className="w-full sm:w-auto sm:min-w-64 sm:max-w-md sm:flex-1"
        />
        <button type="button" onClick={openDrawer} aria-haspopup="dialog" className="btn btn-secondary">
          <AdjustmentsHorizontalIcon aria-hidden="true" />
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </button>
        <div role="group" aria-label="View" className="ml-auto flex rounded-xl border border-zinc-300 bg-white p-0.5">
          {(["list", "map"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setDirectoryView(option)}
              aria-pressed={view === option}
              className={`min-h-10 rounded-[0.625rem] px-3.5 text-sm font-semibold transition-colors ${
                view === option ? "bg-ipn-soft text-ipn-dark" : "text-zinc-600 hover:text-ipn"
              }`}
            >
              {option === "list" ? "List" : "Map"}
            </button>
          ))}
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {currentParams.personas.map((p) => (
            <FilterChip key={p} label={p} onRemove={() => replaceWith({ personas: currentParams.personas.filter((x) => x !== p) })} />
          ))}
          {currentParams.school && <FilterChip label={currentParams.school} onRemove={() => replaceWith({ school: "" })} />}
          {currentParams.field && <FilterChip label={currentParams.field} onRemove={() => replaceWith({ field: "" })} />}
          {currentParams.tags.map((t) => (
            <FilterChip key={t} label={t} onRemove={() => replaceWith({ tags: currentParams.tags.filter((x) => x !== t) })} />
          ))}
          <button type="button" onClick={clearFilters} className="btn btn-quiet btn-sm">
            Clear all
          </button>
        </div>
      )}

      <p aria-live="polite" className={`mb-3 mt-3 text-sm text-zinc-600 transition-opacity ${isPending ? "opacity-50" : ""}`}>
        {displayedMemberCount} member{displayedMemberCount !== 1 ? "s" : ""}
      </p>

      {view === "map" ? (
        <div className={`transition-opacity ${isPending ? "opacity-50" : ""}`}>
          <MapDirectoryView
            key={mapRenderKey}
            cities={filteredMapCities}
            connectionMap={connMap}
            currentUserId={currentUserId}
            onOpenMember={openMember}
          />
        </div>
      ) : filteredMembers.length > 0 ? (
        <div className="flex flex-col gap-4">
          <div className={`grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 transition-opacity ${isPending ? "opacity-50" : ""}`}>
            {filteredMembers.map((member) => (
              <MemberCard
                key={member.id}
                member={member}
                connectionEntry={connMap[member.id]}
                isSelf={member.id === currentUserId}
                onOpen={openMember}
              />
            ))}
          </div>
          {loadError && <p role="alert" className="text-sm text-red-700">{loadError}</p>}
          {hasMore && (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="btn btn-secondary self-center"
            >
              {loadingMore ? "Loading…" : "Load more members"}
            </button>
          )}
        </div>
      ) : (
        <EmptyState title={hasActiveFilters || currentParams.q ? "No members match." : "No members yet."}>
          {(hasActiveFilters || currentParams.q) && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("")
                replaceWith({ q: "", personas: [], school: "", field: "", tags: [] })
              }}
              className="btn btn-secondary btn-sm"
            >
              Clear search and filters
            </button>
          )}
        </EmptyState>
      )}
      </>
      )}
      </div>

      <FilterDialog
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        personas={drawerPersonas}
        onTogglePersona={toggleDrawerPersona}
        school={drawerSchool}
        onSchool={setDrawerSchool}
        schools={schools}
        field={drawerField}
        onField={setDrawerField}
        tags={drawerTags}
        onToggleTag={(t) =>
          setDrawerTags((prev) =>
            prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
          )
        }
        availableTags={availableTags}
        onApply={applyFilters}
        onClear={clearFilters}
        hasActiveFilters={drawerHasChanges}
      />

      {selectedMember && (
        <MemberProfileModal
          key={selectedMember.id}
          member={selectedMember}
          connectionEntry={connMap[selectedMember.id]}
          isSelf={selectedMember.id === currentUserId}
          onConnectionChange={(entry, contact) =>
            updateConnectionMap(selectedMember.id, entry, contact)
          }
          onClose={closeModal}
        />
      )}
    </div>
  )
}
