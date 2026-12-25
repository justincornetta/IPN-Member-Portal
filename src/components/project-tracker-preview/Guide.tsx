"use client"

import type { ReactNode } from "react"
import { EFFORTS, FLAGS, HEALTHS, PLATFORMS, PROJECT_STATUSES, SOT_PRIORITIES, TASK_STATUSES } from "@/lib/project-tracker-preview/model"

const SECTIONS = [
  { id: "start", label: "Start here" },
  { id: "saving", label: "How saving works" },
  { id: "views", label: "What each view is for" },
  { id: "project-fields", label: "Project columns" },
  { id: "task-fields", label: "Task columns" },
]

function Chapter({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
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

function Values({ items }: { items: { name: string; meaning: string }[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item.name} className="flex flex-wrap gap-x-2.5 text-sm">
          <span className="w-36 shrink-0 font-medium">{item.name}</span>
          <span className="min-w-0 flex-1 basis-60 text-zinc-700">{item.meaning}</span>
        </li>
      ))}
    </ul>
  )
}

const VIEW_NOTES = [
  { key: "status", term: "By Status", text: "Everything grouped by stage. Hold the pointer over a heading to see what the stage means." },
  { key: "owner", term: "By Owner", text: "Who is carrying what, and what has no owner yet." },
  { key: "sot-priority", term: "By SOT Priority", text: "Growth, Systems & Automation, and Fundraising. Only shown when the task force is Strategy Operations & Technology (SOT)." },
  { key: "task-force", term: "By Task Force", text: "Projects under each of the 5 task forces." },
  { key: "team", term: "By Team", text: "Projects under each of the 5 teams. IPN Connect is a task force only, so it is not listed as a team." },
  { key: "flagged", term: "Flagged and Blocked", text: "Everything a director may need to unblock: flags, Red health, and blocked tasks. A project is listed under every flag that is true of it, so it can appear more than once." },
  { key: "my-work", term: "My Work", text: "Pick a person to see their projects, and their tasks grouped by project." },
  { key: "board", term: "BoD Present Mode", text: "For live meetings of the BoD (Board of Directors). Two pages per task force, plus a rollup of who is waiting on whom. It always shows every project, whatever the Team and Owner filters say. The project table is read-only here. Use the left and right arrow keys in full screen." },
  { key: "granola", term: "Granola to Slack", text: "A demo of how meeting notes become updates a director can confirm in one tap. Granola is the app that takes the notes." },
]

