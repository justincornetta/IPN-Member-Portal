"use client"

import type { ReactNode } from "react"
import { EFFORTS, FLAGS, HEALTHS, PLATFORMS, PROJECT_STATUSES, SOT_PRIORITIES, TASK_STATUSES } from "@/lib/project-tracker-preview/model"
import { setUi } from "@/lib/project-tracker-preview/store"
import { FlagPill, HealthPill, StatusPill } from "./ui"

const SECTIONS = [
  { id: "start", label: "Start here" },
  { id: "saving", label: "How saving works" },
  { id: "views", label: "What each view is for" },
  { id: "project-fields", label: "Project columns" },
  { id: "task-fields", label: "Task columns" },
]

function Chapter({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-zinc-200 pt-7 first:border-t-0 first:pt-0">
      <h2 id={`${id}-title`} className="text-xl font-semibold text-plum">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Terms({ items }: { items: { term: ReactNode; key: string; text: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-zinc-200">
      {items.map((item) => (
        <div key={item.key} className="grid gap-x-6 gap-y-1.5 py-3.5 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <dt className="text-[15px] font-semibold text-plum">{item.term}</dt>
          <dd className="space-y-2 text-[15px] leading-relaxed text-zinc-800">{item.text}</dd>
        </div>
      ))}
    </dl>
  )
}

function Values({ items }: { items: { label: ReactNode; key: string; text: string }[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item.key} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="w-36 shrink-0 text-sm font-medium">{item.label}</span>
          <span className="min-w-0 flex-1 basis-60 text-sm text-zinc-700">{item.text}</span>
        </li>
      ))}
    </ul>
  )
}

const plain = (items: { name: string; meaning: string }[]) => items.map((i) => ({ key: i.name, label: i.name, text: i.meaning }))

const VIEW_NOTES = [
  { key: "status", term: "By Status", text: "Everything grouped by stage. The best place to start." },
  { key: "owner", term: "By Owner", text: "Who is carrying what, and what has no owner yet." },
  { key: "sot-priority", term: "By SOT Priority", text: "Growth, Systems & Automation, and Fundraising. You only see this tab when the task force is set to Strategy Operations & Technology (SOT)." },
  { key: "task-force", term: "By Task Force", text: "Projects under each of the 5 task forces." },
  { key: "team", term: "By Team", text: "Projects under each of the 5 teams. IPN Connect is a task force only, so it is not listed as a team." },
  { key: "flagged", term: "Flagged / Blocked", text: "Everything a director may need to unblock: flags, Red health, and blocked tasks. A project is listed under every flag that is true of it, so it can appear more than once." },
  { key: "my-work", term: "My Work", text: "Pick a person to see their projects, and their tasks grouped by project." },
  { key: "board", term: "BoD Present Mode", text: "For live meetings of the BoD (Board of Directors). Two pages per task force, plus a rollup of who is waiting on whom. BoD decisions are kept apart from general support asks. The project table is read-only here, so a stray click cannot change anything. Select a project to open it. Use the left and right arrow keys in full screen." },
  { key: "granola", term: "Granola to Slack", text: "A demo of how meeting notes become updates a director can confirm in one tap. Granola is the app that takes the notes." },
]

