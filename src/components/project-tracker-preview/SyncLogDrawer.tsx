"use client"

import { useId, useState } from "react"
import { formatDateTime, plural } from "@/lib/project-tracker-preview/format"
import { resetPrototype, useTracker } from "@/lib/project-tracker-preview/store"
import type { NotionRequest } from "@/lib/project-tracker-preview/types"
import { notify } from "./toast"
import { Drawer, FieldDiff } from "./ui"

function RequestCode({ request, note }: { request: NotionRequest; note: string }) {
  return (
    <div className="mt-3">
      <p className="text-xs text-zinc-600">{note}</p>
      <pre className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-plum-deep p-3 font-mono text-xs leading-relaxed text-white [overflow-wrap:anywhere]">
        <span className="text-sun">{request.method} </span>
        {request.path}
        {"\n"}
        {JSON.stringify(request.body, null, 2)}
      </pre>
    </div>
  )
}

export default function SyncLogDrawer({ onClose }: { onClose: () => void }) {
  const { syncLog, projects } = useTracker()
  const [confirming, setConfirming] = useState(false)
  const titleId = useId()

  return (
    <Drawer
      label="For reviewers"
      labelledBy={titleId}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-zinc-600">{confirming ? "This clears every edit made in this browser." : "Need a clean start for testing?"}</p>
          {confirming ? (
            <div className="flex gap-2">
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => setConfirming(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  resetPrototype()
                  setConfirming(false)
                  notify("Prototype reset to the Dec 23 Notion data.")
                }}
              >
                Reset all edits
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => setConfirming(true)}>
              Reset prototype
            </button>
          )}
        </div>
      }
    >
      <h2 id={titleId} className="text-xl font-semibold text-plum">
        Notion Sync Log
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-zinc-700">
        What each save would send to Notion. Only fields that changed are included, never the full record. Nothing leaves this browser.
      </p>

      {syncLog.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-zinc-300 p-6 text-sm text-zinc-600">No patches yet. Change any field, post an update, or confirm a meeting, then look here.</p>
      ) : (
        <>
          <p className="mt-6 text-sm font-medium text-plum">{plural(syncLog.length, "patch", "patches")}, newest first</p>
          <ol className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200">
            {[...syncLog].reverse().map((entry) => (
              <li key={entry.id} className="py-3">
                <p className="text-sm font-medium text-zinc-900">{entry.recordName}</p>
                <p className="mt-0.5 text-xs text-zinc-600">
                  {entry.source}, {formatDateTime(entry.at)}
                </p>
                <ul className="mt-2 space-y-1">
                  {entry.fields.map((field) => (
                    <li key={field.key} className="text-[13px] text-zinc-700">
                      {field.key === "latestUpdate" ? (
                        <span className="[overflow-wrap:anywhere]">
                          <span className="mr-1.5 font-medium text-ipn-dark">{field.label}</span>
                          {String(field.to) || "blank"}
                        </span>
                      ) : (
                        <FieldDiff field={field} projects={projects} />
                      )}
                    </li>
                  ))}
                </ul>
                <details className="mt-2">
                  <summary className="w-fit cursor-pointer rounded text-[13px] font-medium text-ipn">View request</summary>
                  <RequestCode request={entry.request} note="Changed fields" />
                  {entry.append && <RequestCode request={entry.append} note="Adds one line to the page's Updates Log" />}
                </details>
              </li>
            ))}
          </ol>
        </>
      )}
    </Drawer>
  )
}
