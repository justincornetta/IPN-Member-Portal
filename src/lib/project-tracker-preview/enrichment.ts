/*
  Sample values for fields that are still blank in Notion, so every view can be
  tested. Nothing here overrides a value that Notion already has, and the UI
  marks these values as sample data. Where possible the wording follows facts in
  the real project and task descriptions.
*/
import type { DirectorNotes, ProjectFields, TaskFields } from "./types.ts"

export const PROJECT = {
  connectIntegration: "43f9c4a2baaa812ca577c277f9fa8b9d",
  sponsorships: "43f9c4a2baaa814381ccf146376c04d7",
  mobileApp: "43e9c4a2baaa810382baee05a3ab0eb6",
  spotlights: "43e9c4a2baaa81208519cd36ce7e815e",
  emailConversion: "43e9c4a2baaa812f8c34c3f52ceb3911",
  openSource: "43e9c4a2baaa813abd68c1e2f2d6ee35",
  mediaAutomations: "43e9c4a2baaa814dbbc9eb1b1fedd1b1",
  ipnConnect: "43e9c4a2baaa8153b4d2c6430d261492",
  bulletin: "43e9c4a2baaa81c7ad5cfbba3386f4a2",
  pxInAction: "43e9c4a2baaa81eb8780ccb21c41ff50",
  businessModel: "43d9c4a2baaa818aa05dfb458cf507ba",
  recruitment: "43d9c4a2baaa81a18a54c20e2ab9bc07",
  surveys: "43d9c4a2baaa81a9894afdb2c8861fec",
  governance: "43d9c4a2baaa81b0a22ada6ff292f4fc",
  advisors: "43d9c4a2baaa81f3a17dd3f5f9abb968",
  form1023: "3f99c4a2baaa8166a785c15ba99b200c",
  labsRecordings: "3e49c4a2baaa81b68537f1902463c776",
  chapters: "3e49c4a2baaa8157ac26ed54e20220f2",
  redesignPortal: "3559c4a2baaa8108abadccfc2d890254",
  redesignWebsite: "3559c4a2baaa8109a3d7ef5443c0db9b",
  membershipData: "3559c4a2baaa81729839e60481c5d119",
  welcomeEmail: "3559c4a2baaa81ef9829e1544017a593",
  brand: "80a03ee8bafb4967be8a6a1751ee25a5",
  fundraising: "d23b2c6968e94d498df9c3a0c1804ca9",
  memberExperience: "f2405deed24846f79b8f9ad0c483611a",
} as const

export const PERSON = {
  justin: "43d9c4a2baaa81b69076ff8b795753f1",
  joseph: "43d9c4a2baaa81d4a475f7da63cc89a4",
  shyam: "43d9c4a2baaa81998fa2f724ff63bffe",
  logan: "43d9c4a2baaa81e4baecc85305ab62f8",
  kat: "43d9c4a2baaa81f4b7f3dabb77a4285f",
  victor: "43d9c4a2baaa81e08a84f5d34a36d97b",
  aishwarya: "43d9c4a2baaa81e0950de895760c19b2",
  casey: "43d9c4a2baaa8113a90bee4075ffedc8",
  tristan: "43d9c4a2baaa8177944cd8d10e403400",
} as const

export const TASK = {
  joeEmail: "43f9c4a2baaa810e8a4fd5f1e321b957",
  alumniStories: "43f9c4a2baaa8112a51ec1ada121d396",
  podcastDate: "43f9c4a2baaa8117a7efe87760bd9161",
  mapsCanada: "43f9c4a2baaa8148b8b3d12c1ba847d6",
  mapsGold: "43f9c4a2baaa816383b6d8d1a83beaa2",
  officialPartners: "43f9c4a2baaa816d8231fdfdb2a6598d",
  joeTestimonial: "43f9c4a2baaa81a1b12eedf2606a8a98",
  joeProspectus: "43f9c4a2baaa81d4acf7e4125c222456",
  joePromo: "43f9c4a2baaa81eb8161dcf6d0ae5e3c",
  testimonialsCalendar: "43f9c4a2baaa81f6bb6bc48ff9b60672",
  growthRecs: "43f9c4a2baaa81ac993fe7e6cd99b2f1",
  deckReview: "43f9c4a2baaa8191ad0fc503b904541f",
  crmTracking: "43f9c4a2baaa810088fcdc294d17823c",
  chapterBrief: "43e9c4a2baaa81f1bdbfd2412120cc4f",
  connectBranding: "43e9c4a2baaa815b9436fa2cdfaaa8eb",
  finalizeBrand: "43e9c4a2baaa81f8afb2fb33fb77fe12",
  whyIpn: "43d9c4a2baaa817f8030e0d436b7791a",
  mediaRequests: "4239c4a2baaa813abf64eff585dce9fb",
} as const

