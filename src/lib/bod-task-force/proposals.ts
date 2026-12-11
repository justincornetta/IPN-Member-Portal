import {
  DEMO_TODAY,
  formatDate,
  monthDayToIso,
  monthYearToTarget,
} from "./dates"
import type {
  DemoState,
  Project,
  Rag,
  Stage,
  TaskForceId,
} from "./types"
import { STAGES } from "./types"

export type MeetingNote = {
  id: string
  title: string
  body: string
}

export const SAMPLE_NOTES: MeetingNote[] = [
  {
    id: "strategy-ops",
    title: "Strategy & Ops weekly sync (Dec 1)",
    body: [
      "Strategy & Ops weekly sync, Dec 1, 2026",
      "Attendees: Justin, Agnes, Victor",
      "",
      "501(c)(3): fiscal sponsor statement still outstanding, so the filing will slip to Jan 2027. Mark Red until the statement is in hand.",
      "Recruitment: remaining director interviews finished Monday. Selections on track for Dec 6.",
      "Brand & comms: media SOPs draft is done and shared with directors.",
      "Action: Agnes to send brand guide v1 to the PsychedelX sponsorship team by Dec 15.",
      "Action: Justin to post the Systems & Automation coordinator role for the member portal by Dec 9.",
      "Risk: portal refresh depends on a single volunteer developer. Mitigation: share code review with the Media team and freeze scope to RSVP and directory.",
      "Decision needed: Approve a $1,500 Q1 budget for the portal refresh contractor? Approve or Defer to March.",
    ].join("\n"),
  },
  {
    id: "labs-community",
    title: "Labs & Community ownership call (Dec 1)",
    body: [
      "Labs / Community ownership call, Dec 1, 2026",
      "Attendees: Shyam, Joe, Natasha, Jenni",
      "",
      "Clinical learning: both task forces see value. Community would run peer case talks, Labs would run supervised observerships. Bring to BoD on Dec 8 as a binary call.",
      "Find Your Pathway: 12 members booked for validation sessions, now on track. Mark Green.",
      "Project matching: shared listing form agreed with Community; launch moves to Feb 2027.",
      "Labs seminars: still blocked on the Seminar Coordinator hire, move to On Hold.",
      "Community events: events brief completed and sent to Joe.",
      "Action: Joe to send Find Your Pathway validation summary to Systems by Dec 18.",
      "Action: Natasha to draft the fellowship lab partner one-pager by Dec 20.",
      "Risk: mentorship pilot mentors are overcommitted in Q1. Mitigation: cap the pilot at 10 pairs and recruit from the alumni list.",
      "Decision needed: Fund a $2,000 honorarium pool for 2027 Labs seminar speakers? Approve or Not now.",
    ].join("\n"),
  },
]

export type ProposalKind =
  | "status"
  | "rag"
  | "target"
  | "stage"
  | "task-add"
  | "task-done"
  | "risk"
  | "decision"

export type Proposal = {
  id: string
  kind: ProposalKind
  tfId: TaskForceId
  projectId?: string
  title: string
  before?: string
  after: string
  approved: boolean
  payload: {
    text?: string
    rag?: Rag
    stage?: Stage
    target?: { label: string; date: string }
    taskId?: string
    owner?: string
    due?: string | null
    mitigation?: string
    options?: [string, string]
  }
}

export const PROPOSAL_KIND_LABEL: Record<ProposalKind, string> = {
  status: "Status",
  rag: "RAG health",
  target: "Target date",
  stage: "Stage",
  "task-add": "New task",
  "task-done": "Task done",
  risk: "Risk",
  decision: "BoD decision",
}

