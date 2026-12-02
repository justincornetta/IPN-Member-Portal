"use client"

import { useState } from 'react'
import { summarizeRsvpJourneys, type CalendarType, type RsvpJourney, type RsvpStage } from '@/lib/portal-analytics/event-rsvp'

const labels: Record<RsvpStage, string> = {
  view: 'Visits', open: 'Form opens', submit: 'Submissions', confirmed: 'Confirmations',
  error: 'Errors', modal_open: 'Confirmation views', modal_close: 'Confirmation closes',
  calendar: 'Calendar clicks', signup: 'Signup clicks',
}
const visibleStages: RsvpStage[] = ['view', 'open', 'submit', 'confirmed', 'error', 'calendar', 'signup']
const paths = { visitor: 'Visitor', guest: 'Guest', member_login: 'Member sign-in', member: 'Signed-in member' }
const calendarTypeLabels: Record<CalendarType, string> = { google: 'Google', apple: 'Apple', outlook: 'Outlook' }
type Member = { userId: string; fullName: string; email: string }
type Summary = ReturnType<typeof summarizeRsvpJourneys>
const cell = 'border-b border-zinc-200 p-3 text-left text-sm'
const field = 'mt-1 block min-h-11 rounded border border-zinc-300 bg-white px-3 text-sm text-zinc-900'
const funnelBg = 'bg-zinc-50'
const calendarBg = 'bg-slate-50'
const growthBg = 'bg-stone-50'
const groupHead = 'border-b border-zinc-200 p-3 text-center text-xs font-semibold uppercase tracking-wide text-zinc-500'
const percent = (value: number | null) => value === null ? '-' : `${value}%`

function CalendarCell({ summary }: { summary: Summary }) {
  const typed = (['google', 'apple', 'outlook'] as CalendarType[]).some(type => summary.calendarByType[type] > 0)
  return <td className={`${cell} ${calendarBg} relative overflow-hidden tabular-nums`}>
    {summary.counts.calendar}
    {typed && <span className="block text-xs text-zinc-500">
      <span className="sr-only">By calendar type: </span>
      {(['google', 'apple', 'outlook'] as CalendarType[]).map(type => `${summary.calendarByType[type]} ${calendarTypeLabels[type]}`).join(' · ')}
    </span>}
  </td>
}

function VisitorToRsvpCell({ value, summary, showLandingSplit }: {
  value: number | null
  summary: Summary
  showLandingSplit?: boolean
}) {
  const signedIn = summary.visitorToRsvpByLanding.member
  const loggedOut = summary.visitorToRsvpByLanding.visitor
  return <td className={`${cell} ${funnelBg} relative overflow-hidden tabular-nums`}>
    {percent(value)}
    {showLandingSplit && (signedIn !== null || loggedOut !== null) && <span className="block text-xs font-normal text-zinc-500">
      <span className="sr-only">By how they landed: </span>
      {percent(signedIn)} signed-in · {percent(loggedOut)} logged-out
    </span>}
  </td>
}

function MetricCells({ summary, showLandingSplit, visitorToRsvp }: {
  summary: Summary
  showLandingSplit?: boolean
  visitorToRsvp?: number | null
}) {
  return <>
    <td className={`${cell} ${funnelBg} tabular-nums`}>{summary.counts.view}</td>
    <td className={`${cell} ${funnelBg} tabular-nums`}>{summary.counts.open}</td>
    <td className={`${cell} ${funnelBg} tabular-nums`}>{summary.counts.submit}</td>
    <td className={`${cell} ${funnelBg} tabular-nums`}>{summary.counts.confirmed}</td>
    <td className={`${cell} ${funnelBg} tabular-nums`}>{summary.counts.error}</td>
    <td className={`${cell} ${funnelBg} tabular-nums`}>{percent(summary.success)}</td>
    <VisitorToRsvpCell summary={summary} value={visitorToRsvp ?? summary.visitorToRsvp} showLandingSplit={showLandingSplit}/>
    <CalendarCell summary={summary}/>
    <td className={`${cell} ${calendarBg} tabular-nums`}>{summary.memberCalendarClicks}</td>
    <td className={`${cell} ${growthBg} tabular-nums`}>{summary.counts.signup}</td>
    <td className={`${cell} ${growthBg} tabular-nums`}>{summary.accounts}</td>
  </>
}