type SampleProject = Partial<Pick<ProjectFields, "health" | "priority" | "platform" | "flag" | "startDate" | "originalTargetDate" | "targetDate">>

export const PROJECT_SAMPLES: Record<string, SampleProject> = {
  [PROJECT.connectIntegration]: { health: "Yellow", flag: "Dependency", startDate: "2027-01-19", originalTargetDate: "2027-03-12", targetDate: "2027-04-02" },
  [PROJECT.sponsorships]: { health: "Green", priority: "High", platform: "Website", flag: "Dependency", startDate: "2026-11-02", originalTargetDate: "2027-02-26", targetDate: "2027-02-26" },
  [PROJECT.mobileApp]: { originalTargetDate: "2027-05-28", targetDate: "2027-05-28" },
  [PROJECT.spotlights]: { flag: "Dependency" },
  [PROJECT.emailConversion]: { health: "Green", startDate: "2027-01-11", originalTargetDate: "2027-02-12", targetDate: "2027-02-12" },
  [PROJECT.mediaAutomations]: { health: "Yellow", priority: "Low", flag: "Dependency", originalTargetDate: "2027-03-05", targetDate: "2027-03-26" },
  [PROJECT.ipnConnect]: { health: "Yellow", priority: "High", flag: "Decision Needed", startDate: "2026-11-16", originalTargetDate: "2027-02-19", targetDate: "2027-03-12" },
  [PROJECT.bulletin]: { health: "Green", originalTargetDate: "2027-02-19", targetDate: "2027-02-19" },
  [PROJECT.pxInAction]: { health: "Green", priority: "Medium", flag: "Decision Needed", startDate: "2027-02-01", originalTargetDate: "2027-06-25", targetDate: "2027-06-25" },
  [PROJECT.businessModel]: { health: "Yellow", flag: "Decision Needed", startDate: "2026-11-09", originalTargetDate: "2027-01-29", targetDate: "2027-02-19" },
  [PROJECT.recruitment]: { health: "Green", priority: "High", platform: "Internal Systems", startDate: "2026-09-08", originalTargetDate: "2027-01-22", targetDate: "2027-01-22" },
  [PROJECT.surveys]: { health: "Green", priority: "Medium", platform: "Member Portal", originalTargetDate: "2027-03-19", targetDate: "2027-03-19" },
  [PROJECT.governance]: { health: "Green", startDate: "2026-12-01", originalTargetDate: "2027-01-15", targetDate: "2027-01-15" },
  [PROJECT.advisors]: { health: "Yellow", flag: "Decision Needed", startDate: "2026-10-05", originalTargetDate: "2026-12-18", targetDate: "2027-01-29" },
  [PROJECT.form1023]: { health: "Yellow", platform: "Internal Systems", flag: "Escalation", originalTargetDate: "2027-01-29", targetDate: "2027-02-26" },
  [PROJECT.labsRecordings]: { health: "Yellow", priority: "Medium", flag: "Decision Needed", originalTargetDate: "2027-02-05", targetDate: "2027-02-26" },
  [PROJECT.chapters]: { health: "Yellow", priority: "High", flag: "Dependency", startDate: "2026-11-30", originalTargetDate: "2027-01-29", targetDate: "2027-02-12" },
  [PROJECT.redesignPortal]: { health: "Yellow", startDate: "2027-01-19", originalTargetDate: "2027-02-12", targetDate: "2027-02-26" },
  [PROJECT.redesignWebsite]: { health: "Red", originalTargetDate: "2027-02-26", targetDate: "2027-04-09" },
  [PROJECT.membershipData]: { health: "Green", platform: "Member Portal" },
  [PROJECT.welcomeEmail]: { health: "Green", startDate: "2026-12-14", originalTargetDate: "2027-01-15", targetDate: "2027-01-15" },
  [PROJECT.brand]: { health: "Yellow", priority: "High", startDate: "2026-11-23", originalTargetDate: "2027-01-15", targetDate: "2027-01-29" },
  [PROJECT.memberExperience]: { health: "Green", platform: "Member Portal" },
}