/** Extra words people use for each project in notes. */
const PROJECT_ALIASES: Record<string, string[]> = {
  a1: ["recruitment", "onboarding", "director interviews"],
  a2: ["governance", "bylaws", "coi"],
  a3: ["501(c)(3)", "501c3", "fiscal transition", "fiscal sponsor", "form 1023"],
  a4: ["brand & comms", "brand and comms", "brand guide", "media sops", "brand"],
  a5: ["website", "member portal", "portal"],
  a6: ["business model", "revenue"],
  a7: ["board of advisors", "advisors", "boa"],
  b1: ["university partnerships", "npsa"],
  b2: ["community events", "events brief"],
  b3: ["conference", "ps27"],
  b4: ["find your pathway", "pathway"],
  b5: ["career seminar"],
  b6: ["mentorship"],
  c1: ["project matching", "connect project", "matching"],
  c2: ["fellowship"],
  c3: ["labs seminars", "seminar coordinator", "seminars"],
  c4: ["clinical learning", "clinical"],
  c5: ["salons", "showcase"],
  d1: ["program planning", "2027 planning"],
  d2: ["program delivery", "coaches"],
  d3: ["sponsorship", "prospectus"],
  d4: ["participant outcomes", "outcomes", "survey"],
  d5: ["psychedelx in action", "in action"],
}

const TF_ALIASES: Record<TaskForceId, string[]> = {
  A: ["strategy", "operations", "ops", "sustainability"],
  B: ["community", "career"],
  C: ["labs", "applied experience"],
  D: ["psychedelx"],
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "draft",
  "send", "still", "will", "have", "been", "were", "done", "completed",
  "complete", "finished", "shared", "sent", "submitted", "remaining",
])

function lower(s: string) {
  return s.toLowerCase()
}

/** indexOf that only accepts whole-word matches ("boa" must not hit "board"). */
function wordIndex(hay: string, needle: string) {
  let from = 0
  while (from <= hay.length) {
    const index = hay.indexOf(needle, from)
    if (index < 0) return -1
    const before = index === 0 ? "" : hay[index - 1]
    const after = hay[index + needle.length] ?? ""
    if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return index
    from = index + 1
  }
  return -1
}

function matchProject(state: DemoState, text: string): Project | undefined {
  const hay = lower(text)
  let best: { project: Project; length: number; index: number } | undefined
  for (const project of state.projects) {
    const names = [lower(project.name), ...(PROJECT_ALIASES[project.id] ?? [])]
    for (const name of names) {
      const index = wordIndex(hay, name)
      if (index < 0) continue
      // Prefer the earliest mention, then the most specific (longest) alias.
      if (
        !best ||
        index < best.index ||
        (index === best.index && name.length > best.length)
      ) {
        best = { project, length: name.length, index }
      }
    }
  }
  return best?.project
}

function matchTaskForce(text: string): TaskForceId | undefined {
  const hay = lower(text)
  for (const id of Object.keys(TF_ALIASES) as TaskForceId[]) {
    if (TF_ALIASES[id].some((a) => wordIndex(hay, a) >= 0)) return id
  }
  return undefined
}

function firstSentence(text: string) {
  const trimmed = text.trim().replace(/\s+/g, " ")
  const match = trimmed.match(/^(.+?[.!?])(\s|$)/)
  const sentence = (match ? match[1] : trimmed).replace(/[.!]$/, "")
  const capped = sentence.charAt(0).toUpperCase() + sentence.slice(1)
  return capped.length > 90 ? `${capped.slice(0, 87).trimEnd()}...` : capped
}

function significantWords(text: string) {
  return lower(text)
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOPWORDS.has(w))
}

const MONTH = "(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?"

/**
 * Rule-based parser that maps meeting note lines to structured updates. It is
 * deterministic so the demo behaves the same on every run.
 */
