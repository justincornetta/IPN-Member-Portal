"use client"

import { plural } from "@/lib/project-tracker-preview/format"
import { TEAMS } from "@/lib/project-tracker-preview/model"
import { ROSTER } from "@/lib/project-tracker-preview/notion-seed"
import { personOrDefault } from "@/lib/project-tracker-preview/seed"
import { groupByProject, sortProjects, sortTasks } from "@/lib/project-tracker-preview/selectors"
import { setUi, setViewer, useTracker, useViewer } from "@/lib/project-tracker-preview/store"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import { changeTaskForce } from "./navigate"
import ProjectTable from "./ProjectTable"
import TaskTable from "./TaskTable"
import { notify } from "./toast"
import { Avatar, SelectBox } from "./ui"

const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">{children}</p>

export default function MyWork({ ui }: { ui: UiState }) {
  const { projects, tasks } = useTracker()
  const viewer = useViewer()
  const person = personOrDefault(ui.person, viewer)
  const inLens = (record: { taskForce: string }) => !ui.taskForce || record.taskForce === ui.taskForce
  const owned = projects.filter((p) => p.ownerId === person.id && inLens(p))
  const myProjects = sortProjects(owned.filter((p) => ui.statuses.includes(p.status)), "priority")
  const myTasks = sortTasks(tasks.filter((t) => t.ownerId === person.id && inLens(t)), "target")
  const hidden = owned.length - myProjects.length

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar id={person.id} large />
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-lg font-semibold text-plum">{person.name}</h2>
          <p className="text-sm text-zinc-600">{person.role}</p>
          {!viewer && (
            <p className="mt-1 text-[13px] text-zinc-600">
              Is this you?{" "}
              <button type="button" onClick={() => { setViewer(person.id); notify(`Welcome, ${person.name}. Your updates will carry your name.`) }} className="rounded font-semibold text-ipn underline underline-offset-4">
                Yes, remember me
              </button>
            </p>
          )}
        </div>
        <label className="w-full sm:w-72">
          <span className="mb-1 block text-[13px] font-medium text-zinc-700">Show work for</span>
          <SelectBox value={person.id} onChange={(event) => setUi({ person: event.target.value })}>
            {TEAMS.map((team) => (
              <optgroup key={team.name} label={team.name}>
                {ROSTER.filter((p) => p.team === team.name).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectBox>
        </label>
      </div>

      {ui.taskForce && (
        <p className="mb-4 text-sm text-zinc-600">
          Showing {ui.taskForce} work only.{" "}
          <button type="button" className="font-medium text-ipn hover:underline" onClick={() => changeTaskForce(null)}>
            Show all task forces
          </button>
        </p>
      )}

      <h3 className="mb-2 text-base font-semibold text-plum">Assigned Projects ({myProjects.length})</h3>
      {myProjects.length ? (
        <ProjectTable headless hideColumn="owner" groups={[{ key: "mine", label: "Assigned Projects", items: myProjects }]} />
      ) : (
        <Empty>{person.name} owns no projects in the statuses shown.</Empty>
      )}
      {hidden > 0 && <p className="mt-2 text-[13px] text-zinc-600">{plural(hidden, "more project")} hidden by the status filters.</p>}

      <h3 className="mb-2 mt-8 text-base font-semibold text-plum">Assigned Tasks by Project ({myTasks.length})</h3>
      {myTasks.length ? <TaskTable groups={groupByProject(myTasks, projects)} /> : <Empty>{person.name} has no assigned tasks.</Empty>}
    </div>
  )
}
