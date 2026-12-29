import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import vm from "node:vm"
import test from "node:test"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ts from "typescript"
import * as calendar from "../src/lib/events/calendar.ts"
import * as external from "../src/lib/events/external-registration.ts"
import * as channels from "../src/lib/whatsapp/channels.ts"

const require = createRequire(import.meta.url)
const source = readFileSync(new URL("../src/components/events/EventCard.tsx", import.meta.url), "utf8")
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText
const dependencies = {
  "next/link": ({ children, href, ...props }) => React.createElement("a", { href, ...props }, children),
  "./EventArtworkCard.module.css": { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) },
  "@/components/events/EventArtwork": ({ src }) => React.createElement("img", { src, alt: "" }),
  "@/components/events/AddToCalendarButton": ({ className }) => React.createElement("button", { className, type: "button" }, "Add to Calendar"),
  "@/components/events/EventDateTime": () => React.createElement("span", null, "Example event date"),
  "@/components/events/EventFact": ({ label, children }) => React.createElement("div", null, React.createElement("dt", null, label), React.createElement("dd", null, children)),
  "@/components/events/EventDateTile": () => React.createElement("span", null, "Example date tile"),
  "@/components/ui/Dialog": ({ open, children }) => open ? React.createElement("div", { role: "dialog" }, children) : null,
  "@/components/events/ExternalRegistrationAction": ({ url, className }) => React.createElement("a", { href: url, className }, "Register on Eventbrite"),
  "@/components/whatsapp/WhatsAppHandoffAction": ({ label, className, icon }) => React.createElement("button", { className, type: "button", "aria-label": icon ? label : undefined, "data-tip": icon ? label : undefined }, icon ?? label),
  "@/lib/events/actions": { registerForEvent: async () => { throw Error("Not called in render tests") }, unregisterFromEvent: async () => { throw Error("Not called in render tests") } },
  "@/lib/events/calendar": { ...calendar, canJoinEvent: (startsAt, timezone) => calendar.canJoinEvent(startsAt, timezone, new Date(now)) },
  "@/lib/events/external-registration": external,
  "@/lib/whatsapp/channels": channels,
  "@/lib/portal-analytics/client": { getPortalAnalyticsContext: () => ({}) },
}
const compiledModule = { exports: {} }
vm.runInNewContext(js, { module: compiledModule, exports: compiledModule.exports, require: name => name in dependencies ? dependencies[name] : require(name) })
const EventCard = compiledModule.exports.default
const now = Date.parse("2026-11-17T18:00:00Z")
const event = {
  id: "example", slug: "example", title: "IPN Member Office Hours", event_type: "Other",
  starts_at: new Date(now + 48 * 3600000).toISOString(), ends_at: new Date(now + 48.5 * 3600000).toISOString(), timezone: "America/New_York",
  thumbnail_url: "/example.jpg", summary: "Example summary", speakers: "IPN Leadership Team", location_label: "Online - Zoom",
  registration_count: 0, is_registered: true, join_url: "https://example.test/join", requires_verified_ticket: false, has_verified_ticket: false,
  registration_url: null, registration_provider: null, chat_platform: null, chat_status: null, chat_external_url: null,
}
function render(overrides = {}, variant = "full", children) {
  return renderToStaticMarkup(React.createElement(EventCard, { event: { ...event, ...overrides }, variant }, children))
}
function joinButton(html) { return html.match(/<button[^>]*>Join event(?:<span[^>]*>[^<]*<\/span>)?<\/button>/)?.[0] }