function MetricHeaders({ first }: { first: string }) {
  const col = `${cell} font-medium text-zinc-600`
  return <>
    <tr>
      <th scope="col" rowSpan={2} className={`${col} align-bottom`}>{first}</th>
      <th scope="colgroup" colSpan={7} className={`${groupHead} ${funnelBg}`}>Funnel</th>
      <th scope="colgroup" colSpan={2} className={`${groupHead} ${calendarBg}`}>Calendar</th>
      <th scope="colgroup" colSpan={2} className={`${groupHead} ${growthBg}`}>Growth</th>
    </tr>
    <tr>
      <th scope="col" className={`${col} ${funnelBg}`}>Visits</th>
      <th scope="col" className={`${col} ${funnelBg}`}>Form opens</th>
      <th scope="col" className={`${col} ${funnelBg}`}>Submissions</th>
      <th scope="col" className={`${col} ${funnelBg}`}>Confirmations</th>
      <th scope="col" className={`${col} ${funnelBg}`}>Errors</th>
      <th scope="col" className={`${col} ${funnelBg}`}>Submission success</th>
      <th scope="col" className={`${col} ${funnelBg}`}>Visitor to RSVP %</th>
      <th scope="col" className={`${col} ${calendarBg}`}>Calendar clicks</th>
      <th scope="col" className={`${col} ${calendarBg}`}>Unique member calendar clicks</th>
      <th scope="col" className={`${col} ${growthBg}`}>Signup clicks</th>
      <th scope="col" className={`${col} ${growthBg}`}>Account creations</th>
    </tr>
  </>
}

