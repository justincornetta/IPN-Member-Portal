import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import test from "node:test"
import { applyEdits, commitBatch, flagAfterDecision, previewBatch, reopenDecision, resetBatch, resolveDecision, undoBatch } from "../src/lib/project-tracker-preview/edits.ts"
import { PERSON, PROJECT, TASK } from "../src/lib/project-tracker-preview/enrichment.ts"
import { BATCHES } from "../src/lib/project-tracker-preview/granola.ts"
import { isOpen, SOT, TEAMS } from "../src/lib/project-tracker-preview/model.ts"
import { NOTION_PROJECTS, NOTION_TASKS, ROSTER } from "../src/lib/project-tracker-preview/notion-seed.ts"
import { joinQueue, leaveQueue, moveInQueue, rankedQueue, stepInQueue } from "../src/lib/project-tracker-preview/queue.ts"
import { SEED_STATE } from "../src/lib/project-tracker-preview/seed.ts"
import { groupFlagged, groupProjects, hiddenByFilters, needsAttention, sortProjects, staleFilters, summarize } from "../src/lib/project-tracker-preview/selectors.ts"
import { allDependencies, conflictsIfMoved, dependenciesOf, openDecisions, resolvedDecisions, signalsFor } from "../src/lib/project-tracker-preview/signals.ts"
import { parseUi, serializeUi, viewsFor } from "../src/lib/project-tracker-preview/ui-state.ts"

const AT = "2026-12-23T17:00:00.000Z"
const meta = { source: "Inline edit", at: AT }
const project = (state, id) => state.projects.find((p) => p.id === id)
const task = (state, id) => state.tasks.find((t) => t.id === id)
const queue = (state, id) => rankedQueue(state.projects, project(state, id)).map((p) => [p.name, p.queueRank])

test("seeds every real record and keeps real Notion values", () => {
  assert.equal(SEED_STATE.projects.length, 26)
  assert.equal(SEED_STATE.tasks.length, 21)
  assert.equal(ROSTER.length, 27)
  for (const real of NOTION_PROJECTS) {
    const seeded = project(SEED_STATE, real.id)
    assert.match(seeded.url, /^https:\/\/app\.notion\.com\/p\/[0-9a-f]{32}$/)
    for (const [key, value] of Object.entries(real)) {
      if (value !== null && key !== "latestUpdate") assert.deepEqual(seeded[key], value, `${real.name}: ${key}`)
    }
    if (real.latestUpdate) assert.equal(seeded.latestUpdate, real.latestUpdate)
  }
  const people = new Set(ROSTER.map((p) => p.id))
  for (const record of [...SEED_STATE.projects, ...SEED_STATE.tasks]) assert.ok(record.ownerId === null || people.has(record.ownerId))
  for (const t of NOTION_TASKS) assert.ok(t.projectIds.every((id) => project(SEED_STATE, id)))
})

test("the public bundle carries no roster emails or Slack IDs", () => {
  const source = readFileSync(new URL("../src/lib/project-tracker-preview/notion-seed.ts", import.meta.url), "utf8")
  assert.doesNotMatch(source, /[\w.+-]+@[\w-]+\.\w+/)
  assert.doesNotMatch(source, /\bU0[A-Z0-9]{8,}\b/)
})

test("IPN Connect is a task force and never a team", () => {
  assert.equal(TEAMS.length, 5)
  assert.ok(!TEAMS.some((t) => t.name === "IPN Connect"))
  assert.ok(SEED_STATE.projects.some((p) => p.taskForce === "IPN Connect"))
})

test("several tasks link to more than one project", () => {
  assert.ok(SEED_STATE.tasks.filter((t) => t.projectIds.length > 1).length >= 3)
})

test("a save patches only the fields that changed", () => {
  const before = project(SEED_STATE, PROJECT.welcomeEmail)
  const next = applyEdits(SEED_STATE, [{ kind: "project", id: before.id, changes: { status: "In Review", priority: before.priority, ownerId: before.ownerId } }], meta)
  assert.equal(next.syncLog.length, 1)
  assert.deepEqual(next.syncLog[0].request, {
    method: "PATCH",
    path: "/v1/pages/3559c4a2-baaa-81ef-9829-e1544017a593",
    body: { properties: { Status: { status: { name: "In Review" } } } },
  })
  assert.equal(applyEdits(SEED_STATE, [{ kind: "project", id: before.id, changes: { status: before.status } }], meta), SEED_STATE)
})

