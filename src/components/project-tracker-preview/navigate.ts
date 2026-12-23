import { setUi, switchTaskForce } from "@/lib/project-tracker-preview/store"
import type { TaskForce } from "@/lib/project-tracker-preview/types"
import type { UiState } from "@/lib/project-tracker-preview/ui-state"
import { notify } from "./toast"

/** Every task force switch goes through here, so a filter that matches nothing is cleared and the viewer is told. */
export function changeTaskForce(taskForce: TaskForce | null, patch: Partial<UiState> = {}) {
  const cleared = switchTaskForce(taskForce, patch)
  if (!cleared.length) return
  notify(`Cleared the ${cleared.map((c) => `${c.label} filter (${c.value})`).join(" and ")}. It matches nothing in ${taskForce ?? "All Task Forces"}.`)
}

export const DECISIONS_ID = "bod-decisions"

/** Opens the BoD page with the decisions and brings that heading to the top. */
export function goToDecisions() {
  setUi({ view: "board", page: 2 })
  requestAnimationFrame(() => {
    const heading = document.getElementById(DECISIONS_ID)
    if (!heading) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" })
  })
}
