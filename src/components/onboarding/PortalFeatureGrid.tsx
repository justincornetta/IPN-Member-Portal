import {
  BookOpenIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  GlobeAltIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline"

const FEATURES = [
  { label: "Join events", description: "RSVP and watch past recordings", icon: CalendarDaysIcon },
  { label: "Plan conferences", description: "Member discounts and IPN meetups", icon: GlobeAltIcon },
  { label: "Meet members", description: "Find people near you or in your field", icon: UserGroupIcon },
  { label: "Use resources", description: "Articles, benefits and tools", icon: BookOpenIcon },
  { label: "Chat on WhatsApp", description: "Introductions, news and event chat", icon: ChatBubbleLeftRightIcon },
]

export function PortalFeatureGrid() {
  return (
    <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2" aria-label="What you can do in the portal">
      {FEATURES.map(({ label, description, icon: Icon }) => (
        <li key={label} className="flex items-start gap-3">
          <Icon className="mt-0.5 h-6 w-6 flex-none text-ipn" aria-hidden="true" />
          <span>
            <span className="block text-base font-semibold text-zinc-900">{label}</span>
            <span className="block text-[15px] leading-5 text-zinc-600">{description}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
