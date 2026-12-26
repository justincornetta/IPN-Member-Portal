import type { WhatsAppChannel } from "./types"

export const whatsappChannels: WhatsAppChannel[] = [
  {
    id: "general",
    name: "General",
    description:
      "Introductions, questions, and everything else.",
    prompt:
      "Your name, where you’re based, and what you’re studying or working on.",
    redirectPath: "/go/whatsapp/general?source=onboarding",
  },
  {
    id: "labs",
    name: "Labs Events",
    description:
      "IPN Labs events and seminars.",
    prompt:
      "The session you joined and one question or takeaway.",
    redirectPath: "/go/whatsapp/labs?source=onboarding",
  },
  {
    id: "conferences",
    name: "Conferences",
    description:
      "Who’s going, travel plans, and IPN meetups.",
    prompt:
      "Which conference you’re attending and where you’re traveling from.",
    redirectPath: "/go/whatsapp/conferences?source=onboarding",
  },
]
