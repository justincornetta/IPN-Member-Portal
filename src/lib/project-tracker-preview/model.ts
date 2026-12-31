import type { Effort, Flag, Health, Platform, Priority, ProjectStatus, SotPriority, TaskForce, TaskStatus, Team } from "./types.ts"

export const SOT: TaskForce = "Strategy Operations & Technology"

export const TASK_FORCES: { name: TaskForce; short: string; slug: string }[] = [
  { name: SOT, short: "SOT", slug: "sot" },
  { name: "Community Connection", short: "Community Connection", slug: "community" },
  { name: "IPN Labs", short: "IPN Labs", slug: "labs" },
  { name: "PsychedelX", short: "PsychedelX", slug: "psychedelx" },
  { name: "IPN Connect", short: "IPN Connect", slug: "connect" },
]

export const TEAMS: { name: Team; short: string; slug: string }[] = [
  { name: SOT as Team, short: "SOT", slug: "sot" },
  { name: "Community", short: "Community", slug: "community" },
  { name: "IPN Labs", short: "IPN Labs", slug: "labs" },
  { name: "PsychedelX", short: "PsychedelX", slug: "psychedelx" },
  { name: "Media", short: "Media", slug: "media" },
]

export const PROJECT_STATUSES: { name: ProjectStatus; meaning: string }[] = [
  { name: "Draft", meaning: "The brief is not finalized yet." },
  { name: "Backlog", meaning: "Approved and scoped, waiting for capacity." },
  { name: "In Review", meaning: "Work or brief is ready and waiting for sign-off." },
  { name: "Active", meaning: "Being worked on now." },
  { name: "On Hold", meaning: "Paused on purpose. Expected to resume." },
  { name: "Complete", meaning: "Finished and delivered." },
  { name: "Archived", meaning: "Closed and kept for reference." },
]

export const HIDDEN_BY_DEFAULT: ProjectStatus[] = ["Complete", "Archived"]
export const DEFAULT_STATUSES = PROJECT_STATUSES.map((s) => s.name).filter((s) => !HIDDEN_BY_DEFAULT.includes(s))

export const TASK_STATUSES: { name: TaskStatus; meaning: string }[] = [
  { name: "To Do", meaning: "Not started." },
  { name: "In Progress", meaning: "Being worked on now." },
  { name: "Blocked", meaning: "Cannot move until something else happens." },
  { name: "Done", meaning: "Finished." },
]

/** `short` is for legends and tooltips. `meaning` is the full wording in the glossary. */
export const HEALTHS: { name: Health; short: string; meaning: string }[] = [
  { name: "Green", short: "On track, no blockers", meaning: "On track, no blockers." },
  { name: "Yellow", short: "At risk or slipping, still moving", meaning: "At risk or slipping, but still moving." },
  { name: "Red", short: "Blocked or off track, needs intervention", meaning: "Blocked or significantly off track, needing intervention." },
]
export const healthTitle = (health: Health) => `${health}: ${HEALTHS.find((h) => h.name === health)!.short.toLowerCase()}`

export const PRIORITIES: Priority[] = ["High", "Medium", "Low"]

export const SOT_PRIORITIES: { name: SotPriority; meaning: string }[] = [
  { name: "Growth", meaning: "Brings in, activates, or keeps members." },
  { name: "Systems & Automation", meaning: "Builds or improves the tools IPN runs on." },
  { name: "Fundraising", meaning: "Brings in money, sponsors, or partners." },
]

export const PLATFORMS: { name: Platform; meaning: string }[] = [
  { name: "Member Portal", meaning: "The signed-in portal for IPN members." },
  { name: "Website", meaning: "The public IPN website." },
  { name: "Internal Systems", meaning: "Tools only the leadership team uses, such as Notion and Slack." },
]

export const FLAGS: { name: Flag; meaning: string }[] = [
  { name: "Decision Needed", meaning: "Work is waiting for the BoD to decide something." },
  { name: "Escalation", meaning: "The owner needs a director to step in now." },
  { name: "Dependency", meaning: "Work is waiting on another project, team, or task force." },
]

export const EFFORTS: { name: Effort; meaning: string }[] = [
  { name: "Small", meaning: "Under two hours." },
  { name: "Medium", meaning: "About half a day." },
  { name: "Large", meaning: "More than a day." },
]

export const isOpen = (status: ProjectStatus) => !HIDDEN_BY_DEFAULT.includes(status)

export const taskForceShort = (name: TaskForce) => TASK_FORCES.find((t) => t.name === name)?.short ?? name
/** "Community Bulletin (SOT)". Left off when the name already says it, as in "IPN Labs: Seminar Recordings". */
export const nameWithTaskForce = (project: { name: string; taskForce: TaskForce }) =>
  project.name.includes(taskForceShort(project.taskForce)) ? project.name : `${project.name} (${taskForceShort(project.taskForce)})`
export const teamShort = (name: Team) => TEAMS.find((t) => t.name === name)?.short ?? name
