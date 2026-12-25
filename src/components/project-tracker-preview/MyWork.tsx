"use client"

import { plural } from "@/lib/project-tracker-preview/format"
import { personOrDefault } from "@/lib/project-tracker-preview/seed"
import { groupByProject, sortProjects, sortTasks } from "@/lib/project-tracker-preview/selectors"
import { setUi, setViewer, useTracker, useViewer } from "@/lib/project-tracker-preview/store"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import ProjectTable from "./ProjectTable"
import TaskTable from "./TaskTable"
import { notify } from "./toast"
import { OwnerOptions, SelectBox } from "./ui"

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <label className="w-full sm:w-72">
          <span className="mb-1 block text-[13px] font-medium text-zinc-700">Show work for</span>
          <SelectBox value={person.id} onChange={(event) => setUi({ person: event.target.value })}>
            <OwnerOptions withoutBlank />
          </SelectBox>
        </label>
        {!viewer && (
          <button type="button" title="Your updates will carry this name" onClick={() => { setViewer(person.id); notify(`Your updates will carry the name ${person.name}.`) }} className="btn btn-quiet min-h-10">
            This is me
          </button>
        )}
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-plum">Projects</h2>
        {myProjects.length ? <ProjectTable headless groupedBy="owner" groups={[{ key: "mine", label: "Projects", items: myProjects }]} /> : <p className="text-sm text-zinc-600">No projects in the statuses shown.</p>}
        {hidden > 0 && <p className="mt-2 text-[13px] text-zinc-600">{plural(hidden, "more project")} hidden by the status filters.</p>}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-plum">Tasks by project</h2>
        {myTasks.length ? <TaskTable groupedBy="projects" groups={groupByProject(myTasks, projects)} /> : <p className="text-sm text-zinc-600">No assigned tasks.</p>}
      </section>
    </div>
  )
}