test("registered join-soon state uses status text, disabled join and quiet secondary controls", () => {
  const html = render()
  assert.match(html, /registeredStatus[\s\S]*You’re registered/)
  assert.match(joinButton(html), /aria-disabled="true"/)
  assert.match(joinButton(html), /data-tip="Opens 24 hours before start\."/)
  assert.doesNotMatch(html, /availabilityNote/)
  assert.match(html, /class="iconAction" type="button" aria-label="Join IPN General chat" data-tip="Join IPN General chat"><svg/)
  assert.doesNotMatch(html, /Chat coming soon/)
  assert.match(html, /aria-label="Cancel RSVP" data-tip="Cancel RSVP"[^>]*class="iconAction cancelAction"><svg/)
  assert.ok(html.indexOf("You’re registered") < html.indexOf(">Join event"))
  assert.ok(html.indexOf(">Join event") < html.indexOf("Add to Calendar</button>"))
})
test("the existing 24-hour gate opens exactly at the boundary, with a join URL", () => {
  for (const hours of [24, 6]) {
    const html = render({ starts_at: new Date(now + hours * 3600000).toISOString() })
    assert.doesNotMatch(joinButton(html), /disabled|data-tip/)
    assert.doesNotMatch(html, /Opens 24 hours before start/)
  }
  const html = render({ starts_at: new Date(now + 24 * 3600000 + 1).toISOString() })
  assert.match(joinButton(html), /aria-disabled="true"/)
})
test("missing join URLs stay disabled even after the time gate opens", () => {
  const html = render({ starts_at: new Date(now + 6 * 3600000).toISOString(), join_url: null })
  assert.match(joinButton(html), /aria-disabled="true" [^>]*data-tip="Join link not available yet\."/)
})
test("unregistered and compact states retain RSVP and calendar without member-only actions", () => {
  for (const variant of ["full", "compact"]) {
    const html = render({ is_registered: false }, variant)
    assert.match(html, />RSVP<\/button>/)
    assert.match(html, /Add to Calendar/)
    assert.doesNotMatch(html, /Join event<\/button>|Cancel RSVP|chat"/)
    assert.ok(html.indexOf(">RSVP</button>") < html.indexOf("Add to Calendar</button>"))
  }
})
test("the chat link goes to the standing group for the event type, only after registration", () => {
  const overrides = { registration_count: 20 }
  assert.match(render({ ...overrides, event_type: "IPN Lab" }), /Join IPN Labs chat/)
  assert.match(render({ ...overrides, event_type: "PsychedelX" }), /Join Conferences chat/)
  assert.match(render({ ...overrides, event_type: "Office Hours", chat_platform: "whatsapp", chat_status: "active", chat_external_url: "available" }), /Join IPN General chat/)
  assert.match(render(overrides), /registered/)
  assert.doesNotMatch(render({ ...overrides, is_registered: false }), /chat"/)
})
test("external ticket access keeps the provider registration path and no portal RSVP", () => {
  const html = render({ registration_url: "https://example.test/tickets", registration_provider: "Eventbrite", requires_verified_ticket: true, has_verified_ticket: false })
  assert.match(html, /Register on Eventbrite/)
  assert.match(html, /same email/)
  assert.doesNotMatch(html, />RSVP<\/button>|Join event<\/button>/)
})
test("unregistered cards say what an RSVP gets you instead of a negative status", () => {
  const online = render({ is_registered: false })
  assert.match(online, /RSVP to get reminders and the join link\./)
  assert.doesNotMatch(online, /Not registered/)
  const inPerson = render({ is_registered: false, join_url: null, location_label: "Brooklyn, NY" })
  assert.match(inPerson, /RSVP to save your spot and get reminders\./)
  assert.match(render({ is_registered: false, registration_count: 24 }), /20\+ going/)
})
test("the event page variant leads with the title, facts and one RSVP panel beside the story", () => {
  const html = render({ is_registered: false }, "detail", React.createElement("section", null, "About this event"))
  assert.match(html, /<h1[^>]*>IPN Member Office Hours<\/h1>/)
  assert.match(html, /aria-label="Your RSVP"/)
  assert.equal(html.match(/>RSVP<\/button>/g)?.length, 1)
  assert.ok(html.indexOf("Your RSVP") < html.indexOf("About this event"))
  assert.equal(html.match(/Example event date/g)?.length, 1)
})
test("the Home spotlight keeps one-tap RSVP on the card", () => {
  const html = render({ is_registered: false }, "featured")
  assert.match(html, />RSVP<\/button>/)
  assert.doesNotMatch(html, /View event/)
})