type SampleTask = Partial<Pick<TaskFields, "priority" | "dueDate" | "effort">>

export const TASK_SAMPLES: Record<string, SampleTask> = {
  [TASK.joeEmail]: { priority: "High", dueDate: "2026-12-29", effort: "Small" },
  [TASK.alumniStories]: { priority: "Medium", dueDate: "2027-01-15", effort: "Medium" },
  [TASK.podcastDate]: { priority: "High", dueDate: "2027-01-08", effort: "Small" },
  [TASK.mapsCanada]: { priority: "Medium", dueDate: "2027-01-06", effort: "Small" },
  [TASK.mapsGold]: { priority: "High", dueDate: "2027-01-05", effort: "Small" },
  [TASK.officialPartners]: { priority: "Low", dueDate: "2027-01-22", effort: "Small" },
  [TASK.joeTestimonial]: { priority: "Medium", dueDate: "2027-01-29", effort: "Medium" },
  [TASK.joeProspectus]: { priority: "High", dueDate: "2026-12-30", effort: "Small" },
  [TASK.joePromo]: { dueDate: "2027-01-20", effort: "Medium" },
  [TASK.testimonialsCalendar]: { priority: "Low", effort: "Small" },
  [TASK.growthRecs]: { priority: "High", dueDate: "2027-01-13", effort: "Large" },
  [TASK.deckReview]: { priority: "High", dueDate: "2026-12-30", effort: "Medium" },
  [TASK.crmTracking]: { dueDate: "2027-01-19", effort: "Large" },
  [TASK.chapterBrief]: { priority: "High", dueDate: "2027-01-13", effort: "Large" },
  [TASK.connectBranding]: { dueDate: "2027-01-20", effort: "Medium" },
  [TASK.finalizeBrand]: { dueDate: "2027-01-29", effort: "Large" },
  [TASK.whyIpn]: { priority: "Medium", effort: "Medium" },
}

/*
  Extra project links. Each one is already named in the task's own title,
  description, or older Notion project field.
*/
export const TASK_PROJECT_LINKS: Record<string, string[]> = {
  [TASK.finalizeBrand]: [PROJECT.redesignPortal, PROJECT.redesignWebsite],
  [TASK.connectBranding]: [PROJECT.redesignWebsite],
  [TASK.mediaRequests]: [PROJECT.fundraising],
  [TASK.chapterBrief]: [PROJECT.chapters],
}