test("updates append to the log and Latest Update shows only the newest", () => {
  const before = project(SEED_STATE, PROJECT.chapters)
  const post = (state, text) => applyEdits(state, [{ kind: "project", id: before.id, changes: {}, update: { text, authorId: PERSON.joseph, via: "Portal" } }], meta)
  const next = post(post(SEED_STATE, "First\n note"), "Second note")
  const after = project(next, before.id)
  assert.equal(after.updatesLog.length, before.updatesLog.length + 2)
  assert.deepEqual(after.updatesLog.slice(0, before.updatesLog.length), before.updatesLog)
  assert.equal(after.updatesLog.at(-2).text, "First note")
  assert.equal(after.latestUpdate, "Second note")
  assert.equal(after.updatesLog.at(-1).at, AT)
  assert.deepEqual(Object.keys(next.syncLog.at(-1).request.body.properties), ["Latest Update"])
  assert.match(next.syncLog.at(-1).append.path, /^\/v1\/blocks\/.+\/children$/)
})

test("queue moves stay inside one SOT Priority and patch only changed ranks", () => {
  assert.deepEqual(queue(SEED_STATE, PROJECT.bulletin), [["Redesign IPN Member Portal", 1], ["IPN Connect x Member Portal Integration", 2], ["Community Bulletin", 3]])
  const edits = moveInQueue(SEED_STATE.projects, PROJECT.bulletin, PROJECT.connectIntegration, "before")
  assert.equal(edits.length, 2)
  const next = applyEdits(SEED_STATE, edits, meta)
  assert.deepEqual(queue(next, PROJECT.bulletin).map(([name]) => name), ["Redesign IPN Member Portal", "Community Bulletin", "IPN Connect x Member Portal Integration"])
  assert.deepEqual(moveInQueue(SEED_STATE.projects, PROJECT.bulletin, PROJECT.welcomeEmail, "before"), [])
  assert.deepEqual(stepInQueue(SEED_STATE.projects, PROJECT.redesignPortal, -1), [])

  const joined = applyEdits(SEED_STATE, joinQueue(SEED_STATE.projects, PROJECT.governance), meta)
  assert.equal(project(joined, PROJECT.governance).queueRank, 4)
  const left = applyEdits(joined, leaveQueue(joined.projects, PROJECT.redesignPortal), meta)
  assert.equal(project(left, PROJECT.redesignPortal).queueRank, null)
  assert.deepEqual(queue(left, PROJECT.governance).map(([, rank]) => rank), [1, 2, 3])
})

test("leaving SOT clears Queue Rank and closes the gap", () => {
  const next = applyEdits(SEED_STATE, [{ kind: "project", id: PROJECT.redesignPortal, changes: { taskForce: "IPN Labs" } }], meta)
  const moved = project(next, PROJECT.redesignPortal)
  assert.equal(moved.queueRank, null)
  assert.equal(moved.sotPriority, null)
  assert.deepEqual(queue(next, PROJECT.bulletin).map(([, rank]) => rank), [1, 2])
})

test("Rank sort puts 1, 2, 3 first and blanks last", () => {
  const sot = sortProjects(SEED_STATE.projects.filter((p) => p.taskForce === SOT), "rank")
  const ranks = sot.map((p) => p.queueRank)
  const firstBlank = ranks.indexOf(null)
  assert.ok(ranks.slice(firstBlank).every((r) => r === null))
  assert.deepEqual(ranks.slice(0, firstBlank), [...ranks.slice(0, firstBlank)].sort((a, b) => a - b))
  const systems = groupProjects(sot, "sot-priority", []).find((g) => g.key === "Systems & Automation")
  assert.deepEqual(systems.items.slice(0, 4).map((p) => p.queueRank), [1, 2, 3, null])
})

test("By SOT Priority and Rank sort exist only for SOT", () => {
  assert.ok(viewsFor(SOT).some((v) => v.id === "sot-priority"))
  for (const tf of [null, "Community Connection", "IPN Labs", "PsychedelX", "IPN Connect"]) assert.ok(!viewsFor(tf).some((v) => v.id === "sot-priority"))
  assert.equal(parseUi("?tf=sot&view=sot-priority&sort=rank").view, "sot-priority")
  const labs = parseUi("?tf=labs&view=sot-priority&sort=rank")
  assert.equal(labs.view, "status")
  assert.equal(labs.sort, "priority")
})