export default function Guide() {
  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[13rem_minmax(0,46rem)]">
      <div className="lg:col-span-2">
        <h1 className="text-2xl font-semibold leading-tight text-plum">Guide</h1>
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

      <div className="min-w-0 space-y-10 rounded-2xl bg-white p-5 sm:p-8">
        <Chapter id="start" title="Start here">
          <p className="text-[15px] leading-relaxed text-zinc-800">
            This page shows every IPN project and task. The records live in Notion, and the tracker is built to read from it and save back to it.
          </p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-zinc-800 marker:font-semibold marker:text-ipn">
            <li>Pick a task force at the top. It sets what the whole page shows, including BoD Present Mode.</li>
            <li>Pick a view. Then narrow it by Team or Owner. Clear filters puts everything back.</li>
            <li>Turn statuses on or off above the list. Complete and Archived start off. A status with nothing in it is not listed.</li>
            <li>Click a value in a row, such as Health or Owner, to change it. A small arrows icon stands in for a value the group heading already shows.</li>
            <li>Click anywhere else on a row to open it, post an update, or read its history.</li>
          </ol>
        </Chapter>

        <Chapter id="saving" title="How saving works">
          <Terms
            items={[
              { key: "fields", term: "Saving a change", text: "Only the fields you changed are sent to Notion. The rest of the record is not touched, so you will not overwrite someone else's work." },
              { key: "log", term: "Updates Log", text: "Each update you post is added to the project's log with the date, time, and your name. Choose your name the first time, and this browser remembers it. Older updates are never replaced. The Latest Update column shows the newest one." },
              { key: "brief", term: "Project Brief", text: "The full written brief has 6 sections and lives only in Notion. Open a project to find the link." },
              { key: "granola", term: "Meeting updates", text: (
                  <>
                    <p>Granola is the app that takes notes in IPN meetings. After a meeting, the director gets a Slack card listing the updates found in the Granola note.</p>
                    <p>The card shows each value before and after, such as Draft to Backlog. An update about a task is also added to the log of every project the task belongs to, and the card names those projects.</p>
                    <p>Confirm All saves the updates as written. The link on the card opens a page where each one can be changed first, with one save button at the end. Clear an update&apos;s text to leave it out of the log. Undo puts the old values back and notes it in the log.</p>
                  </>
                ),
              },
              { key: "sync", term: "Notion Sync Log", text: "The button at the top right lists what each save would send to Notion. Only the fields that changed are sent." },
              { key: "roles", term: "Who can do what", text: "Confirm All and Queue Rank are meant for directors. This prototype lets anyone use them. Role permissions start once Notion and portal sign-in are connected." },
              { key: "prototype", term: "Prototype limits", text: "There is no sign-in, and nothing is written to Notion yet. Your edits stay in this browser. Values listed as sample are placeholders for fields that are still blank in Notion." },
            ]}
          />
        </Chapter>

        <Chapter id="views" title="What each view is for">
          <Terms items={VIEW_NOTES} />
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
                    <Values items={PROJECT_STATUSES} />
                  </>
                ),
              },
              {
                key: "health",
                term: "Health",
                text: (
                  <>
                    <p>How the project is going.</p>
                    <Values items={HEALTHS} />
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
                    <p>Only SOT uses it, and it can only be changed when the task force is SOT and the list is sorted by Queue Rank. Drag a row, or use the up and down arrows. Add to queue gives an unranked project the last place.</p>
                  </>
                ),
              },
              {
                key: "sot-priority",
                term: "SOT Priority",
                text: (
                  <>
                    <p>Which SOT goal the project serves. Only SOT projects have one.</p>
                    <Values items={SOT_PRIORITIES} />
                  </>
                ),
              },
              {
                key: "platform",
                term: "Platform",
                text: (
                  <>
                    <p>The system the project changes. Open a project to see it.</p>
                    <Values items={PLATFORMS} />
                  </>
                ),
              },
              { key: "owner", term: "Owner", text: "The one person accountable for the project. There is always a single owner." },
              {
                key: "flag",
                term: "Flag",
                text: (
                  <>
                    <p>A signal that the owner needs something from outside the project.</p>
                    <Values items={FLAGS} />
                    <p>Notion holds one flag per project. If more than one is true, a +1 beside the flag shows the others.</p>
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
              { key: "conflict", term: "Date conflict", text: "The project someone is waiting on is due after the date they need it. The number of days late shows next to the date. Part of the work may arrive sooner, so check with the owner. Clearing a Dependency flag takes the project off the rollup." },
              { key: "target", term: "Target date", text: "When the project should be done. If it moves later than the original target, the number of days shows next to it, such as +14d. Biggest slip sorts by it." },
              { key: "update", term: "Latest Update", text: "One line with the newest entry from the Updates Log. Open the project to read the rest." },
              { key: "brief", term: "Project Brief", text: "A link to the full 6-section brief in Notion. Open a project to find it." },
            ]}
          />
        </Chapter>

        <Chapter id="task-fields" title="Task columns">
          <Terms
            items={[
              {
                key: "status",
                term: "Status",
                text: <Values items={TASK_STATUSES} />,
              },
              { key: "projects", term: "Projects", text: "The project or projects this task belongs to. One task can link to several. A +1 or +2 means there are more, and the task shows up under each of them." },
              { key: "owner", term: "Owner", text: "The one person who will finish the task." },
              { key: "team", term: "Team", text: "The team or teams doing the work: SOT, Community, IPN Labs, PsychedelX, or Media." },
              { key: "task-force", term: "Task Force", text: "The task force the work counts toward: SOT, Community Connection, IPN Labs, PsychedelX, or IPN Connect." },
              { key: "priority", term: "Priority", text: "How soon it should be picked up compared with other tasks: High, Medium, or Low." },
              { key: "due", term: "Due Date", text: "The day it should be finished. Dates in red have passed." },
              { key: "effort", term: "Effort", text: <Values items={EFFORTS} /> },
              { key: "flag", term: "Flag", text: "Works the same as on projects: Decision Needed, Escalation, or Dependency." },
            ]}
          />
        </Chapter>
      </div>
    </div>
  )
}
