export const demoEvent = {
  id: "11111111-1111-4111-8111-111111111111", slug: "guest-rsvp-preview",
  title: "Global Psychedelic Week: So you want to be a psychedelic professional?",
  // Always a week out so the RSVP flow stays open whenever QA runs.
  event_type: "Webinar", starts_at: new Date(Date.now() + 7 * 864e5).toISOString(), ends_at: new Date(Date.now() + 7 * 864e5 + 36e5).toISOString(),
  timezone: "America/New_York", speakers: "Shyam Dhulashia",
  location_label: "Zoom and In-Person at the University of Central Florida",
  summary: "IPN Labs Director Shyam Dhulashia explores pathways into psychedelic science, therapy, and community.",
  description: "IPN is proud to be a part of Global Psychedelic Week 2026. This event takes place at the University of Central Florida, alongside The Central Florida Psychedelic Society, and attendees can join virtually from anywhere. This talk follows Shyam's winding, yet interconnected journey through various fields in psychedelic science, ultimately leading him toward a Master's in Mental Health Counseling. Embodying IPN's ethos, Shyam hopes to inspire a new generation of psychedelic professionals.\nBefore his involvement in IPN and counselor education at UCF, Shyam served as a study coordinator in Dr. Justin Riddle's lab at FSU where he explored the neural dynamics of psychedelic-like experiences during Fire Kasina advanced meditation retreats. Nowadays, he is the founder of Liminal Space, a harm-reduction and integration service at local raves and festivals, a yoga instructor at UCF, and an integration facilitator for the Central Florida Psychedelic Society. He envisions applying his expertise in cognitive neuroscience to help clients understand the functional brain dynamics underlying the changes experienced via consciousness exploration and therapy. He seeks to help clients integrate their experiences and heal through trauma through the strength of community support and ancient mind-body practices.",
  thumbnail_url: "/events/guest-rsvp-preview.jpg", join_url: "https://example.com/zoom-preview",
  location_details: null, registration_url: null, requires_verified_ticket: false, is_recording: false,
  status: "published", guest_rsvp_enabled: true, registration_count: 12, registration_reminder_enabled: true,
}