test("Complete and Archived are hidden by default and the URL round-trips", () => {
  assert.deepEqual(parseUi("").statuses, ["Draft", "Backlog", "In Review", "Active", "On Hold"])
  assert.equal(serializeUi(parseUi("")), "")
  const url = "?tf=sot&view=owner&show=active,archived&sort=rank"
  assert.equal(serializeUi(parseUi(url)), url)
  assert.deepEqual(parseUi("?show=").statuses, [])
})

test("each meeting confirms once, logs every update, and can be reset", () => {
  for (const batch of BATCHES) {
    const next = commitBatch(SEED_STATE, batch, batch.items, "slack", AT)
    for (const item of batch.items) {
      const record = item.kind === "project" ? project(next, item.recordId) : task(next, item.recordId)
      assert.equal(record.status, item.status)
      assert.equal(record.ownerId, item.ownerId)
      assert.equal(item.kind === "project" ? record.targetDate : record.dueDate, item.dueDate)
      const logged = item.kind === "project" ? [record] : record.projectIds.map((id) => project(next, id))
      assert.ok(logged.length > 0)
      for (const p of logged) assert.ok(p.updatesLog.some((u) => u.text === item.summary && u.authorId === batch.directorId))
    }
    assert.ok(next.syncLog.every((e) => e.batchId === batch.id && e.fields.length > 0))
    assert.equal(commitBatch(next, batch, batch.items, "mobile", AT), next)
    const reset = resetBatch(next, batch.id)
    const plain = (state) => state.projects.map(({ lastUpdated, ...rest }) => (void lastUpdated, rest))
    assert.deepEqual(plain(reset), plain(SEED_STATE))
    assert.equal(reset.syncLog.length, 0)
  }
})

test("resetting a meeting keeps later edits to the same field", () => {
  const batch = BATCHES[0]
  const confirmed = commitBatch(SEED_STATE, batch, batch.items, "slack", AT)
  const edited = applyEdits(confirmed, [{ kind: "task", id: TASK.deckReview, changes: { status: "Blocked" } }], meta)
  assert.equal(task(resetBatch(edited, batch.id), TASK.deckReview).status, "Blocked")
})

const setFlag = (state, id, flag) => applyEdits(state, [{ kind: "project", id, changes: { flag } }], meta)
const decisionOn = (state, id) => state.decisions.find((d) => d.projectId === id)
const LATER = "2026-12-23T18:00:00.000Z"
const values = (state) => [
  ...state.projects.map(({ id, status, ownerId, targetDate, latestUpdate }) => ({ id, status, ownerId, targetDate, latestUpdate })),
  ...state.tasks.map(({ id, status, ownerId, dueDate }) => ({ id, status, ownerId, dueDate })),
]

/** The overview tile, the Flagged / Blocked group, the rollup, and the flags must all agree. */
function assertCountsAgree(state, note) {
  const open = state.projects.filter((p) => isOpen(p.status))
  const groups = groupFlagged(state, open.filter((p) => needsAttention(state, p)))
  const group = (key) => groups.find((g) => g.key === key)?.items.map((p) => p.id).sort() ?? []
  const deciding = [...new Set(openDecisions(state.decisions, open).map((d) => d.project.id))].sort()
  assert.equal(summarize(state, open, state.tasks, "2026-12-23").decisions, openDecisions(state.decisions, open).length, note)
  assert.deepEqual(group("Decision Needed"), deciding, note)
  assert.deepEqual(group("Dependency"), [...new Set(allDependencies(state).map((d) => d.waiting.id))].sort(), note)
  for (const p of open) if (p.flag) assert.ok(signalsFor(state, p).includes(p.flag), `${note}: ${p.name}`)
}

test("decision and dependency counts agree everywhere, before and after flag changes", () => {
  assertCountsAgree(SEED_STATE, "seed")
  assert.equal(openDecisions(SEED_STATE.decisions, SEED_STATE.projects).length, 7)
  for (const p of SEED_STATE.projects.filter((x) => isOpen(x.status))) {
    for (const flag of [null, "Decision Needed", "Dependency", "Escalation"]) {
      const next = setFlag(SEED_STATE, p.id, flag)
      assertCountsAgree(next, `${p.name} to ${flag}`)
      for (const then of [null, "Decision Needed", "Dependency"]) assertCountsAgree(setFlag(next, p.id, then), `${p.name} to ${flag} to ${then}`)
    }
  }
})