export default function Guide() {
  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[13rem_minmax(0,46rem)]">
      <div className="lg:col-span-2">
        <h1 className="text-2xl font-semibold leading-tight text-plum">Glossary / How to Use</h1>
        <p className="mt-1 text-sm text-zinc-600">What every view, column, and value means. No training needed.</p>
      </div>
      <nav aria-label="Guide sections" className="hidden lg:block">
        <ul className="sticky top-24 space-y-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => document.getElementById(s.id)?.scrollIntoView({ block: "start" })} className="w-full rounded-lg px-3 py-1.5 text-left text-sm font-medium text-zinc-700 hover:bg-ipn-soft hover:text-ipn">
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 space-y-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-8">
        <Chapter id="start" title="Start here">
          <p className="text-[15px] leading-relaxed text-zinc-800">
            This page shows every IPN project and task in one place. Notion is the single source of truth. The tracker reads from Notion and saves back to it, so there is only one record to keep current.
          </p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-zinc-800 marker:font-semibold marker:text-ipn">
            <li>Pick a task force at the top. It sets what the whole page shows, including BoD Present Mode.</li>
            <li>Pick a view. Then narrow it with the Team and Owner chips. If a filter hides something, a line above the list says how many and offers Clear filters.</li>
            <li>Turn statuses on or off with the status pills. Complete and Archived are hidden until you turn them on.</li>
            <li>Click a value in a row, such as Status or Owner, to change it on the spot.</li>
            <li>Click a project or task name to open its panel, post an update, or read its history.</li>
          </ol>
        </Chapter>

        <Chapter id="saving" title="How saving works">
          <Terms
            items={[
              { key: "fields", term: "Saving a change", text: "Only the fields you changed are sent to Notion. The rest of the record is not touched, so you will not overwrite someone else's work." },
              { key: "log", term: "Updates Log", text: "Each update you post is added to the project's log with the date, time, and your name. Choose your name the first time, and this browser remembers it. Older updates are never replaced. The Latest Update column shows the newest one." },
              { key: "brief", term: "Project Brief", text: "The full written brief has 6 sections and lives only in Notion. Use the link on any project to open it. You cannot edit it here." },
              { key: "granola", term: "Meeting updates", text: (
                  <>
                    <p>Granola is the app that takes notes in IPN meetings. After a meeting, the director gets a Slack card listing the updates found in the Granola note.</p>
                    <p>The card shows each value before and after, such as Draft to Backlog. An update about a task is also added to the log of every project the task belongs to, and the card names those projects.</p>
                    <p>Confirm All saves the updates as written. The link on the card opens a page where each one can be changed first, with one Save button at the end. Undo puts the old values back and notes it in the log.</p>
                  </>
                ),
              },
              { key: "sync", term: "Notion Sync Log", text: "The button at the top right lists what each save would send to Notion. It is here so reviewers can check it." },
              { key: "roles", term: "Who can do what", text: "Confirm All and Queue Rank are meant for directors. This prototype lets anyone use them. Role permissions start once Notion and portal sign-in are connected." },
              { key: "prototype", term: "Prototype limits", text: "There is no sign-in, and nothing is written to Notion yet. Your edits stay in this browser. Values marked Sample are placeholders for fields that are still blank in Notion." },
            ]}
          />
        </Chapter>

        <Chapter id="views" title="What each view is for">
          <Terms items={VIEW_NOTES.map((v) => ({ ...v }))} />
          <button type="button" onClick={() => setUi({ view: "status" })} className="btn btn-sm btn-secondary mt-4">
            Go to By Status
          </button>
        </Chapter>

        <Chapter id="project-fields" title="Project columns">
          <Terms
            items={[
              {
                key: "status",
                term: "Status",
                text: (
                  <>
                    <p>Where the project is right now.</p>
                    <Values items={PROJECT_STATUSES.map((s) => ({ key: s.name, label: <StatusPill status={s.name} />, text: s.meaning }))} />
                    <p className="rounded-lg bg-ipn-light px-3.5 py-2.5 text-sm">
                      <strong className="font-semibold">Draft or Backlog?</strong> Draft means the brief is still being written. Backlog means the brief is approved and scoped, and the work is only waiting for someone to have time.
                    </p>
                  </>
                ),
              },
              {
                key: "health",
                term: "Health",
                text: (
                  <>
                    <p>How the project is going. Status says where it is, Health says whether to worry.</p>
                    <Values items={HEALTHS.map((h) => ({ key: h.name, label: <HealthPill health={h.name} />, text: h.meaning }))} />
                  </>
                ),
              },
              { key: "priority", term: "Priority", text: "How important the project is to IPN: High, Medium, or Low." },
              {
                key: "rank",
                term: "Queue Rank",
                text: (
                  <>
                    <p>The order SOT will pick up work: 1 is next, then 2, then 3. Projects without a rank come last. Each SOT Priority has its own queue, the same as in Notion.</p>
                    <p>Only SOT uses it, and it can only be changed when the task force is SOT and the list is sorted by Rank. Drag a row, or use the up and down arrows. Add to queue gives an unranked project the last place.</p>
                  </>
                ),
              },
              {
                key: "sot-priority",
                term: "SOT Priority",
                text: (
                  <>
                    <p>Which SOT goal the project serves. Only SOT projects have one.</p>
                    <Values items={plain(SOT_PRIORITIES)} />
                  </>
                ),
              },
              {
                key: "platform",
                term: "Platform",
                text: (
                  <>
                    <p>The system the project changes. Open a project to see it.</p>
                    <Values items={plain(PLATFORMS)} />
                  </>
                ),
              },
              { key: "owner", term: "Owner", text: "The one person accountable for the project. There is always a single owner, even when several people help." },
              {
                key: "flag",
                term: "Flag",
                text: (
                  <>
                    <p>A signal that the owner needs something from outside the project.</p>
                    <Values items={FLAGS.map((f) => ({ key: f.name, label: <FlagPill flag={f.name} />, text: f.meaning }))} />
                    <p>Notion holds one flag per project. If more than one is true, a small icon beside the flag shows the others.</p>
                  </>
                ),
              },
              {
                key: "decision",
                term: "BoD decision",
                text: (
                  <>
                    <p>BoD (Board of Directors). A question only the board can settle. Setting the flag to Decision Needed adds the project to the list.</p>
                    <p>To close one, choose Record decision in BoD Present Mode or in the project panel, then write the outcome. It moves to Resolved, joins the Updates Log, and clears the flag. Resolved decisions stay listed and can be reopened.</p>
                  </>
                ),
              },
              { key: "conflict", term: "Date Conflict", text: "The project someone is waiting on is due after the date they need it. It is a warning: part of the work may arrive sooner, so check with the owner. Clearing a Dependency flag takes the project off the rollup." },
              { key: "target", term: "Target date", text: "When the project should be done. If it moves later than the original target, the number of days shows next to it, such as +14d. That is what Targets slipped counts, and Biggest slip sorts by it." },
              { key: "update", term: "Latest Update", text: "One line with the newest entry from the Updates Log. Open the project to read the rest." },
              { key: "brief", term: "Project Brief", text: "A link to the full 6-section brief in Notion. It opens in a new tab." },
            ]}
          />
        </Chapter>

        <Chapter id="task-fields" title="Task columns">
          <Terms
            items={[
              {
                key: "status",
                term: "Status",
                text: <Values items={TASK_STATUSES.map((s) => ({ key: s.name, label: <StatusPill status={s.name} />, text: s.meaning }))} />,
              },
              { key: "projects", term: "Projects", text: "The project or projects this task belongs to. One task can link to several. A +1 or +2 means there are more, and the task shows up under each of them." },
              { key: "owner", term: "Owner", text: "The one person who will finish the task." },
              { key: "team", term: "Team", text: "The team or teams doing the work: SOT, Community, IPN Labs, PsychedelX, or Media." },
              { key: "task-force", term: "Task Force", text: "The task force the work counts toward: SOT, Community Connection, IPN Labs, PsychedelX, or IPN Connect." },
              { key: "priority", term: "Priority", text: "How soon it should be picked up compared with other tasks: High, Medium, or Low." },
              { key: "due", term: "Due Date", text: "The day it should be finished. Dates in red have passed." },
              { key: "effort", term: "Effort", text: <Values items={plain(EFFORTS)} /> },
              { key: "flag", term: "Flag", text: "Works the same as on projects: Decision Needed, Escalation, or Dependency." },
            ]}
          />
        </Chapter>
      </div>
    </div>
  )
}
