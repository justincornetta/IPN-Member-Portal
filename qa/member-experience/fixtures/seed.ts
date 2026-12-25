/* eslint-disable @typescript-eslint/no-explicit-any -- Fictional sample data for the local member-experience preview only. */
// Every person, event and conference here is fictional. Dates are relative to
// "now" so the preview always has an event tomorrow, one next week, and so on.

type Row = Record<string, any>

const HOUR = 3_600_000
const DAY = 24 * HOUR

function uuid(group: string, n: number) {
  return `00000000-0000-4000-8000-${group}${n.toString(16).padStart(12 - group.length, "0")}`
}

/** A wall-clock time `days` from today at `hour`:`minute` America/New_York (approximated as UTC-5). */
function at(days: number, hour: number, minute = 0) {
  const base = new Date()
  const date = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days, hour + 5, minute))
  return date.toISOString()
}

function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * HOUR)
  date.setUTCMinutes(0, 0, 0)
  return date.toISOString()
}

function dateOnly(days: number) {
  return new Date(Date.now() + days * DAY).toISOString().slice(0, 10)
}

export const QA_USERS = {
  newMember: {
    id: uuid("a", 1),
    email: "maya.chen@example.test",
    first_name: "Maya",
    last_name: "Chen",
  },
  activeMember: {
    id: uuid("a", 2),
    email: "jordan.rivera@example.test",
    first_name: "Jordan",
    last_name: "Rivera",
  },
} as const

const CITIES: Array<[string, string, string, number, number]> = [
  ["New York", "New York", "United States", 40.7128, -74.006],
  ["Boston", "Massachusetts", "United States", 42.3601, -71.0589],
  ["San Francisco", "California", "United States", 37.7749, -122.4194],
  ["Austin", "Texas", "United States", 30.2672, -97.7431],
  ["Denver", "Colorado", "United States", 39.7392, -104.9903],
  ["Chicago", "Illinois", "United States", 41.8781, -87.6298],
  ["Toronto", "Ontario", "Canada", 43.6532, -79.3832],
  ["London", "England", "United Kingdom", 51.5072, -0.1276],
  ["Portland", "Oregon", "United States", 45.5152, -122.6784],
  ["Ann Arbor", "Michigan", "United States", 42.2808, -83.743],
  ["Baltimore", "Maryland", "United States", 39.2904, -76.6122],
  ["Los Angeles", "California", "United States", 34.0522, -118.2437],
  ["Amsterdam", "North Holland", "Netherlands", 52.3676, 4.9041],
  ["Seattle", "Washington", "United States", 47.6062, -122.3321],
]

type MemberSeed = {
  first: string
  last: string
  persona: string
  school?: string
  affiliation?: string
  field: string
  interests: string[]
  bio: string
  role: string
  avatar?: number
  city: number
  linkedin?: boolean
  admin_role?: string
  team?: string
}