test("resolving a BoD decision records the outcome, clears the flag, and can be reopened", () => {
  const before = project(SEED_STATE, PROJECT.advisors)
  const decision = decisionOn(SEED_STATE, before.id)
  const done = resolveDecision(SEED_STATE, decision.id, "Approved the list of 8 names.", PERSON.joseph, AT)
  assert.equal(project(done, before.id).flag, null)
  assert.equal(openDecisions(done.decisions, done.projects).length, 6)
  assert.equal(resolvedDecisions(done.decisions, done.projects)[0].closed.outcome, "Approved the list of 8 names.")
  assert.deepEqual(project(done, before.id).updatesLog.at(-1), { ...project(done, before.id).updatesLog.at(-1), text: "BoD decision: Approved the list of 8 names.", authorId: PERSON.joseph, via: "BoD decision" })
  assert.equal(done.syncLog.length, 1)
  assert.deepEqual(Object.keys(done.syncLog[0].request.body.properties).sort(), ["BoD Decision", "Flag", "Latest Update"])
  assertCountsAgree(done, "resolved")

  const back = reopenDecision(done, decision.id, PERSON.joseph, LATER)
  assert.equal(project(back, before.id).flag, "Decision Needed")
  assert.equal(openDecisions(back.decisions, back.projects).length, 7)
  assertCountsAgree(back, "reopened")
  assert.equal(resolveDecision(SEED_STATE, decision.id, "   ", PERSON.joseph, AT), SEED_STATE)
})

test("a resolved project that is still waiting moves to the Dependency flag, and an Escalation stays", () => {
  const labs = decisionOn(SEED_STATE, PROJECT.labsRecordings)
  assert.equal(flagAfterDecision(SEED_STATE, labs.id), "Dependency")
  assert.equal(project(resolveDecision(SEED_STATE, labs.id, "Policy approved.", PERSON.shyam, AT), PROJECT.labsRecordings).flag, "Dependency")
  const filing = decisionOn(SEED_STATE, PROJECT.form1023)
  const done = resolveDecision(SEED_STATE, filing.id, "Two signers named.", PERSON.justin, AT)
  assert.equal(project(done, PROJECT.form1023).flag, "Escalation")
  assertCountsAgree(done, "escalation")
})

test("clearing Decision Needed closes the decision, and setting it brings the decision back", () => {
  const cleared = setFlag(SEED_STATE, PROJECT.advisors, null)
  assert.equal(openDecisions(cleared.decisions, cleared.projects).length, 6)
  assert.equal(decisionOn(cleared, PROJECT.advisors).closed.outcome, "")
  const again = setFlag(cleared, PROJECT.advisors, "Decision Needed")
  assert.equal(decisionOn(again, PROJECT.advisors).closed, null)
  assert.equal(again.decisions.length, SEED_STATE.decisions.length)
  const fresh = setFlag(SEED_STATE, PROJECT.recruitment, "Decision Needed")
  assert.equal(openDecisions(fresh.decisions, fresh.projects).length, 8)
})

test("the rollup marks a date conflict when the upstream target is after the needed-by date", () => {
  const row = (state, waiting, upstream) => allDependencies(state).find((d) => d.waiting.id === waiting && d.upstream?.id === upstream)
  assert.equal(row(SEED_STATE, PROJECT.labsRecordings, PROJECT.redesignPortal).lateDays, 14)
  assert.equal(row(SEED_STATE, PROJECT.chapters, PROJECT.bulletin).lateDays, 7)
  assert.equal(row(SEED_STATE, PROJECT.redesignPortal, PROJECT.brand).lateDays, 0)
  const confirmed = commitBatch(SEED_STATE, BATCHES[0], BATCHES[0].items, "slack", AT)
  assert.equal(row(confirmed, PROJECT.labsRecordings, PROJECT.redesignPortal).lateDays, 28)
  const order = allDependencies(SEED_STATE).map((d) => d.lateDays > 0)
  assert.equal(order.lastIndexOf(true), order.filter(Boolean).length - 1)

  /* The warning counts from the proposed date, not from the target on file. */
  assert.deepEqual(conflictsIfMoved(SEED_STATE, PROJECT.redesignPortal, "2027-03-12").map((d) => d.lateDays), [28, 21])
  assert.deepEqual(conflictsIfMoved(SEED_STATE, PROJECT.redesignPortal, "2027-02-12"), [])
  assert.deepEqual(conflictsIfMoved(SEED_STATE, PROJECT.redesignPortal, null), [])
  const finished = applyEdits(SEED_STATE, [{ kind: "project", id: PROJECT.brand, changes: { status: "Complete" } }], meta)
  assert.ok(!allDependencies(finished).some((d) => d.upstream?.id === PROJECT.brand))
  assert.equal(dependenciesOf(finished, project(finished, PROJECT.spotlights)).length, 1)
})