function EventDetail({ title, rows, members }: { title: string; rows: RsvpJourney[]; members: Member[] }) {
  const [query, setQuery] = useState('')
  const summary = summarizeRsvpJourneys(rows)
  const profiles = new Map(members.map(member => [member.userId, member]))
  const memberRows = summary.members.map(activity => ({
    ...activity, profile: profiles.get(activity.userId),
  })).sort((a, b) => b.lastAt.localeCompare(a.lastAt) || a.userId.localeCompare(b.userId))
  const filtered = memberRows.filter(member =>
    `${member.profile?.fullName ?? ''} ${member.profile?.email ?? ''} ${member.userId}`.toLowerCase().includes(query.trim().toLowerCase()))
  const identifiedSessions = new Set(summary.members.flatMap(member => [...member.sessions]))
  return <section id="event-rsvp-detail" aria-label={`Member activity for ${title}`} className="mt-5 min-w-0 max-w-full rounded-lg border border-zinc-200 bg-zinc-50 p-4">
    <h3 className="text-base font-semibold text-zinc-900">{title}</h3>
    <p className="mt-2 text-sm leading-6 text-zinc-600">
      {summary.members.length} identified members across {summary.sessions} observed sessions.
      {' '}{summary.sessions - identifiedSessions.size} sessions have no activity linked to a member.
      Guest and logged-out actions stay in the event totals; they are not assigned to a member by email or shared browser session.
    </p>
    <details className="my-4 rounded-lg border border-zinc-200 bg-white p-3">
      <summary className="cursor-pointer py-2 text-sm font-medium text-ipn">View RSVP path breakdown</summary>
      <p className="my-2 text-xs leading-5 text-zinc-600">A session can use several paths. Path rows may overlap; the event total deduplicates across them. Visitor to RSVP % on the Visitor and Signed-in member rows uses the first page view in the session. Scroll horizontally for all metrics.</p>
      <div className="min-w-0 max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="RSVP path results">
        <table className="w-full"><thead><MetricHeaders first="RSVP path"/></thead><tbody>
          {(Object.keys(paths) as RsvpJourney['path'][]).filter(path => rows.some(row => row.path === path)).map(path =>
            <tr key={path}><th scope="row" className={`${cell} whitespace-nowrap font-medium`}>{paths[path]}</th>
              <MetricCells
                summary={summarizeRsvpJourneys(rows.filter(row => row.path === path))}
                visitorToRsvp={path === 'visitor' ? summary.visitorToRsvpByLanding.visitor : path === 'member' ? summary.visitorToRsvpByLanding.member : null}
              /></tr>)}
        </tbody></table>
      </div>
    </details>
    <h4 className="font-semibold text-zinc-900">Member activity</h4>
    <p className="mt-1 text-sm leading-6 text-zinc-600">Actions are linked using server-recorded account IDs, including newly created accounts. Earlier guest actions are not attributed. Each action counts once per member and session. This is observed activity, not the current RSVP roster. Times are UTC.</p>
    <label className="my-3 block text-sm text-zinc-700">Find a member
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} className={`${field} w-full sm:max-w-sm`} placeholder="Search name or email…" autoComplete="off" name="member-search"/>
    </label>
    <p className="mb-2 text-xs text-zinc-500">{filtered.length} of {memberRows.length} members · Scroll horizontally for more details.</p>
    {filtered.length ? <div className="min-w-0 max-w-full overflow-x-auto rounded bg-white" tabIndex={0} role="region" aria-label="Event member results">
      <table className="w-full"><thead><tr>{['Member', 'Sessions', 'RSVP paths', 'Observed actions', 'Account created', 'Last activity (UTC)'].map(label =>
        <th scope="col" className={`${cell} whitespace-nowrap font-medium text-zinc-600`} key={label}>{label}</th>)}</tr></thead>
        <tbody>{filtered.map(member => <tr key={member.userId}>
          <th scope="row" className={`${cell} min-w-60 font-normal`}>
            <span className="block font-medium text-zinc-900">{member.profile?.fullName || 'Member profile unavailable'}</span>
            <span className="block break-all text-zinc-500">{member.profile?.email || member.userId}</span>
          </th>
          <td className={cell}>{member.sessions.size}</td>
          <td className={`${cell} min-w-40`}>{[...member.paths].map(path => paths[path]).join(', ')}</td>
          <td className={`${cell} min-w-64`}>{visibleStages.filter(stage => member.stages.has(stage)).map(stage =>
            <span className="mr-3 inline-block" key={stage}>{labels[stage]}: {member.stages.get(stage)!.size}</span>)}
            {visibleStages.every(stage => !member.stages.has(stage)) && 'No authenticated RSVP actions recorded'}</td>
          <td className={cell}>{member.accountCreated ? 'Yes' : '-'}</td>
          <td className={`${cell} whitespace-nowrap`}>{member.lastAt ? new Date(member.lastAt).toISOString().slice(0, 16).replace('T', ' ') : '-'}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="rounded bg-white p-4 text-sm text-zinc-600">{memberRows.length ? 'No members match this search.' : 'No identified member activity recorded for this event in the selected events. Guest activity remains in the totals above.'}</p>}
  </section>
}

export default function EventRsvpAnalytics({ journeys, members = [], eventTitles = {} }: {
  journeys: RsvpJourney[]; members?: Member[]; eventTitles?: Record<string, string>
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const groups = new Map<string, RsvpJourney[]>()
  for (const row of journeys) {
    const rows = groups.get(row.eventSlug) ?? []
    rows.push(row)
    groups.set(row.eventSlug, rows)
  }
  const titleFor = (slug: string) => eventTitles[slug] || slug.replaceAll('-', ' ')
  return <section className="min-w-0 max-w-full rounded-xl border border-zinc-200 bg-white p-5" aria-labelledby="event-rsvp-analytics-title">
    <h2 id="event-rsvp-analytics-title" className="text-lg font-semibold text-zinc-900">Event RSVP journey</h2>
    <p className="mt-2 text-sm leading-6 text-zinc-600">One row per event. Each stage counts a browser session once across all RSVP paths. Open an event to see its path breakdown and identified member activity. These observations are not unique attendees or the official RSVP total.</p>
    {groups.size > 0 && <p className="mb-2 text-xs text-zinc-500">Scroll horizontally for more metrics.</p>}
    {groups.size ? <div className="min-w-0 max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="RSVP journey results">
      <table className="w-full"><thead><MetricHeaders first="Event"/></thead><tbody>
        {[...groups.entries()].sort(([a], [b]) => titleFor(a).localeCompare(titleFor(b))).map(([slug, rows]) => {
          const summary = summarizeRsvpJourneys(rows)
          return <tr key={slug}><th scope="row" className={`${cell} min-w-52 max-w-xs font-normal`}>
            <span className="block text-zinc-900">{titleFor(slug)}</span>
            <button type="button" aria-expanded={selected === slug} aria-controls="event-rsvp-detail"
              className="mt-1 min-h-11 text-left font-medium text-ipn underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipn"
              onClick={() => setSelected(selected === slug ? null : slug)}>
              {selected === slug ? 'Hide details' : 'View members & paths'} ({summary.members.length} members)
            </button>
          </th><MetricCells summary={summary} showLandingSplit/></tr>
        })}
      </tbody></table>
    </div> : <p className="rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600">No RSVP journey activity recorded for events matching the filters above. Tracking starts when this update is deployed; earlier RSVPs are not backfilled.</p>}
    {selected && groups.has(selected) && <EventDetail key={selected} title={titleFor(selected)} rows={groups.get(selected)!} members={members}/>}
    <p className="mt-3 text-xs leading-5 text-zinc-500">Uses Zoom&apos;s event date, program and type filters above. Granularity controls the time charts. Counts include retained activity for matching events, including actions before the event date. Submissions count sessions that tried to submit. Confirmations plus Errors can be higher than Submissions when the same session fails and later succeeds. Submission success is sessions recording both submission and confirmation, divided by sessions submitting. Repeat confirmations can include existing RSVPs. Visitor to RSVP % is sessions that confirmed, divided by unique visit sessions whose first page view was not already RSVPed. The event row also splits that rate by first view: signed-in (member path) vs logged-out (visitor path). Logged-out visits always count as not-yet-RSVPed. Signed-in members who already have an RSVP are excluded from the denominator only when that first page view includes that flag; older views do not have it, so some already-registered members may still be included. Sessions with no recorded page view are left out of this rate. The Visitor and Signed-in member path rows reuse those landing splits; other path rows do not show a landing rate. Account creations require registration success after the latest signup click in the same session; email verification and later sessions are not attributed. Calendar clicks can include a type split (Google, Apple, Outlook). Clicks from before this update have no type, so the split may not match the total. Unique member calendar clicks count distinct identified member accounts with a calendar click. Join clicks are no longer tracked because the public page no longer has a join button. Blocked analytics may undercount activity.</p>
  </section>
}