const MEMBERS: MemberSeed[] = [
  { first: "Priya", last: "Natarajan", persona: "Graduate student (Master's or PhD)", school: "Johns Hopkins University", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Neuroscience", "Clinical Trials", "Depression"], bio: "PhD candidate studying how psilocybin reshapes default-mode network connectivity.", role: "Studying psilocybin and brain networks", avatar: 1, city: 10, linkedin: true, admin_role: "Director of Research", team: "Research" },
  { first: "Marcus", last: "Bell", persona: "Professional in psychedelics", affiliation: "Lumen Integration Collective", field: "Health & Medicine", interests: ["Integration Coaching", "Facilitation", "PTSD"], bio: "Integration coach supporting veterans after ketamine-assisted therapy.", role: "Integration coach for veterans", avatar: 2, city: 4, linkedin: true },
  { first: "Sofia", last: "Alvarez", persona: "Undergraduate student", school: "University of Michigan", field: "Social Sciences", interests: ["Drug Policy Reform", "Advocacy", "Harm Reduction"], bio: "Founded our campus chapter. Interested in state-level psychedelic policy.", role: "Campus chapter founder", avatar: 3, city: 9, linkedin: true, team: "Chapters" },
  { first: "Ethan", last: "Okafor", persona: "Professional degree student (MD, JD, MBA, etc.)", school: "Harvard Medical School", field: "Health & Medicine", interests: ["Psychiatry", "MDMA", "PTSD"], bio: "Third-year medical student hoping to match into psychiatry.", role: "Medical student, future psychiatrist", avatar: 4, city: 1, linkedin: true },
  { first: "Hannah", last: "Weiss", persona: "Professional in another field", affiliation: "Brightline Health", field: "Business", interests: ["Clinic Operations", "Startup & Entrepreneurship", "Ketamine"], bio: "Operations lead helping clinics scale ketamine programs responsibly.", role: "Clinic operations lead", avatar: 5, city: 0 },
  { first: "Daniel", last: "Kim", persona: "Graduate student (Master's or PhD)", school: "UC San Francisco", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Pharmacology", "Psychopharmacology", "LSD"], bio: "Pharmacology PhD student working on non-hallucinogenic analogs.", role: "Pharmacology PhD student", avatar: 6, city: 2, linkedin: true },
  { first: "Amara", last: "Johnson", persona: "Undergraduate student", school: "Howard University", field: "Social Sciences", interests: ["Indigenous Practices", "Ethics", "Advocacy"], bio: "Psychology major researching equity in psychedelic clinical trials.", role: "Psychology undergraduate", avatar: 7, city: 10 },
  { first: "Lucas", last: "Moreau", persona: "Graduate student (Master's or PhD)", school: "University of Toronto", field: "Arts & Humanities", interests: ["Philosophy", "Consciousness", "Mystical & Spiritual Experience"], bio: "Philosophy of mind, with a focus on ineffability and mystical experience.", role: "Philosophy of mind researcher", avatar: 8, city: 6 },
  { first: "Grace", last: "Liu", persona: "Professional in psychedelics", affiliation: "Northbridge Research Institute", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Data Science", "Clinical Trials", "Translational Research"], bio: "Biostatistician on two phase 2 psilocybin trials.", role: "Biostatistician", avatar: 9, city: 1, linkedin: true },
  { first: "Noah", last: "Bennett", persona: "Undergraduate student", school: "University of Colorado Boulder", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Neuroscience", "Microdosing"], bio: "Neuroscience undergraduate and research assistant.", role: "Neuroscience research assistant", city: 5 },
  { first: "Isabel", last: "Santos", persona: "Professional in psychedelics", affiliation: "Open Door Harm Reduction", field: "Public & Social Services", interests: ["Harm Reduction", "Peer Support", "Drug Policy Reform"], bio: "Runs festival harm reduction teams across the West Coast.", role: "Harm reduction program lead", avatar: 10, city: 11, linkedin: true },
  { first: "Oliver", last: "Grant", persona: "Professional in another field", affiliation: "Statehouse Strategies", field: "Law & Policy", interests: ["Regulatory Affairs", "Drug Policy Reform", "Compliance"], bio: "Policy analyst tracking psilocybin service programs in Oregon and Colorado.", role: "Policy analyst", avatar: 11, city: 8 },
  { first: "Zara", last: "Hussain", persona: "Graduate student (Master's or PhD)", school: "King's College London", field: "Health & Medicine", interests: ["Eating Disorders", "Psilocybin", "Clinical Trials"], bio: "MSc student researching psilocybin for anorexia nervosa.", role: "Clinical research MSc student", avatar: 12, city: 7 },
  { first: "Tyler", last: "Brooks", persona: "Undergraduate student", school: "University of Texas at Austin", field: "Business", interests: ["Startup & Entrepreneurship", "Retreats"], bio: "Business student exploring ethical psychedelic retreat models.", role: "Business undergraduate", city: 3 },
  { first: "Mei", last: "Tanaka", persona: "Professional in psychedelics", affiliation: "Cedar Psychedelic Therapy", field: "Health & Medicine", interests: ["Group Therapy", "Somatic Work", "Psilocybin"], bio: "Licensed therapist and psilocybin facilitator in Portland.", role: "Licensed therapist and facilitator", avatar: 1, city: 8, linkedin: true },
  { first: "Jamal", last: "Carter", persona: "Professional degree student (MD, JD, MBA, etc.)", school: "Georgetown University Law Center", field: "Law & Policy", interests: ["Drug Policy Reform", "Ethics", "Regulatory Affairs"], bio: "Law student writing on decriminalization and equity.", role: "Law student", avatar: 2, city: 10 },
  { first: "Elena", last: "Petrova", persona: "Graduate student (Master's or PhD)", school: "University of Amsterdam", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Neuroscience", "DMT", "Consciousness"], bio: "Studying extended-state DMT and neural signal complexity.", role: "Neuroscience PhD student", avatar: 3, city: 12 },
  { first: "Ben", last: "Adler", persona: "Professional in another field", affiliation: "Signal Media", field: "Media, Journalism & Communications", interests: ["Journalism", "Media", "Communications"], bio: "Science journalist covering the psychedelic renaissance.", role: "Science journalist", avatar: 4, city: 0, linkedin: true },
  { first: "Chloe", last: "Nguyen", persona: "Undergraduate student", school: "University of Washington", field: "Health & Medicine", interests: ["Anxiety", "Palliative Care"], bio: "Pre-med student interested in end-of-life psychedelic care.", role: "Pre-med undergraduate", avatar: 5, city: 13 },
  { first: "Ryan", last: "O'Connell", persona: "Graduate student (Master's or PhD)", school: "Boston University", field: "Social Sciences", interests: ["Anthropology", "Ayahuasca", "Indigenous Practices"], bio: "Anthropology PhD student working with ayahuasca communities.", role: "Anthropology PhD student", city: 1 },
  { first: "Aisha", last: "Rahman", persona: "Professional in psychedelics", affiliation: "Veritas Clinical", field: "Health & Medicine", interests: ["Clinical Trials", "Regulatory Affairs", "MDMA"], bio: "Clinical research coordinator for an MDMA-assisted therapy site.", role: "Clinical research coordinator", avatar: 6, city: 5, linkedin: true },
  { first: "Leo", last: "Fischer", persona: "Undergraduate student", school: "Northwestern University", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Pharmaceutical Development", "Pharmacology"], bio: "Chemistry major interested in drug development careers.", role: "Chemistry undergraduate", avatar: 7, city: 5 },
  { first: "Nina", last: "Kowalski", persona: "Professional in another field", affiliation: "Evergreen Foundation", field: "Public & Social Services", interests: ["Education & Training", "Advocacy"], bio: "Program officer funding psychedelic education initiatives.", role: "Foundation program officer", avatar: 8, city: 0 },
  { first: "Sam", last: "Delgado", persona: "Graduate student (Master's or PhD)", school: "Stanford University", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Neuroscience", "Ibogaine", "Addiction"], bio: "Investigating ibogaine for opioid use disorder.", role: "Neuroscience PhD student", avatar: 9, city: 2 },
  { first: "Olivia", last: "Park", persona: "Undergraduate student", school: "Columbia University", field: "Arts & Humanities", interests: ["Ethnobotany", "Philosophy"], bio: "Writing my thesis on the history of mescaline research.", role: "History undergraduate", avatar: 10, city: 0 },
  { first: "Gabriel", last: "Silva", persona: "Professional in psychedelics", affiliation: "Psilocybin Services Oregon", field: "Health & Medicine", interests: ["Facilitation", "Psilocybin", "Ceremony"], bio: "Licensed psilocybin facilitator in Oregon.", role: "Psilocybin facilitator", avatar: 11, city: 8 },
  { first: "Hailey", last: "Morgan", persona: "Graduate student (Master's or PhD)", school: "New York University", field: "Social Sciences", interests: ["Couples Therapy", "MDMA"], bio: "Clinical psychology PhD student studying MDMA for couples.", role: "Clinical psychology PhD student", avatar: 12, city: 0 },
  { first: "Victor", last: "Huang", persona: "Professional in another field", affiliation: "Atlas Ventures", field: "Business", interests: ["Startup & Entrepreneurship", "Pharmaceutical Development"], bio: "Early-stage investor in mental health startups.", role: "Venture investor", city: 2 },
  { first: "Fatima", last: "Diallo", persona: "Undergraduate student", school: "McGill University", field: "Health & Medicine", interests: ["Depression", "Psilocybin"], bio: "Psychology student and IPN Labs regular.", role: "Psychology undergraduate", avatar: 1, city: 6 },
  { first: "Kai", last: "Anderson", persona: "Other", affiliation: "Independent", field: "Multi-Disciplinary", interests: ["Somatic Work", "Integration Coaching"], bio: "Yoga teacher exploring integration practices.", role: "Yoga teacher", avatar: 2, city: 4 },
  { first: "Rebecca", last: "Stone", persona: "Professional in psychedelics", affiliation: "Mindful Pharma", field: "Science, Technology, Engineering, Mathematics (STEM)", interests: ["Pharmaceutical Development", "Regulatory Affairs"], bio: "Regulatory affairs manager at a psychedelic biotech.", role: "Regulatory affairs manager", avatar: 3, city: 1, linkedin: true },
  { first: "Andre", last: "Thomas", persona: "Graduate student (Master's or PhD)", school: "University of Chicago", field: "Social Sciences", interests: ["Drug Policy Reform", "Harm Reduction"], bio: "Public policy student focused on harm reduction funding.", role: "Public policy graduate student", avatar: 4, city: 5 },
]

export function seedDatabase(): Record<string, Row[]> {
  const now = new Date().toISOString()
  const profiles: Row[] = []
  const education: Row[] = []

  // Maya just finished registration: only the registration answers exist.
  profiles.push({
    id: QA_USERS.newMember.id,
    email: QA_USERS.newMember.email,
    first_name: "Maya", last_name: "Chen",
    country: "United States", state: "Massachusetts", city: "Boston", city_lat: 42.3601, city_lng: -71.0589,
    persona: "Undergraduate student", affiliation: null, school: "Boston University",
    field: "Science, Technology, Engineering, Mathematics (STEM)",
    psychedelic_field_status: "Not yet — I'm interested in working in the field",
    psychedelic_field_barriers: ["I'm still a student but plan to work in the field after graduation"],
    role_and_goals: "Neuroscience undergraduate hoping to join a psychedelic research lab.",
    inspiration: "A lecture on psilocybin trials for depression.",
    support_needs: "Finding research assistant positions and mentors.",
    referral_source: "Friend / Colleague",
    bio: null, area_of_interest: null, interest_tags: [], linkedin_url: null, whatsapp_url: null,
    is_discoverable: true, share_location: true, avatar_url: null,
    role: "member", admin_role: null, team: null, is_banned: false, mailchimp_status: "subscribed",
    created_at: hoursFromNow(-1), updated_at: hoursFromNow(-1),
  })
  education.push({ id: uuid("e", 1), user_id: QA_USERS.newMember.id, institution: "Boston University", education_level: "undergraduate", degree_credential: null, area_of_study: null, status: "currently_enrolled", graduation_year: null, sort_order: 0 })

  // Jordan has been a member for months and has done everything.
  profiles.push({
    id: QA_USERS.activeMember.id,
    email: QA_USERS.activeMember.email,
    first_name: "Jordan", last_name: "Rivera",
    country: "United States", state: "New York", city: "New York", city_lat: 40.7128, city_lng: -74.006,
    persona: "Graduate student (Master's or PhD)", affiliation: null, school: "Columbia University",
    field: "Health & Medicine",
    psychedelic_field_status: "Not yet — I'm interested in working in the field",
    psychedelic_field_barriers: ["I'm still a student but plan to work in the field after graduation"],
    role_and_goals: "Clinical psychology PhD student studying psilocybin for treatment-resistant depression.",
    inspiration: "Seeing a family member recover through a clinical trial.",
    support_needs: "Connecting with clinicians and finding conference collaborators.",
    referral_source: "Event / Conference",
    bio: "Clinical psychology PhD student at Columbia. I study psilocybin-assisted therapy for treatment-resistant depression and love talking about trial design.",
    area_of_interest: "Clinical research", interest_tags: ["Psilocybin", "Depression", "Clinical Trials", "Neuroscience"],
    linkedin_url: "https://www.linkedin.com/in/example-jordan", whatsapp_url: "https://wa.me/15555550123",
    is_discoverable: true, share_location: true, avatar_url: "/qa-assets/avatar-6.jpg",
    role: "member", admin_role: null, team: null, is_banned: false, mailchimp_status: "subscribed",
    created_at: at(-120, 12), updated_at: at(-3, 12),
  })
  education.push({ id: uuid("e", 2), user_id: QA_USERS.activeMember.id, institution: "Columbia University", education_level: "graduate", degree_credential: "PhD", area_of_study: "Clinical Psychology", status: "currently_enrolled", graduation_year: 2028, sort_order: 0 })

  MEMBERS.forEach((member, index) => {
    const id = uuid("b", index + 1)
    const [city, state, country, lat, lng] = CITIES[member.city]
    profiles.push({
      id, email: `${member.first.toLowerCase()}.${member.last.toLowerCase().replace(/[^a-z]/g, "")}@example.test`,
      first_name: member.first, last_name: member.last,
      country, state, city, city_lat: lat + ((index % 5) - 2) * 0.01, city_lng: lng + ((index % 3) - 1) * 0.01,
      persona: member.persona, affiliation: member.affiliation ?? null, school: member.school ?? null,
      field: member.field,
      psychedelic_field_status: member.persona.startsWith("Professional in psychedelics") ? "Yes — I currently work in the field" : "Not yet — I'm interested in working in the field",
      psychedelic_field_barriers: [], role_and_goals: member.role, inspiration: null, support_needs: null,
      referral_source: "Social Media", bio: member.bio, area_of_interest: null, interest_tags: member.interests,
      linkedin_url: member.linkedin ? `https://www.linkedin.com/in/example-${member.first.toLowerCase()}` : null,
      whatsapp_url: null, is_discoverable: true, share_location: index % 7 !== 3,
      avatar_url: member.avatar ? `/qa-assets/avatar-${member.avatar}.jpg` : null,
      role: member.admin_role ? "admin" : "member", admin_role: member.admin_role ?? null, team: member.team ?? null,
      is_banned: false, mailchimp_status: "subscribed",
      // The last few joined this week, so Home has new members to show.
      created_at: index >= MEMBERS.length - 4 ? at(-(MEMBERS.length - index), 10) : at(-200 + index * 5, 12),
      updated_at: at(-10 + (index % 9), 12),
    })
    if (member.school) {
      education.push({
        id: uuid("e", 10 + index), user_id: id, institution: member.school,
        education_level: member.persona.startsWith("Undergraduate") ? "undergraduate" : member.persona.startsWith("Professional degree") ? "professional_degree" : "graduate",
        degree_credential: null, area_of_study: null, status: "currently_enrolled", graduation_year: 2027 + (index % 3), sort_order: 0,
      })
    }
  })
  const member = (n: number) => uuid("b", n)

  const zoom = "https://zoom.us/j/0000000000?pwd=qa-preview"
  const events: Row[] = [
    {
      id: uuid("c", 1), slug: "mapping-the-qualia-of-consciousness", title: "Mapping the qualia of consciousness",
      event_type: "IPN Lab", starts_at: hoursFromNow(20), ends_at: hoursFromNow(21.5), timezone: "America/New_York",
      summary: "A live IPN Lab with a cognitive scientist on how researchers measure what psychedelic experiences feel like.",
      description: "Researchers are developing new ways to describe and measure subjective experience. In this IPN Lab we will walk through the latest phenomenology toolkits, how they are used in clinical trials, and open questions for students who want to work in this area.\n\nBring questions. The last 30 minutes are open Q&A.",
      speakers: "Dr. Alana Reyes, cognitive scientist", location_label: "Online (Zoom)", location_details: "The Zoom link appears here after you RSVP.",
      join_url: zoom, registration_url: null, registration_provider: null, external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: true, thumbnail_url: "/qa-assets/event-lab-qualia.webp",
      chat_platform: "whatsapp", chat_external_url: "https://chat.whatsapp.com/QAPreviewQualiaLab", chat_status: "active",
      guest_rsvp_enabled: true, is_recording: false, status: "published", base_registration_count: 86,
    },
    {
      id: uuid("c", 2), slug: "nyc-winter-mixer", title: "NYC winter mixer",
      event_type: "Community", starts_at: at(5, 18, 30), ends_at: at(5, 21), timezone: "America/New_York",
      summary: "Meet IPN members in New York over drinks and snacks. Students and professionals welcome.",
      description: "Our end-of-year mixer for members in and around New York. No agenda, just good conversation with people who care about the field.\n\nNon-alcoholic drinks available.",
      speakers: null, location_label: "Brooklyn, NY", location_details: "Greenpoint Commons, 120 Franklin St, Brooklyn, NY",
      join_url: null, registration_url: null, registration_provider: null, external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: true, thumbnail_url: "/qa-assets/event-nyc-mixer.webp",
      chat_platform: null, chat_external_url: null, chat_status: null, guest_rsvp_enabled: true, is_recording: false, status: "published", base_registration_count: 34,
    },
    {
      id: uuid("c", 3), slug: "grad-school-applications-roundtable", title: "Grad school applications roundtable",
      event_type: "Office Hours", starts_at: at(9, 20), ends_at: at(9, 21), timezone: "America/New_York",
      summary: "Current PhD and MD students answer your questions about applying to programs with psychedelic research.",
      description: "Thinking about graduate school? Four members currently in PhD, MD and JD programs share how they found labs, wrote statements, and talked about psychedelics in interviews.",
      speakers: "Priya Natarajan, Ethan Okafor, Daniel Kim, Jamal Carter", location_label: "Online (Zoom)", location_details: null,
      join_url: zoom, registration_url: null, registration_provider: null, external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: true, thumbnail_url: "/qa-assets/event-office-hours.webp",
      chat_platform: null, chat_external_url: null, chat_status: null, is_recording: false, status: "published", base_registration_count: 21,
    },
    {
      id: uuid("c", 4), slug: "connectedness-and-mental-health", title: "Connectedness and mental health",
      event_type: "IPN Lab", starts_at: at(17, 19), ends_at: at(17, 20, 30), timezone: "America/New_York",
      summary: "What does it mean to feel connected after a psychedelic experience, and why might it matter for recovery?",
      description: "A conversation on the science of connectedness: to self, others and nature. We will look at recent trial data and qualitative interviews.",
      speakers: "Dr. Samuel Osei, clinical psychologist", location_label: "Online (Zoom)", location_details: null,
      join_url: zoom, registration_url: null, registration_provider: null, external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: true, thumbnail_url: "/qa-assets/event-lab-connectedness.webp",
      chat_platform: null, chat_external_url: null, chat_status: null, is_recording: false, status: "published", base_registration_count: 54,
    },
    {
      id: uuid("c", 5), slug: "book-club-the-doors-of-perception", title: "Book club: The Doors of Perception",
      event_type: "Community", starts_at: at(24, 19), ends_at: at(24, 20, 15), timezone: "America/New_York",
      summary: "A relaxed member discussion of Aldous Huxley's classic essay.",
      description: "Read the essay (it's short) and join us for a discussion of its ideas and its legacy.",
      speakers: null, location_label: "Online (Zoom)", location_details: null,
      join_url: zoom, registration_url: null, registration_provider: null, external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: true, thumbnail_url: "/qa-assets/event-legacy-portrait.webp",
      chat_platform: null, chat_external_url: null, chat_status: null, is_recording: false, status: "published", base_registration_count: 18,
    },
    {
      id: uuid("c", 6), slug: "psychedelx-2027-info-session", title: "Info session: apply to PsychedelX 2027",
      event_type: "PsychedelX", starts_at: at(31, 13), ends_at: at(31, 14), timezone: "America/New_York",
      summary: "Learn how to submit a talk to PsychedelX, IPN's student-led speaker series.",
      description: "The PsychedelX team walks through the application, judging criteria and timeline, then answers questions.",
      speakers: "PsychedelX organizing team", location_label: "Online", location_details: null,
      join_url: null, registration_url: "https://partiful.com/e/qa-preview", registration_provider: "partiful", external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: false, thumbnail_url: "/qa-assets/event-pdx-info.webp",
      chat_platform: null, chat_external_url: null, chat_status: null, is_recording: false, status: "published", base_registration_count: 0,
    },
    {
      id: uuid("c", 7), slug: "brain-harmonics-and-altered-states", title: "Brain harmonics and altered states",
      event_type: "IPN Lab", starts_at: at(38, 12), ends_at: at(38, 13, 30), timezone: "America/New_York",
      summary: "How connectome harmonics give a new language for describing altered states of consciousness.",
      description: "A technical but friendly tour of connectome harmonic decomposition and what it reveals about psychedelic brain states.",
      speakers: "Dr. Lena Vogt, computational neuroscientist", location_label: "Online (Zoom)", location_details: null,
      join_url: zoom, registration_url: null, registration_provider: null, external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: true, thumbnail_url: "/qa-assets/event-lab-harmonics.webp",
      chat_platform: null, chat_external_url: null, chat_status: null, is_recording: false, status: "published", base_registration_count: 12,
    },
  ]

  const recordings: Array<[string, string, string, string | null, number]> = [
    ["IPN Lab", "Psilocybin and the default mode network", "Dr. Ana Ruiz walks through ten years of imaging research.", null, 1],
    ["IPN Lab", "IPN Labs book club: Hallucinations", "Members discuss Oliver Sacks's book on perception.", null, 2],
    ["PsychedelX", "Designing ethical retreat programs", "Participant talk on safety standards for retreats.", "Participant Talk", 3],
    ["PsychedelX", "The future of psychedelic policy", "Keynote on decriminalization, regulation and equity.", "Keynote Speech", 4],
    ["PsychedelX", "Careers panel: from student to researcher", "Four early-career researchers share their paths.", "Panel", 5],
    ["IPN Lab", "Ketamine clinics: what students should know", "An operations lead explains how ketamine clinics work.", null, 6],
  ]
  recordings.forEach(([type, title, summary, category, n], index) => {
    events.push({
      id: uuid("d", n), slug: `recording-${n}`, title, event_type: type,
      starts_at: at(-30 - index * 21, 19), ends_at: at(-30 - index * 21, 20), timezone: "America/New_York",
      summary, description: summary, speakers: null, location_label: "Recording", location_details: null,
      join_url: null, registration_url: null, registration_provider: null, external_event_id: null, requires_verified_ticket: false,
      registration_reminder_enabled: false, thumbnail_url: `/qa-assets/recording-${n}.webp`,
      chat_platform: null, chat_external_url: null, chat_status: null, is_recording: true,
      recording_url: "https://www.youtube.com/watch?v=qa-preview", recording_provider: "youtube", recording_category: category,
      recording_source_id: null, recording_published_at: at(index === 0 ? -3 : -29 - index * 21, 12), speaker_resources: null,
      status: "published", base_registration_count: 0,
    })
  })

  const event_registrations: Row[] = []
  const register = (eventIndex: number, userId: string, reminder = "scheduled") =>
    event_registrations.push({ event_id: events[eventIndex].id, user_id: userId, created_at: at(-4, 12), reminder_state: reminder })
  register(0, QA_USERS.activeMember.id)
  register(1, QA_USERS.activeMember.id)
  for (const n of [1, 2, 4, 6, 9, 12, 17, 19, 24]) register(0, member(n))
  for (const n of [3, 5, 18, 23, 25]) register(1, member(n))
  for (const n of [7, 11, 14]) register(3, member(n))
  for (const event of events) event.registration_count = (event.base_registration_count ?? 0) + event_registrations.filter(row => row.event_id === event.id).length
  // Three events were announced this week; the rest have been listed for a while.
  const announced: Record<string, number> = { "grad-school-applications-roundtable": -4, "psychedelx-2027-info-session": -2, "brain-harmonics-and-altered-states": -1 }
  for (const event of events) event.created_at = at(announced[event.slug] ?? (event.is_recording ? -60 : -45), 11)

  const conferences: Row[] = [
    {
      id: uuid("f", 1), slug: "northeast-psychedelic-research-symposium", name: "Northeast Psychedelic Research Symposium",
      organizer: "Northeast Research Consortium", category: "Academic", cover_image_url: "/qa-assets/conf-audience.webp",
      summary: "Two days of new clinical and neuroscience research, with a dedicated student poster session.",
      description: "The symposium brings together academic labs from across the Northeast to share new findings in psychedelic science. IPN members get a student discount and we are hosting a members meetup on the first evening.",
      starts_at: at(46, 9), ends_at: at(47, 17), timezone: "America/New_York", city: "Boston", state: "Massachusetts", country: "United States",
      venue: "Harborview Conference Center", website_url: "https://example.org/nprs", registration_url: "https://example.org/nprs/register",
      whatsapp_url: null, status: "published",
      meetups: [
        { id: "nprs-members-dinner", title: "IPN members dinner", type: "Meetup", imageUrl: "/qa-assets/meetup-patio.webp", startsAt: at(46, 19), endsAt: at(46, 21), location: "The Fenway Table, Boston", description: "Dinner with IPN members attending the symposium. We will book a long table, so RSVP so we know how many to plan for.", registrationUrl: null, registrationProvider: null },
        { id: "nprs-poster-walk", title: "Student poster walk", type: "Session", imageUrl: "/qa-assets/meetup-booth.webp", startsAt: at(47, 12), endsAt: at(47, 13), location: "Poster hall, booth 14", description: "Walk the student posters together and meet the presenters.", registrationUrl: null, registrationProvider: null },
      ],
      discounts: [
        { id: "nprs-student", label: "40% off student registration", code: "IPNSTUDENT40", url: "https://example.org/nprs/register", description: "For current students who are IPN members.", howToApply: "Enter the code at checkout and bring your student ID.", expiresAt: at(30, 23) },
      ],
    },
    {
      id: uuid("f", 2), slug: "psychedelic-medicine-summit-west", name: "Psychedelic Medicine Summit West",
      organizer: "Western Psychedelic Medicine Association", category: "Industry", cover_image_url: "/qa-assets/conf-gathering.webp",
      summary: "Clinicians, founders and policymakers on bringing psychedelic medicine to patients.",
      description: "The summit focuses on the practical side of psychedelic medicine: clinic operations, reimbursement, training and regulation.",
      starts_at: at(72, 9), ends_at: at(74, 17), timezone: "America/Los_Angeles", city: "San Francisco", state: "California", country: "United States",
      venue: "Bayfront Pavilion", website_url: "https://example.org/pmsw", registration_url: "https://example.org/pmsw/register",
      whatsapp_url: null, status: "published",
      meetups: [
        { id: "pmsw-booth", title: "Visit the IPN booth", type: "Booth", imageUrl: "/qa-assets/meetup-booth.webp", startsAt: at(72, 10), endsAt: at(74, 16), location: "Exhibit hall, booth 210", description: "Stop by to say hello, grab a sticker and meet the team.", registrationUrl: null, registrationProvider: null },
      ],
      discounts: [
        { id: "pmsw-member", label: "$150 off any pass", code: "IPN150", url: "https://example.org/pmsw/register", description: "Available to all IPN members.", howToApply: "Use the code at checkout.", expiresAt: at(60, 23) },
      ],
    },
    {
      id: uuid("f", 3), slug: "community-harm-reduction-forum", name: "Community Harm Reduction Forum",
      organizer: "Open Door Harm Reduction", category: "Harm Reduction", cover_image_url: null,
      summary: "A practitioner gathering on peer support, drug checking and festival safety.",
      description: "A free, practitioner-led forum. Volunteers can attend at no cost.",
      starts_at: at(95, 10), ends_at: at(95, 18), timezone: "America/Denver", city: "Denver", state: "Colorado", country: "United States",
      venue: "Union Hall", website_url: "https://example.org/chrf", registration_url: null, whatsapp_url: null, status: "published",
      meetups: [], discounts: [],
    },
  ]
  // The harm reduction forum was listed this week; the others gained a meetup and a discount.
  for (const conference of conferences) conference.created_at = at(conference.slug === "community-harm-reduction-forum" ? -3 : -50, 11)
  for (const conference of conferences) {
    for (const meetup of conference.meetups) meetup.addedAt = meetup.id === "nprs-poster-walk" ? at(-2, 15) : at(-50, 11)
    for (const discount of conference.discounts) discount.addedAt = discount.id === "pmsw-member" ? at(-4, 15) : at(-50, 11)
  }
  const conference_rsvps: Row[] = []
  const rsvp = (conferenceIndex: number, userId: string, visible = true) =>
    conference_rsvps.push({ conference_id: conferences[conferenceIndex].id, user_id: userId, is_visible: visible, created_at: at(-6, 12) })
  rsvp(0, QA_USERS.activeMember.id)
  for (const n of [1, 3, 4, 7, 9, 13, 17, 20, 25, 30]) rsvp(0, member(n), n !== 13)
  for (const n of [2, 5, 6, 11, 21, 24, 27]) rsvp(1, member(n))
  for (const n of [11, 12, 31]) rsvp(2, member(n))
  for (const conference of conferences) conference.rsvp_count = conference_rsvps.filter(row => row.conference_id === conference.id).length
  const conference_meetup_rsvps: Row[] = []
  for (const n of [1, 4, 9, 20]) conference_meetup_rsvps.push({ conference_id: conferences[0].id, meetup_id: "nprs-members-dinner", user_id: member(n), is_visible: true, created_at: at(-5, 12) })

  const past_conferences: Row[] = [
    { id: uuid("f", 11), name: "Midwest Psychedelic Science Day", organizer: "Midwest Consortium", category: "Academic", cover_image_url: "/qa-assets/conf-past-1.webp", starts_at: dateOnly(-60), ends_at: dateOnly(-60), city: "Chicago", state: "Illinois", country: "United States", summary: "IPN hosted a student lunch and two members presented posters.", drive_folder_url: "https://drive.google.com/drive/folders/qa-preview" },
    { id: uuid("f", 12), name: "Integration Practitioners Gathering", organizer: "Integration Alliance", category: "Community", cover_image_url: "/qa-assets/conf-past-2.webp", starts_at: dateOnly(-140), ends_at: dateOnly(-138), city: "Portland", state: "Oregon", country: "United States", summary: "A members meetup with 30 attendees.", drive_folder_url: null },
  ]

  const connections: Row[] = []
  const connect = (requester: string, addressee: string, status: string, daysAgo: number) =>
    connections.push({ id: uuid("9", connections.length + 1), requester_id: requester, addressee_id: addressee, status, created_at: at(-daysAgo, 12), updated_at: at(-daysAgo, 12) })
  for (const n of [1, 4, 9, 15, 27]) connect(QA_USERS.activeMember.id, member(n), "accepted", 30 + n)
  connect(member(8), QA_USERS.activeMember.id, "pending", 1)
  connect(member(21), QA_USERS.activeMember.id, "pending", 2)
  connect(QA_USERS.activeMember.id, member(13), "pending", 3)
  connect(QA_USERS.activeMember.id, member(6), "accepted", 2)

  const member_contacts: Row[] = [
    { user_id: QA_USERS.activeMember.id, email: QA_USERS.activeMember.email, whatsapp_url: "https://wa.me/15555550123" },
    ...[1, 4, 9, 15, 27].map(n => ({ user_id: member(n), email: profiles.find(row => row.id === member(n))?.email, whatsapp_url: n % 2 ? `https://wa.me/1555555${String(n).padStart(4, "0")}` : null })),
  ]

  const done = at(-100, 12)
  const member_onboarding_progress: Row[] = [
    {
      user_id: QA_USERS.activeMember.id,
      welcome_started_at: done, welcome_current_step: null, welcome_completed_at: done,
      profile_started_at: done, profile_current_step: null, profile_completed_at: done,
      whatsapp_started_at: done, whatsapp_current_step: null, whatsapp_completed_at: done,
      product_tour_started_at: done, product_tour_current_step: null, product_tour_completed_at: done,
      connection_request_completed_at: done, invite_completed_at: done, event_rsvp_completed_at: done,
      getting_started_completed_at: done, getting_started_success_seen_at: done,
    },
  ]

  const resources: Row[] = [
    { id: uuid("7", 1), slug: "what-students-should-know-about-psilocybin-trials", resource_type: "blog_post", title: "What students should know about psilocybin trials", description: "A plain-language guide to how trials are designed, and how students can get involved.", url: "https://example.org/blog/psilocybin-trials", category: "IPN blog", image_url: "/qa-assets/recording-1.webp", image_alt: "Illustration of neural connections", thumbnail_url: null, benefit_note: null, detail_body: null, author: "Priya Natarajan", published_at: at(-12, 12), source_id: null, source_name: null, featured: true, sort_order: 1, status: "published" },
    { id: uuid("7", 2), slug: "how-to-find-a-research-mentor", resource_type: "blog_post", title: "How to find a research mentor", description: "Members share how they found their first lab positions.", url: "https://example.org/blog/mentor", category: "IPN blog", image_url: "/qa-assets/conf-past-1.webp", image_alt: "Members at a conference", thumbnail_url: null, benefit_note: null, detail_body: null, author: "Sofia Alvarez", published_at: at(-2, 12), source_id: null, source_name: null, featured: false, sort_order: 2, status: "published" },
    { id: uuid("7", 3), slug: "northeast-research-consortium", resource_type: "partner", title: "Northeast Research Consortium", description: "A network of academic labs studying psychedelic medicine.", url: "https://example.org/partner/nrc", category: "Research", image_url: null, image_alt: null, thumbnail_url: null, benefit_note: null, detail_body: null, author: null, published_at: null, source_id: null, source_name: null, featured: false, sort_order: 1, status: "published" },
    { id: uuid("7", 4), slug: "open-door-harm-reduction", resource_type: "partner", title: "Open Door Harm Reduction", description: "Peer-led harm reduction services at festivals and events.", url: "https://example.org/partner/odhr", category: "Harm reduction", image_url: null, image_alt: null, thumbnail_url: null, benefit_note: null, detail_body: null, author: null, published_at: null, source_id: null, source_name: null, featured: false, sort_order: 2, status: "published" },
    { id: uuid("7", 5), slug: "integration-training-discount", resource_type: "affiliate_benefit", title: "20% off integration coach training", description: "Members save on a 12-week integration coaching certificate.", url: "https://example.org/benefit/integration", category: "Training", image_url: null, image_alt: null, thumbnail_url: null, benefit_note: "Use code IPN20 at checkout.", detail_body: null, author: null, published_at: at(-3, 12), source_id: null, source_name: null, featured: false, sort_order: 1, status: "published" },
    { id: uuid("7", 6), slug: "newsletter-november-2026", resource_type: "newsletter", title: "IPN Members Newsletter - November 2026", description: "Conference season, new IPN Labs, and how members are preparing for PsychedelX 2027.", url: "https://example.org/newsletter/november", category: "Monthly newsletter", image_url: "/qa-assets/conf-gathering.webp", image_alt: "Members at a conference", thumbnail_url: null, benefit_note: null, detail_body: null, author: "Intercollegiate Psychedelics Network", published_at: at(-2, 9), source_id: null, source_name: "Mailchimp", featured: true, sort_order: 0, status: "published" },
  ]

  // Jordan last visited six days ago; Maya has never seen "What's new".
  const auth_metadata: Row[] = [{ user_id: QA_USERS.activeMember.id, data: { whats_new_seen_at: at(-6, 12) } }]

  // The bulletin: four live posts, two waiting for review and one report.
  const post = (n: number, author: string, hours: number, fields: Row): Row => ({
    id: uuid("9", n), author_id: author, link_url: null, who_can_join: null, time_needed: null, ethics_approval: null, closes_on: null,
    status: "published", review_note: null, reviewed_by: null, reviewed_at: null,
    published_at: hoursFromNow(-hours), broadcast_at: hoursFromNow(-hours), created_at: hoursFromNow(-hours - 5), updated_at: hoursFromNow(-hours), ...fields,
  })
  const waiting = { status: "pending", published_at: null, broadcast_at: null }
  const bulletin_posts: Row[] = [
    post(1, member(1), 3, { kind: "study", title: "Interviewing people who took part in a psilocybin trial", body: "We want to understand what participants expected before their first session and how that compared with what happened. Interviews are over Zoom and everything is anonymized before analysis.\n\nIf you know someone who might be interested, please pass this on.", who_can_join: "Adults who completed a psilocybin trial", time_needed: "One 45-minute interview", ethics_approval: "IRB 2026-0417 (sample)", closes_on: dateOnly(37) }),
    post(2, member(17), 20, { kind: "research", title: "Preprint: a small-sample EEG pipeline you can reuse", body: "Two years of trial and error, written up so nobody else has to repeat it. The code and an example dataset are linked. I would love feedback on the artifact rejection step.", link_url: "https://example.org/eeg-pipeline" }),
    post(3, member(15), 44, { kind: "opportunity", title: "Research assistant, part time, remote", body: "Our clinic is hiring a research assistant for ten hours a week. Good fit for a final-year student. You would help with scheduling, data entry and follow-up calls.", link_url: "https://example.org/ra-role", closes_on: dateOnly(21) }),
    post(4, member(3), 70, { kind: "community", title: "Starting a chapter in Ann Arbor", body: "We have twelve people and a room. What did you do in your first month that worked?" }),
    post(5, member(29), 2, { kind: "study", title: "Survey on sleep after psilocybin therapy", body: "I am looking for people to answer a short survey about sleep. It takes ten minutes and is anonymous.", who_can_join: "Adults 21 and over in Canada", time_needed: "One 10-minute survey", ethics_approval: "REB 26-118 (sample)", link_url: "https://example.org/sleep-survey", ...waiting }),
    post(6, member(23), 6, { kind: "opportunity", title: "Small grants for campus education events", body: "Our foundation is funding ten student-led education events this spring, up to $1,500 each.", link_url: "https://example.org/grants", closes_on: dateOnly(50), ...waiting }),
  ]
  const bulletin_interests: Row[] = []
  const bulletin_reports: Row[] = [{ id: uuid("8", 1), post_id: uuid("9", 4), reporter_id: member(6), reason: "spam", created_at: hoursFromNow(-5), resolved_at: null }]

  return {
    bulletin_posts, bulletin_interests, bulletin_reports, bulletin_email_preferences: [],
    auth_metadata,
    profiles, member_education: education, events, event_registrations, event_ticket_access: [],
    conferences, conference_rsvps, conference_meetup_rsvps, past_conferences,
    connections, member_contacts, member_onboarding_progress, resources,
    member_whatsapp_handoffs: [], member_whatsapp_join_intents: [], member_notification_deliveries: [],
    member_participation_activities: [], portal_analytics_events: [], feedback_submissions: [],
    event_email_deliveries: [], guest_event_registrations: [], avatars: [],
    created: [{ at: now }],
  }
}
