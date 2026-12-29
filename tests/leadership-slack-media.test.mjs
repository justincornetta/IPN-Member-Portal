import test from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { createRequest, applyChange } from "../src/lib/leadership-workflows/domain.ts"
import {
  DIRECTOR_SLACK_ID,
  MEDIA_STATUS_EMOJI,
  detectMediaSlackChange,
  formatMediaDate,
  mediaJobsFor,
  mediaParentMessage,
  mediaStatusLabel,
  mediaThreadReplyMessage,
  renderMediaParentText,
  renderMediaThreadReply,
  shouldBroadcastMediaReply,
  shouldNotifyMediaSlack,
  shouldUpdateMediaParent,
  withMediaSlackChange
} from "../src/lib/leadership-workflows/slack-media.ts"

const justin = {
  id: "a8be2531-9c64-4cd6-b1cd-1a12f8465609",
  name: "Justin Cornetta",
  email: "justin@example.test",
  team: "Strategy and Operations"
}
const luke = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Luke Strong",
  email: "luke@example.test",
  team: "Media"
}
const people = [justin, luke]
const now = new Date("2026-11-09T18:00:00Z")
const REQUEST_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"

function mediaInput(extra = {}) {
  return {
    id: REQUEST_ID,
    kind: "media",
    title: "IPN Recruitment 2026-2027",
    media: {
      type: "campaign",
      team: "Strategy and Operations",
      brief: "Launching IPN recruitment for 2026-2027.",
      postedBy: "2026-11-09",
      urgent: true,
      platforms: ["Instagram"],
      formats: ["Story"],
      needsCopyHelp: true,
      destinationUrl: "https://www.intercollegiatepsychedelics.net/join",
      linkPlacement: "Instagram Links",
      ...extra
    }
  }
}

function submitted(extra = {}) {
  return createRequest(mediaInput(extra), justin, now)
}

function save(r, actor, extra) {
  return applyChange(
    r,
    { revision: r.revision, action: "media_save", ...extra },
    actor,
    justin.id,
    people,
    now
  ).record
}

function publication(overrides = {}) {
  return {
    scheduledDate: "",
    assetUrl: "",
    publishedUrl: "",
    postedDate: "",
    ...overrides
  }
}

test("media Slack emoji map covers every media status", () => {
  assert.equal(MEDIA_STATUS_EMOJI.submitted, ":inbox_tray:")
  assert.equal(MEDIA_STATUS_EMOJI.accepted, ":white_check_mark:")
  assert.equal(MEDIA_STATUS_EMOJI.assigned, ":hammer_and_wrench:")
  assert.equal(MEDIA_STATUS_EMOJI.in_production, ":hammer_and_wrench:")
  assert.equal(MEDIA_STATUS_EMOJI.director_review, ":eyes:")
  assert.equal(MEDIA_STATUS_EMOJI.ready_to_post, ":large_green_circle:")
  assert.equal(MEDIA_STATUS_EMOJI.posted, ":tada:")
  assert.equal(MEDIA_STATUS_EMOJI.needs_information, ":raising_hand:")
  assert.equal(MEDIA_STATUS_EMOJI.cancelled, ":no_entry_sign:")
  assert.equal(
    mediaStatusLabel("assigned"),
    ":hammer_and_wrench: Assigned: In Progress"
  )
})

test("jobsFor posts a submission and skips comments, edits, and no-op saves", () => {
  const r = submitted()
  assert.deepEqual(mediaJobsFor(r, "submitted"), [{ target: "slack_media" }])
  assert.deepEqual(mediaJobsFor(r, "comment"), [])
  assert.deepEqual(mediaJobsFor(r, "edit"), [])
  const unchanged = save(r, justin, {
    ownerId: "",
    status: "submitted",
    publication: publication()
  })
  assert.equal(unchanged.status, "submitted")
  const change = detectMediaSlackChange(r, unchanged, "saved")
  assert.equal(shouldNotifyMediaSlack("saved", change), false)
  assert.deepEqual(mediaJobsFor(unchanged, "saved", r), [])
})