export const UPDATE_SAMPLES: Record<string, { at: string; authorId: string | null; text: string }[]> = {
  [PROJECT.connectIntegration]: [
    { at: "2026-12-16T18:10:00Z", authorId: PERSON.justin, text: "Integration scope drafted for the portal side." },
    { at: "2026-12-21T16:25:00Z", authorId: PERSON.justin, text: "Waiting for V1 matching requirements from IPN Connect." },
  ],
  [PROJECT.sponsorships]: [
    { at: "2026-12-16T21:05:00Z", authorId: PERSON.justin, text: "Tier wording is live and the deck is shared for review." },
    { at: "2026-12-17T19:40:00Z", authorId: PERSON.logan, text: "Reviewed the 2027 sponsorship deck." },
    { at: "2026-12-22T20:15:00Z", authorId: PERSON.justin, text: "Deck is live. Partner follow-ups are out before the holidays." },
  ],
  [PROJECT.emailConversion]: [{ at: "2026-12-18T17:30:00Z", authorId: PERSON.aishwarya, text: "Subscriber audit is scoped. Segment list is next." }],
  [PROJECT.mediaAutomations]: [{ at: "2026-12-15T15:00:00Z", authorId: PERSON.justin, text: "Waiting for workflow requirements from Media." }],
  [PROJECT.ipnConnect]: [
    { at: "2026-12-09T22:00:00Z", authorId: PERSON.shyam, text: "Three career programs are now scoped as one." },
    { at: "2026-12-21T19:20:00Z", authorId: PERSON.shyam, text: "Program branding needs a BoD decision before design starts." },
  ],
  [PROJECT.bulletin]: [{ at: "2026-12-19T16:45:00Z", authorId: PERSON.justin, text: "V1 scope drafted: portal tab, intake form, and triage steps." }],
  [PROJECT.pxInAction]: [{ at: "2026-12-14T18:30:00Z", authorId: PERSON.logan, text: "Program outline drafted for speakers and alumni." }],
  [PROJECT.businessModel]: [
    { at: "2026-12-11T17:10:00Z", authorId: PERSON.justin, text: "Shortlisted three possible paid offerings." },
    { at: "2026-12-21T15:50:00Z", authorId: PERSON.justin, text: "Why IPN page copy is in its second draft." },
  ],
  [PROJECT.recruitment]: [{ at: "2026-12-18T14:20:00Z", authorId: PERSON.justin, text: "Leadership roster is confirmed for the new year." }],
  [PROJECT.surveys]: [{ at: "2026-12-15T18:40:00Z", authorId: PERSON.aishwarya, text: "Drafting the one-month survey first." }],
  [PROJECT.governance]: [
    { at: "2026-12-09T23:10:00Z", authorId: PERSON.justin, text: "Directors agreed on one shared set of project statuses." },
    { at: "2026-12-22T22:30:00Z", authorId: PERSON.justin, text: "Project Hub is set up in Notion. Tracker prototype is next." },
  ],
  [PROJECT.advisors]: [
    { at: "2026-12-04T17:00:00Z", authorId: PERSON.victor, text: "Candidate list drafted." },
    { at: "2026-12-18T18:15:00Z", authorId: PERSON.victor, text: "Invites moved to January so the BoD can approve the list." },
  ],
  [PROJECT.form1023]: [
    { at: "2026-12-03T20:00:00Z", authorId: PERSON.justin, text: "IRS approval arrived by Letter 947." },
    { at: "2026-12-17T16:35:00Z", authorId: PERSON.justin, text: "Account move from the fiscal sponsor needs director signatures." },
  ],
  [PROJECT.labsRecordings]: [{ at: "2026-12-15T19:00:00Z", authorId: PERSON.shyam, text: "Waiting for a speaker release policy before any upload." }],
  [PROJECT.chapters]: [
    { at: "2026-12-14T17:25:00Z", authorId: PERSON.joseph, text: "NPSA is the first partnership to scope." },
    { at: "2026-12-22T21:40:00Z", authorId: PERSON.joseph, text: "First draft of the project brief is ready for comments." },
  ],
  [PROJECT.welcomeEmail]: [{ at: "2026-12-17T15:10:00Z", authorId: PERSON.aishwarya, text: "Confirming the sending system, copy, and main button." }],
  [PROJECT.brand]: [{ at: "2026-12-18T20:05:00Z", authorId: PERSON.kat, text: "Color and type direction in progress. Two redesigns are waiting on this." }],
}