export function proposeUpdates(state: DemoState, notes: string): Proposal[] {
  const proposals: Proposal[] = []
  const keys = new Set<string>()
  let counter = 0

  const push = (p: Omit<Proposal, "id" | "approved">, key: string) => {
    if (keys.has(key)) return
    keys.add(key)
    counter += 1
    proposals.push({ ...p, id: `prop-${counter}`, approved: true })
  }

  const lines = notes
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s*\-•]+/, "").trim())
    .filter(Boolean)

  for (const line of lines) {

    // Action items -> new tasks
    const action = line.match(
      new RegExp(
        `^(?:action(?: item)?|ai|todo|next step)s?\\s*:\\s*([A-Z][\\w.]*(?:\\s[A-Z][\\w.]*)?)\\s+(?:to|will)\\s+(.+?)(?:\\s+by\\s+${MONTH}\\s+(\\d{1,2}))?\\.?$`,
        "i",
      ),
    )
    if (action) {
      const [, owner, rawTitle, month, day] = action
      const project = matchProject(state, rawTitle)
      if (!project) continue
      const due = month && day ? monthDayToIso(month, Number(day)) : null
      const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1)
      push(
        {
          kind: "task-add",
          tfId: project.tfId,
          projectId: project.id,
          title: `${project.name}: add task`,
          after: `${title} (${owner}, due ${formatDate(due)})`,
          payload: { text: title, owner, due },
        },
        `task-add:${project.id}:${lower(title)}`,
      )
      continue
    }

    // Risks -> risk + mitigation pair
    const risk = line.match(/^risk\s*:\s*(.+?)(?:\s*(?:mitigation|mitigate)\s*:\s*(.+))?$/i)
    if (risk) {
      const [, riskText, mitigation] = risk
      const project = matchProject(state, riskText)
      const tfId = project?.tfId ?? matchTaskForce(riskText)
      if (!tfId) continue
      const text = firstSentence(riskText)
      const mit = mitigation ? firstSentence(mitigation) : "Mitigation to be agreed"
      push(
        {
          kind: "risk",
          tfId,
          projectId: project?.id,
          title: `Task Force ${tfId}: add risk`,
          after: `${text} -> ${mit}`,
          payload: { text, mitigation: mit },
        },
        `risk:${lower(text)}`,
      )
      continue
    }

    // Decisions -> BoD Decisions Needed
    const decision = line.match(/^(?:decision needed|bod decision|decision for bod)\s*:\s*(.+)$/i)
    if (decision) {
      const body = decision[1].trim()
      const q = body.match(/^(.+?\?)\s*(.+?)\s+or\s+(.+?)\.?$/i)
      const question = q ? q[1] : body.endsWith("?") ? body : `${body.replace(/\.$/, "")}?`
      const options: [string, string] = q
        ? [q[2].trim(), q[3].trim()]
        : ["Approve", "Decline"]
      const project = matchProject(state, question)
      const tfId = project?.tfId ?? matchTaskForce(question)
      if (!tfId) continue
      push(
        {
          kind: "decision",
          tfId,
          projectId: project?.id,
          title: `Task Force ${tfId}: add BoD decision`,
          after: `${question} (${options[0]} / ${options[1]})`,
          payload: { text: question, options },
        },
        `decision:${lower(question)}`,
      )
      continue
    }

    // Project lines: "Project name: update text"
    const colon = line.indexOf(":")
    if (colon < 0) continue
    const head = line.slice(0, colon)
    const rest = line.slice(colon + 1).trim()
    const project = matchProject(state, head)
    if (!project || !rest) continue
    const restLower = lower(rest)

    // RAG
    let rag: Rag | undefined
    const ragWord = restLower.match(/\b(red|yellow|green)\b/)
    if (ragWord) rag = (ragWord[1][0].toUpperCase() + ragWord[1].slice(1)) as Rag
    else if (/\bon track\b/.test(restLower)) rag = "Green"
    else if (/\bat risk\b/.test(restLower)) rag = "Yellow"
    if (rag && rag !== project.rag) {
      push(
        {
          kind: "rag",
          tfId: project.tfId,
          projectId: project.id,
          title: `${project.name}: health`,
          before: project.rag,
          after: rag,
          payload: { rag },
        },
        `rag:${project.id}`,
      )
    }

    // Target date moves
    const target = rest.match(
      new RegExp(`\\b(?:slip|slips|slipped|move|moves|moved|push|pushed|pushes|delay|delayed|shift|shifts)\\b.*?\\b${MONTH}\\s+(\\d{4})`, "i"),
    )
    if (target) {
      const next = monthYearToTarget(target[1], Number(target[2]))
      if (next && next.date !== project.currentTarget.date) {
        push(
          {
            kind: "target",
            tfId: project.tfId,
            projectId: project.id,
            title: `${project.name}: current target`,
            before: project.currentTarget.label,
            after: next.label,
            payload: { target: next },
          },
          `target:${project.id}`,
        )
      }
    }

    // Stage
    const stage = STAGES.find((s) =>
      new RegExp(`\\b(?:move|moved|moves|moving|put|now)\\s+(?:to|in|into|on)?\\s*${s.replace(/[/&]/g, "\\$&")}`, "i").test(rest),
    )
    if (stage && stage !== project.stage) {
      push(
        {
          kind: "stage",
          tfId: project.tfId,
          projectId: project.id,
          title: `${project.name}: stage`,
          before: project.stage,
          after: stage,
          payload: { stage },
        },
        `stage:${project.id}`,
      )
    }

    // Task completion
    if (/\b(done|completed|complete|finished|submitted|shared|sent)\b/.test(restLower)) {
      const words = new Set(significantWords(rest))
      let best: { id: string; title: string; score: number } | undefined
      for (const t of project.tasks) {
        if (t.status === "Done") continue
        const score = significantWords(t.title).filter((w) => words.has(w)).length
        if (score > 0 && (!best || score > best.score)) best = { id: t.id, title: t.title, score }
      }
      if (best) {
        push(
          {
            kind: "task-done",
            tfId: project.tfId,
            projectId: project.id,
            title: `${project.name}: task status`,
            before: best.title,
            after: "Done",
            payload: { taskId: best.id },
          },
          `task-done:${best.id}`,
        )
      }
    }

    // Latest status (always proposed for a matched project line)
    const status = firstSentence(rest)
    if (status && lower(status) !== lower(project.status)) {
      push(
        {
          kind: "status",
          tfId: project.tfId,
          projectId: project.id,
          title: `${project.name}: latest status`,
          before: project.status,
          after: status,
          payload: { text: status },
        },
        `status:${project.id}`,
      )
    }
  }

  return proposals
}