test("jobsFor notifies on status, owner, and planned date changes only", () => {
  const r = submitted()
  const accepted = save(r, justin, {
    ownerId: "",
    status: "accepted",
    publication: publication()
  })
  assert.deepEqual(mediaJobsFor(accepted, "saved", r, "Ready for Media"), [
    { target: "slack_media" }
  ])
  const assigned = save(accepted, justin, {
    ownerId: luke.id,
    status: "assigned",
    publication: publication()
  })
  assert.deepEqual(mediaJobsFor(assigned, "saved", accepted), [
    { target: "slack_media" }
  ])
  const scheduled = save(assigned, luke, {
    ownerId: luke.id,
    status: "assigned",
    publication: publication({ scheduledDate: "2026-11-16" })
  })
  assert.deepEqual(mediaJobsFor(scheduled, "saved", assigned), [
    { target: "slack_media" }
  ])
  const assetOnly = save(scheduled, luke, {
    ownerId: luke.id,
    status: "assigned",
    publication: publication({
      scheduledDate: "2026-11-16",
      assetUrl: "https://www.canva.com/design/recruitment/edit"
    })
  })
  assert.deepEqual(mediaJobsFor(assetOnly, "saved", scheduled), [])
})

test("needs information DMs the submitter and broadcasts; owner saves do not DM the owner", () => {
  const r = submitted()
  const asked = save(r, justin, {
    ownerId: "",
    status: "needs_information",
    note: "Please confirm the Instagram link placement.",
    publication: publication()
  })
  assert.deepEqual(
    mediaJobsFor(asked, "saved", r, "Please confirm the Instagram link placement."),
    [
      { target: "slack_media" },
      { target: "slack_dm", recipientId: justin.id }
    ]
  )
  const change = detectMediaSlackChange(
    r,
    asked,
    "saved",
    "Please confirm the Instagram link placement."
  )
  assert.equal(shouldBroadcastMediaReply(change), true)
  const assigned = save(r, justin, {
    ownerId: luke.id,
    status: "assigned",
    publication: publication()
  })
  const jobs = mediaJobsFor(assigned, "saved", r)
  assert.deepEqual(jobs, [{ target: "slack_media" }])
  assert.equal(
    jobs.some((job) => job.recipientId === luke.id),
    false
  )
})

test("published and cancelled replies broadcast; accepted does not", () => {
  assert.equal(
    shouldBroadcastMediaReply({
      event: "saved",
      statusChanged: true,
      previousStatus: "ready_to_post",
      status: "posted",
      ownerChanged: false,
      previousOwnerId: luke.id,
      ownerId: luke.id,
      scheduledDateChanged: false,
      previousScheduledDate: "2026-11-16",
      scheduledDate: "2026-11-16",
      note: "",
      publishedUrl: "https://www.instagram.com/p/example/"
    }),
    true
  )
  assert.equal(
    shouldBroadcastMediaReply({
      event: "saved",
      statusChanged: true,
      previousStatus: "submitted",
      status: "cancelled",
      ownerChanged: false,
      previousOwnerId: "",
      ownerId: "",
      scheduledDateChanged: false,
      previousScheduledDate: "",
      scheduledDate: "",
      note: "",
      publishedUrl: ""
    }),
    true
  )
  assert.equal(
    shouldBroadcastMediaReply({
      event: "saved",
      statusChanged: true,
      previousStatus: "submitted",
      status: "accepted",
      ownerChanged: false,
      previousOwnerId: "",
      ownerId: "",
      scheduledDateChanged: false,
      previousScheduledDate: "",
      scheduledDate: "",
      note: "",
      publishedUrl: ""
    }),
    false
  )
})