export const DIRECTOR_NOTES: Record<string, DirectorNotes> = {
  [PROJECT.connectIntegration]: {
    risks: [{ risk: "Matching requirements arrive late and push the build into spring.", mitigation: "Build sign-in and profile links first. They do not need matching rules." }],
    dependsOn: [{ projectId: PROJECT.ipnConnect, need: "Final V1 requirements for opportunity matching", neededBy: "2027-01-29" }],
    supportAsks: ["One IPN Connect contact who can answer build questions each week."],
  },
  [PROJECT.sponsorships]: {
    accomplishments: ["PsychedelX 2027 sponsorship prospectus is live on the public site.", "Sponsorship tiers defined with outside feedback."],
    risks: [{ risk: "Partner replies slow down over the holidays.", mitigation: "Second follow-ups are scheduled for the first two weeks of January." }],
    metrics: [{ label: "Participant profiles ready for sponsor stories", target: "118", current: "74" }],
    supportAsks: ["Warm introductions to past PsychedelX sponsors."],
    dependsOn: [{ projectId: PROJECT.pxInAction, need: "Alumni speakers who can appear in sponsor stories", neededBy: "2027-01-22" }],
  },
  [PROJECT.spotlights]: {
    dependsOn: [{ projectId: PROJECT.brand, need: "Approved templates for spotlight posts", neededBy: "2027-02-05" }],
  },
  [PROJECT.emailConversion]: {
    metrics: [{ label: "Unregistered subscribers who join the portal", target: "20%", current: "Not started" }],
  },
  [PROJECT.mediaAutomations]: {
    supportAsks: ["A one-hour session with Media to write down requirements."],
    dependsOn: [{ team: "Media", need: "Workflow requirements from the Director of Media", neededBy: "2027-01-22" }],
  },
  [PROJECT.ipnConnect]: {
    accomplishments: ["Find Your Pathway, the Career Seminar Series, and the Opportunity Matching Portal are scoped as one program."],
    risks: [
      { risk: "Branding stays open and holds up both the program launch and the website redesign.", mitigation: "Bring two naming options to the January director meeting." },
      { risk: "Opportunity listings go out of date.", mitigation: "Give every listing an end date and a named reviewer." },
    ],
    metrics: [
      { label: "Members matched with an opportunity", target: "25 in the first quarter", current: "Not launched" },
      { label: "Active opportunity listings at launch", target: "15", current: "Not started" },
    ],
    supportAsks: ["Regular hours from a Systems & Automation Coordinator for the build."],
    boardDecisions: [{ question: "Approve one program brand for Find Your Pathway, career resources, and opportunity matching.", neededBy: "2027-01-20" }],
    dependsOn: [{ projectId: PROJECT.redesignPortal, need: "New portal navigation with room for a matching tab", neededBy: "2027-02-19" }],
  },
  [PROJECT.pxInAction]: {
    accomplishments: ["Program outline drafted for conference speakers and alumni."],
    risks: [{ risk: "Alumni lose momentum between the conference and the program start.", mitigation: "Invite speakers to a short check-in within two weeks of the conference." }],
    metrics: [
      { label: "Alumni enrolled in the first group", target: "12", current: "Not open" },
      { label: "Alumni who publish or present again", target: "6", current: "Not open" },
    ],
    supportAsks: ["Two science communication mentors from any team."],
    boardDecisions: [{ question: "Confirm whether the first group starts in summer or fall 2027.", neededBy: "2027-02-10" }],
    dependsOn: [{ projectId: PROJECT.brand, need: "PsychedelX brand rules for program materials", neededBy: "2027-02-12" }],
  },
  [PROJECT.businessModel]: {
    risks: [{ risk: "Trying several offerings at once spreads a small team thin.", mitigation: "Test one offering for 90 days before adding another." }],
    supportAsks: ["Two directors to read the Why IPN page draft."],
    boardDecisions: [{ question: "Choose the first paid offering to test in 2027.", neededBy: "2027-01-27" }],
  },
  [PROJECT.recruitment]: {
    accomplishments: ["27 active leaders are on the roster across 5 teams."],
    metrics: [{ label: "New leaders fully set up within two weeks", target: "100%", current: "Not tracked yet" }],
  },
  [PROJECT.surveys]: {
    metrics: [{ label: "One-month survey response rate", target: "30%", current: "Not started" }],
  },
  [PROJECT.governance]: {
    accomplishments: ["Directors agreed on one shared set of project statuses."],
    metrics: [{ label: "Active projects with an update in the last 14 days", target: "100%", current: "Tracking starts at launch" }],
    supportAsks: ["Every owner posts one short update a week."],
  },
  [PROJECT.advisors]: {
    risks: [{ risk: "Year-end schedules delay replies from candidates.", mitigation: "Send invites in January with a two-week reply date." }],
    boardDecisions: [{ question: "Approve the Board of Advisors invite list.", neededBy: "2027-01-13" }],
    supportAsks: ["Names of advisors each director already knows."],
  },
  [PROJECT.form1023]: {
    accomplishments: ["IRS approved 501(c)(3) status by Letter 947 on Dec 3, 2026."],
    risks: [{ risk: "Payments pause while accounts move from the fiscal sponsor.", mitigation: "Keep both accounts open until every recurring payment has moved." }],
    boardDecisions: [{ question: "Name the two directors who will sign for the new accounts.", neededBy: "2027-01-13" }],
  },
  [PROJECT.labsRecordings]: {
    accomplishments: ["Publishing path agreed: YouTube first, then the Member Portal."],
    risks: [
      { risk: "Some past speakers have not agreed to public release.", mitigation: "Publish only recordings with written consent." },
      { risk: "Editing takes longer than planned.", mitigation: "Start with light trims and no added graphics." },
    ],
    metrics: [
      { label: "Seminar recordings published", target: "10", current: "0" },
      { label: "Recordings with written speaker consent", target: "10", current: "Not started" },
    ],
    supportAsks: ["A volunteer who can trim video for about three hours a week."],
    boardDecisions: [{ question: "Approve a speaker release policy for public recordings.", neededBy: "2027-01-20" }],
    dependsOn: [{ projectId: PROJECT.redesignPortal, need: "New resources layout for the recordings page", neededBy: "2027-02-12" }],
  },
  [PROJECT.chapters]: {
    accomplishments: ["First project brief drafted, with NPSA as the lead partnership."],
    risks: [
      { risk: "Chapters expect support before a point person is named.", mitigation: "Share one contact and a reply time in the first message." },
      { risk: "Partnership terms differ from chapter to chapter.", mitigation: "Use one standard agreement with a short list of options." },
    ],
    metrics: [
      { label: "University chapters partnered", target: "8 by June 2027", current: "1 in discussion" },
      { label: "Chapter leaders in the Member Portal", target: "16", current: "Not tracked yet" },
    ],
    supportAsks: ["Introductions to student leaders at your own university."],
    boardDecisions: [{ question: "Approve the terms of the NPSA partnership.", neededBy: "2027-02-03" }],
    dependsOn: [{ projectId: PROJECT.bulletin, need: "Bulletin tab for chapter announcements", neededBy: "2027-02-12" }],
  },
  [PROJECT.redesignPortal]: {
    risks: [{ risk: "Two other task forces are planning around the new layout.", mitigation: "Share the navigation plan before visual design starts." }],
    dependsOn: [{ projectId: PROJECT.brand, need: "Final color, type, and logo rules", neededBy: "2027-01-29" }],
  },
  [PROJECT.redesignWebsite]: {
    risks: [{ risk: "Work cannot start until two branding decisions land.", mitigation: "Finish the page list and copy while design waits." }],
    dependsOn: [
      { projectId: PROJECT.brand, need: "Final color, type, and logo rules", neededBy: "2027-01-29" },
      { projectId: PROJECT.ipnConnect, need: "Approved IPN Connect program branding", neededBy: "2027-01-20" },
    ],
  },
  [PROJECT.membershipData]: { accomplishments: ["Membership information now lives in one place, Supabase."] },
  [PROJECT.memberExperience]: { accomplishments: ["Member Experience Revamp closed after the April 2026 workshop plan was handed to its follow-on projects."] },
  [PROJECT.brand]: {
    risks: [{ risk: "Four sub-brands make sign-off slow.", mitigation: "Approve the main IPN rules first so both redesigns can start." }],
    supportAsks: ["One reviewer from each task force for a single feedback round."],
  },
}