let applyCounter = 0

function uid(prefix: string) {
  applyCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${applyCounter}`
}

export function applyProposals(state: DemoState, proposals: Proposal[]): DemoState {
  const approved = proposals.filter((p) => p.approved)
  if (approved.length === 0) return state

  const next: DemoState = structuredClone(state)
  const touched = new Set<TaskForceId>()

  for (const p of approved) {
    touched.add(p.tfId)
    const project = p.projectId ? next.projects.find((x) => x.id === p.projectId) : undefined
    const tf = next.taskForces.find((x) => x.id === p.tfId)
    switch (p.kind) {
      case "status":
        if (project && p.payload.text) {
          project.status = p.payload.text
          project.statusDetail = `${p.payload.text}. (Updated from meeting notes on ${formatDate(DEMO_TODAY)}.) ${project.statusDetail}`
        }
        break
      case "rag":
        if (project && p.payload.rag) project.rag = p.payload.rag
        break
      case "stage":
        if (project && p.payload.stage) project.stage = p.payload.stage
        break
      case "target":
        if (project && p.payload.target) {
          const previous = project.currentTarget.date
          if (!project.originalTarget.date) project.originalTarget = { ...project.currentTarget }
          project.currentTarget = { ...p.payload.target }
          // Keep milestones tied to the old target date in step with the move.
          for (const m of tf?.milestones ?? []) {
            if (m.projectId === project.id && previous && m.date === previous) {
              m.date = p.payload.target.date
            }
          }
        }
        break
      case "task-add":
        if (project && p.payload.text) {
          project.tasks.push({
            id: uid(`${project.id}-t`),
            title: p.payload.text,
            owner: p.payload.owner ?? "TBD",
            status: "Not started",
            due: p.payload.due ?? null,
          })
        }
        break
      case "task-done":
        if (project && p.payload.taskId) {
          const t = project.tasks.find((x) => x.id === p.payload.taskId)
          if (t) t.status = "Done"
        }
        break
      case "risk":
        if (tf && p.payload.text) {
          tf.risks.push({
            id: uid(`${tf.id.toLowerCase()}-r`),
            projectId: p.projectId,
            risk: p.payload.text,
            mitigation: p.payload.mitigation ?? "",
          })
        }
        break
      case "decision":
        if (tf && p.payload.text && p.payload.options) {
          tf.decisions.push({
            id: uid(`${tf.id.toLowerCase()}-d`),
            projectId: p.projectId,
            question: p.payload.text,
            options: p.payload.options,
            context: `Raised in meeting notes on ${formatDate(DEMO_TODAY)}.`,
          })
        }
        break
    }
  }

  for (const tf of next.taskForces) if (touched.has(tf.id)) tf.updated = DEMO_TODAY
  return next
}