test("parent message includes every key field, uses Not set, and tags the media review lead only on submission", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL
  process.env.NEXT_PUBLIC_SITE_URL =
    "https://members.intercollegiatepsychedelics.net"
  try {
    const r = submitted()
    const text = renderMediaParentText(r, { tagDirector: true })
    assert.match(text, /^:triangular_flag_on_post: URGENT\n/)
    assert.match(
      text,
      new RegExp(`^:triangular_flag_on_post: URGENT\\n<@${DIRECTOR_SLACK_ID}>, new media request`, "m")
    )
    assert.match(text, /\*Status:\* :inbox_tray: Submitted/)
    assert.match(text, /\*Owner:\* Not set/)
    assert.match(text, /\*IPN Recruitment 2026-2027\*/)
    assert.match(text, /Campaign · Strategy and Operations/)
    assert.match(text, /From Justin Cornetta/)
    assert.match(text, /:calendar: \*Requested post by:\* Nov 9, 2026/)
    assert.match(text, /:calendar: \*Planned post date:\* Not set/)
    assert.match(text, /\*Platforms:\* Instagram/)
    assert.match(text, /\*Formats:\* Story/)
    assert.match(
      text,
      /:link: \*Link to include:\* https:\/\/www\.intercollegiatepsychedelics\.net\/join/
    )
    assert.match(text, /\*Where:\* Instagram Links/)
    assert.match(text, /Launching IPN recruitment for 2026-2027\./)
    assert.match(
      text,
      new RegExp(
        `Open request: https://members.intercollegiatepsychedelics.net/dashboard/admin/media\\?request=${REQUEST_ID}`
      )
    )
    const message = mediaParentMessage(r, { tagDirector: true })
    assert.equal(message.blocks[1].elements[0].text.text, "Open request")
    const updated = renderMediaParentText(
      {
        ...r,
        status: "assigned",
        media: {
          ...r.media,
          productionOwnerId: luke.id,
          deliverables: [
            {
              id: "publication-" + REQUEST_ID,
              name: r.title,
              platform: "Instagram",
              format: "Story",
              assigneeId: "",
              publisherId: luke.id,
              scheduledDate: "2026-11-16",
              status: "planned",
              assetUrl: "",
              publishedUrl: "",
              postedDate: ""
            }
          ]
        }
      },
      { tagDirector: false, ownerName: "Luke Strong" }
    )
    assert.match(updated, /^:triangular_flag_on_post: URGENT\nMedia request\n/)
    assert.doesNotMatch(updated, new RegExp(`<@${DIRECTOR_SLACK_ID}>`))
    assert.match(updated, /\*Status:\* :hammer_and_wrench: Assigned: In Progress/)
    assert.match(updated, /\*Owner:\* Luke Strong/)
    assert.match(updated, /:calendar: \*Planned post date:\* Nov 16, 2026/)
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
    else process.env.NEXT_PUBLIC_SITE_URL = previous
  }
})

test("blank request fields render as Not set and dates format in UTC", () => {
  const r = createRequest(
    {
      id: randomUUID(),
      kind: "media",
      title: "Untitled idea",
      media: {
        type: "announcement",
        team: "Community",
        brief: "TBD",
        postedBy: "2026-12-01",
        platforms: ["Media to advise"],
        formats: ["Media to advise"],
        needsCopyHelp: true
      }
    },
    justin,
    now
  )
  r.media.brief = ""
  const text = renderMediaParentText(r, { tagDirector: false })
  assert.match(text, /:link: \*Link to include:\* Not set/)
  assert.match(text, /\*Where:\* Not set/)
  assert.match(text, /:calendar: \*Planned post date:\* Not set/)
  assert.match(text, /\nNot set\n/)
  assert.equal(formatMediaDate("2026-11-16"), "Nov 16, 2026")
  assert.equal(formatMediaDate(""), "Not set")
})