test("the Slack card names every record that Confirm All writes to", () => {
  for (const batch of BATCHES) {
    const lines = previewBatch(SEED_STATE, batch)
    const named = new Set(lines.flatMap((line) => [line.item.recordId, ...line.alsoUpdates]))
    const next = commitBatch(SEED_STATE, batch, batch.items, "slack", AT)
    assert.deepEqual(new Set(next.syncLog.map((e) => e.recordId)), named)
    assert.deepEqual(next.batches[batch.id].lines, lines)
  }
  const website = previewBatch(SEED_STATE, BATCHES[1]).find((line) => line.alsoUpdates.includes(PROJECT.redesignWebsite))
  assert.equal(website.item.recordId, TASK.connectBranding)
  const status = previewBatch(SEED_STATE, BATCHES[0])[0].fields.find((f) => f.key === "status")
  assert.deepEqual([status.from, status.to], ["Draft", "Backlog"])
})

test("a mobile save keeps the edited values on the card", () => {
  const batch = BATCHES[0]
  const edited = batch.items.map((item, index) => (index ? item : { ...item, status: "Active", ownerId: PERSON.justin, dueDate: "2027-03-19" }))
  const { lines, via } = commitBatch(SEED_STATE, batch, edited, "mobile", AT).batches[batch.id]
  assert.equal(via, "mobile")
  assert.deepEqual(lines.map((line) => line.edited), [true, false, false, false, false])
  assert.deepEqual([lines[0].item.status, lines[0].item.ownerId, lines[0].item.dueDate], ["Active", PERSON.justin, "2027-03-19"])
})

test("undo puts back one meeting's changes, logs it, and keeps later edits", () => {
  for (const batch of BATCHES) {
    const confirmed = commitBatch(SEED_STATE, batch, batch.items, "slack", AT)
    const undone = undoBatch(confirmed, batch, LATER)
    assert.deepEqual(values(undone), values(SEED_STATE))
    assert.equal(undone.batches[batch.id].undoneAt, LATER)
    const reversal = undone.syncLog.slice(confirmed.syncLog.length)
    assert.ok(reversal.length > 0 && reversal.every((e) => e.source === "Undo"))
    for (const p of undone.projects) assert.ok(p.updatesLog.length >= project(confirmed, p.id).updatesLog.length)
    assert.equal(undoBatch(undone, batch, LATER), undone)
    const again = commitBatch(undone, batch, batch.items, "slack", "2026-12-23T19:00:00.000Z")
    assert.deepEqual(values(again), values(confirmed))
  }
  const batch = BATCHES[0]
  const confirmed = commitBatch(SEED_STATE, batch, batch.items, "slack", AT)
  const touched = applyEdits(confirmed, [{ kind: "project", id: PROJECT.bulletin, changes: { status: "Active" } }], meta)
  const undone = undoBatch(touched, batch, LATER)
  assert.equal(project(undone, PROJECT.bulletin).status, "Active")
  assert.equal(project(undone, PROJECT.bulletin).targetDate, "2027-02-19")
})

test("switching task force drops only the filters that match nothing there", () => {
  const stale = (search, tf) => staleFilters(SEED_STATE.projects, SEED_STATE.tasks, parseUi(search), tf)
  assert.deepEqual(stale(`?tf=sot&owner=${PERSON.justin}`, "IPN Labs"), ["owner"])
  assert.deepEqual(stale(`?tf=sot&owner=${PERSON.justin}`, null), [])
  assert.deepEqual(stale(`?tf=labs&team=labs&owner=${PERSON.justin}`, SOT), ["team"])
  assert.deepEqual(hiddenByFilters(SEED_STATE.projects, SEED_STATE.tasks, parseUi("?tf=labs")), { total: 1, hidden: 0 })
  assert.deepEqual(hiddenByFilters(SEED_STATE.projects, SEED_STATE.tasks, parseUi(`?tf=labs&owner=${PERSON.justin}`)), { total: 1, hidden: 1 })
})

test("prototype components carry no em dashes", () => {
  const dir = new URL("../src/components/project-tracker-preview/", import.meta.url)
  for (const file of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(file, dir), "utf8"), /\u2014|&mdash;/, file)
})

test("no contributors field and no em dashes in prototype copy", () => {
  assert.ok(SEED_STATE.projects.every((p) => !Object.keys(p).some((k) => /contributor/i.test(k))))
  assert.doesNotMatch(JSON.stringify([SEED_STATE, BATCHES]), /\u2014/)
})