test("thread replies mention the submitter, tag a new owner only on assignment, and do not tag the media review lead", () => {
  const submitter = { name: "Justin Cornetta", slackId: "U_JUSTIN" }
  const owner = { name: "Luke Strong", slackId: "U_LUKE" }
  const assigned = detectMediaSlackChange(
    submitted(),
    save(submitted(), justin, {
      ownerId: luke.id,
      status: "assigned",
      publication: publication()
    }),
    "saved"
  )
  const assignedText = renderMediaThreadReply(assigned, { submitter, owner })
  assert.equal(
    assignedText,
    [
      "<@U_JUSTIN>",
      ":hammer_and_wrench: Assigned to <@U_LUKE>",
      ":hammer_and_wrench: Status: :inbox_tray: Submitted → :hammer_and_wrench: Assigned: In Progress"
    ].join("\n")
  )
  assert.doesNotMatch(assignedText, new RegExp(DIRECTOR_SLACK_ID))
  const scheduled = renderMediaThreadReply(
    {
      event: "saved",
      statusChanged: false,
      status: "assigned",
      ownerChanged: false,
      previousOwnerId: luke.id,
      ownerId: luke.id,
      scheduledDateChanged: true,
      previousScheduledDate: "",
      scheduledDate: "2026-11-16",
      note: "",
      publishedUrl: ""
    },
    { submitter, owner }
  )
  assert.equal(
    scheduled,
    "<@U_JUSTIN>\n:calendar: Planned post date set to Nov 16, 2026"
  )
  assert.doesNotMatch(scheduled, /<@U_LUKE>/)
  const published = renderMediaThreadReply(
    {
      event: "saved",
      statusChanged: true,
      previousStatus: "ready_to_post",
      status: "posted",
      ownerChanged: false,
      previousOwnerId: luke.id,
      ownerId: luke.id,
      scheduledDateChanged: false,
      previousScheduledDate: "2026-11-16",
      scheduledDate: "2026-11-16",
      note: "",
      publishedUrl: "https://www.instagram.com/p/example/",
      linkedinUrl: "https://www.linkedin.com/feed/update/urn:li:share:1/"
    },
    { submitter, owner }
  )
  assert.match(
    published,
    /:tada: Status: :large_green_circle: Approved: Ready to Publish → :tada: Published/
  )
  assert.match(published, /:tada: Published: https:\/\/www\.instagram\.com\/p\/example\//)
  assert.match(published, /:tada: LinkedIn: https:\/\/www\.linkedin\.com\//)
  const missing = renderMediaThreadReply(
    {
      event: "saved",
      statusChanged: true,
      previousStatus: "submitted",
      status: "needs_information",
      ownerChanged: false,
      previousOwnerId: "",
      ownerId: "",
      scheduledDateChanged: false,
      previousScheduledDate: "",
      scheduledDate: "",
      note: "Please confirm the Instagram link placement.",
      publishedUrl: ""
    },
    { submitter: { name: "Justin Cornetta" } }
  )
  assert.match(missing, /^Justin Cornetta\n/)
  assert.match(
    missing,
    /:raising_hand: Status: :inbox_tray: Submitted → :raising_hand: Needs information/
  )
  assert.match(missing, /Please confirm the Instagram link placement\./)
  assert.equal(shouldUpdateMediaParent(assigned), true)
})

test("withMediaSlackChange stores a snapshot only when Slack should post", () => {
  const r = submitted()
  const accepted = save(r, justin, {
    ownerId: "",
    status: "accepted",
    publication: publication()
  })
  const stored = withMediaSlackChange(accepted, "saved", r)
  assert.equal(stored.slackChange?.statusChanged, true)
  assert.equal(stored.slackChange?.previousStatus, "submitted")
  assert.equal(stored.slackChange?.status, "accepted")
  const noop = withMediaSlackChange(
    save(r, justin, {
      ownerId: "",
      status: "submitted",
      publication: publication()
    }),
    "saved",
    r
  )
  assert.equal(noop.slackChange, undefined)
})

test("parent message lists separate event fields before the event description", () => {
  const r = submitted()
  r.media.type = "event"
  r.media.brief = "Monthly office hours"
  r.media.eventFields = {
    name: "IPN Member Office Hours",
    kind: "Office hours",
    time: "Thu, Dec 3 at 7:00 PM EST",
    leader: "IPN directors",
    howTo: "Online · Zoom"
  }
  const text = renderMediaParentText(r)
  assert.match(text, /\*Event name:\* IPN Member Office Hours\n\*Kind of event:\* Office hours\n\*Date and time:\* Thu, Dec 3 at 7:00 PM EST/)
  assert.match(text, /\*How to join:\* Online · Zoom\n\nMonthly office hours/)
})

test("long event fields stay within the brief's Slack text budget", () => {
  const r = submitted()
  r.media.type = "event"
  r.media.brief = "b".repeat(5000)
  r.media.eventFields = {
    name: "n".repeat(300),
    kind: "k".repeat(150),
    time: "t".repeat(300),
    leader: "l".repeat(1000),
    howTo: "h".repeat(2000)
  }
  const body = mediaParentMessage(r).blocks[0].text.text
  const plain = mediaParentMessage({ ...r, media: { ...r.media, eventFields: undefined } }).blocks[0].text.text
  assert.ok(body.length <= plain.length + 60, `${body.length} vs ${plain.length}`)
  assert.match(body, /\*Speaker or host:\* l{199}…\n/)
})

function edit(r, actor, mediaChanges, title = r.title) {
  return applyChange(
    r,
    { revision: r.revision, action: "edit", title, media: { ...r.media, ...mediaChanges } },
    actor,
    justin.id,
    people,
    now
  ).record
}

test("edits to an existing request post a clear thread reply and refresh the parent", () => {
  let r = save(submitted(), justin, { ownerId: luke.id, status: "assigned", publication: publication() })
  const previous = r
  const edited = edit(r, justin, {
    needsCopyHelp: false,
    caption: "Join IPN this fall!\n\nApply by Dec 1: link in bio.",
    postedBy: "2026-12-01",
    platforms: ["Instagram", "LinkedIn"]
  })
  const tagged = withMediaSlackChange(edited, "edit", previous, "", "Justin Cornetta")
  const change = tagged.slackChange
  assert.ok(change, "edit should notify Slack")
  assert.deepEqual(change.edits.map((e) => e.label), ["Requested post by", "Platforms", "Copywriting", "Caption"])
  assert.equal(shouldUpdateMediaParent(change), true)
  assert.deepEqual(mediaJobsFor(tagged, "edit", previous), [{ target: "slack_media" }])
  const reply = renderMediaThreadReply(change, {
    submitter: { name: "Justin Cornetta", slackId: "UJUSTIN" },
    owner: { name: "Luke Strong", slackId: "ULUKE" }
  })
  assert.equal(
    reply,
    [
      "<@UJUSTIN> <@ULUKE>",
      ":pencil2: *Request edited by Justin Cornetta*",
      "• *Requested post by*: ~Nov 9, 2026~ → Dec 1, 2026",
      "• *Platforms*: ~Instagram~ → Instagram, LinkedIn",
      "• *Copywriting*: ~Media team drafts~ → Requester writes",
      "• *Caption* updated:",
      "> Join IPN this fall!\n>\n> Apply by Dec 1: link in bio.",
      `${MEDIA_STATUS_EMOJI.director_review} Status: ${mediaStatusLabel("assigned")} → ${mediaStatusLabel("director_review")}`,
      `<@UJUSTIN>, please check the draft against your request. <@${DIRECTOR_SLACK_ID}>, please check it against the brand guidelines.`,
      "Reply in this thread with any suggestions or changes."
    ].join("\n")
  )
})

test("saving an edit without changes and adding comments stay out of Slack", () => {
  const r = save(submitted(), justin, { ownerId: luke.id, status: "assigned", publication: publication() })
  const same = edit(r, justin, {})
  const unchanged = withMediaSlackChange(same, "edit", r, "", "Justin Cornetta")
  assert.equal(same.status, "assigned")
  assert.equal(unchanged.slackChange, undefined)
  const submittedOnly = submitted()
  const noop = withMediaSlackChange(edit(submittedOnly, justin, {}), "edit", submittedOnly, "", "Justin Cornetta")
  assert.equal(noop.slackChange, undefined)
  assert.deepEqual(mediaJobsFor(noop, "edit", submittedOnly), [])
  assert.deepEqual(mediaJobsFor(r, "comment", r), [])
})

test("long edited text is trimmed and cleared fields say removed", () => {
  const r = submitted({ additionalDetails: "Old notes" })
  const edited = edit(r, justin, { brief: "x".repeat(4000), additionalDetails: "" })
  const change = withMediaSlackChange(edited, "edit", r, "", "Justin Cornetta").slackChange
  const reply = renderMediaThreadReply(change, { submitter: { name: "Justin Cornetta" } })
  assert.match(reply, /• \*Brief\* updated:\n> x{1499}…/)
  assert.match(reply, /• \*Additional details\*: _removed_/)
  assert.doesNotMatch(reply, /Luke/)
})

test("a draft sent for review shares its link and asks both reviewers to check it", () => {
  const r = submitted({ reference: "https://www.instagram.com/p/example/ same layout" })
  const reviewed = applyChange(r, {
    action: "media_save", revision: r.revision, ownerId: luke.id, status: "director_review",
    publication: { scheduledDate: "", assetUrl: "https://canva.link/example", publishedUrl: "", postedDate: "" }
  }, luke, justin.id, people, now).record
  const change = detectMediaSlackChange(r, reviewed, "saved")
  const message = mediaThreadReplyMessage(change, { submitter: { name: justin.name, slackId: "U061Z7YC3DX" } })
  assert.match(message.text, /Draft: https:\/\/canva\.link\/example/)
  assert.match(message.text, /<@U061Z7YC3DX>, please check the draft against your request/)
  assert.ok(message.text.includes(`<@${DIRECTOR_SLACK_ID}>, please check it against the brand guidelines`))
  assert.equal(message.unfurl_links, true)
  // The link is posted once, not on every later save.
  assert.equal(detectMediaSlackChange(reviewed, reviewed, "saved").assetUrl, undefined)
  assert.match(message.text, /Reply in this thread with any suggestions or changes\./)
  const plain = { ...change, assetUrl: undefined }
  assert.equal(mediaThreadReplyMessage(plain).unfurl_links, false)
})

test("a replaced draft asks both reviewers again without a status change", () => {
  const start = submitted()
  const review = (r, assetUrl) => save(r, luke, {
    ownerId: luke.id, status: "director_review", publication: publication({ assetUrl })
  })
  const first = review(start, "https://canva.link/one")
  const second = review(first, "https://canva.link/two")
  const change = withMediaSlackChange(second, "saved", first).slackChange
  assert.equal(change.statusChanged, false)
  const text = renderMediaThreadReply(change, { submitter: { name: justin.name, slackId: "U_JUSTIN" } })
  assert.match(text, /Draft: https:\/\/canva\.link\/two/)
  assert.ok(text.includes("<@U_JUSTIN>, please check") && text.includes(`<@${DIRECTOR_SLACK_ID}>, please check`))
})

test("portal suggestions made during review reach the Slack thread and tag the owner", () => {
  const start = submitted()
  const r = save(start, luke, { ownerId: luke.id, status: "director_review", publication: publication() })
  const people = { submitter: { name: justin.name, slackId: "U_JUSTIN" }, owner: { name: luke.name, slackId: "U_LUKE" } }
  const comment = withMediaSlackChange(r, "comment", r, "Use the 2027 logo <please>\nBigger date", justin.name)
  assert.deepEqual(mediaJobsFor(comment, "comment", r), [{ target: "slack_media" }])
  const text = renderMediaThreadReply(comment.slackChange, people)
  assert.equal(text, "<@U_JUSTIN> <@U_LUKE>\n:speech_balloon: *Review note from Justin Cornetta*\n> Use the 2027 logo &lt;please&gt;\n> Bigger date")
  const back = save(r, justin, { ownerId: luke.id, status: "assigned", publication: publication() })
  const returned = withMediaSlackChange(back, "saved", r, "Swap the photo", justin.name).slackChange
  assert.match(renderMediaThreadReply(returned, people), /> Swap the photo/)
  assert.doesNotMatch(renderMediaThreadReply(returned, people), /please check/)
  // Outside review, comments stay in the portal.
  assert.deepEqual(mediaJobsFor(withMediaSlackChange(start, "comment", start, "Hi", justin.name), "comment", start), [])
})

test("optional questions are stored only when answered and can be cleared", () => {
  assert.equal("reference" in submitted().media, false)
  const r = submitted({ partners: " Tag @example ", featured: "Sam: asked" })
  assert.equal(r.media.partners, "Tag @example")
  const next = applyChange(r, {
    action: "edit", revision: r.revision, title: r.title, media: { ...r.media, partners: "" }
  }, justin, justin.id, people, now).record
  assert.equal(next.media.partners, undefined)
  assert.equal(next.media.featured, "Sam: asked")
  assert.match(renderMediaThreadReply(detectMediaSlackChange(r, next, "edit")), /Partners to tag or credit\*: _removed_/)
})
