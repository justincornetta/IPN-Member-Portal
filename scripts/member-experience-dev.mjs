import { appendFileSync, cpSync, existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { spawn } from "node:child_process"

// Walk the whole member journey (register, onboarding, every member page) in a
// disposable, credential-free copy. Supabase is replaced by an in-memory
// database seeded with fictional members, events and conferences; email,
// Slack, Mailchimp and WhatsApp never receive anything.
//
//   npm run qa:member-experience            -> http://127.0.0.1:4370/qa
//   MEMBER_QA_SOURCE=../other-checkout ...  -> preview another checkout's pages
const root = process.cwd()
const source = resolve(root, process.env.MEMBER_QA_SOURCE || ".")
const target = resolve(root, process.env.MEMBER_QA_TARGET || ".qa-member-experience")
const qa = resolve(root, "qa/member-experience")

mkdirSync(target, { recursive: true })
for (const name of ["src", "public", "assets"]) {
  rmSync(resolve(target, name), { recursive: true, force: true })
  cpSync(resolve(source, name), resolve(target, name), { recursive: true })
}
for (const name of ["package.json", "package-lock.json", "tsconfig.json", "postcss.config.mjs"])
  cpSync(resolve(source, name), resolve(target, name))
if (!existsSync(resolve(target, "node_modules"))) symlinkSync(resolve(root, "node_modules"), resolve(target, "node_modules"), "dir")
// Turbopack only reads files under its root, which must contain both checkouts.
const sharedRoot = [root, source].reduce((common, path) => {
  while (!(path + "/").startsWith(common + "/")) common = dirname(common)
  return common
})
writeFileSync(resolve(target, "next.config.ts"), `export default {turbopack:{root:${JSON.stringify(sharedRoot)}},logging:{serverFunctions:false},allowedDevOrigins:["127.0.0.1"],devIndicators:false}\n`)
// Tailwind skips git-ignored folders, so point it at the original checkout.
appendFileSync(resolve(target, "src/app/globals.css"), `\n@source "${source}/src";\n@source "${qa}/routes";\n`)

const fixtures = resolve(target, "src/lib/qa-fixtures")
mkdirSync(fixtures, { recursive: true })
for (const name of ["engine.ts", "seed.ts", "server.ts", "browser.ts"]) cpSync(resolve(qa, "fixtures", name), resolve(fixtures, name))
writeFileSync(resolve(target, "src/lib/supabase/server.ts"), 'export { createClient } from "../qa-fixtures/server"\n')
writeFileSync(resolve(target, "src/lib/supabase/admin.ts"), 'export { createAdminClient } from "../qa-fixtures/server"\n')
writeFileSync(resolve(target, "src/lib/supabase/client.ts"), 'export { createClient } from "../qa-fixtures/browser"\n')
cpSync(resolve(qa, "routes/api"), resolve(target, "src/app/api"), { recursive: true })
cpSync(resolve(qa, "routes/qa"), resolve(target, "src/app/qa"), { recursive: true })
mkdirSync(resolve(target, "public/qa-assets"), { recursive: true })
cpSync(resolve(qa, "assets"), resolve(target, "public/qa-assets"), { recursive: true })

// Same rule as production: /dashboard requires a signed-in member.
writeFileSync(resolve(target, "src/middleware.ts"), `import { NextResponse, type NextRequest } from "next/server"
export function middleware(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/dashboard") || request.cookies.get("qa-user")?.value) return NextResponse.next()
  const login = new URL("/login", request.url)
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search)
  return NextResponse.redirect(login)
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"] }
`)
writeFileSync(resolve(target, ".gitignore"), "*\n")

// No .env files or integration credentials are copied or inherited.
const env = Object.fromEntries(["PATH", "HOME", "TMPDIR", "LANG", "SHELL"].filter(key => process.env[key]).map(key => [key, process.env[key]]))
Object.assign(env, {
  NEXT_PUBLIC_SUPABASE_URL: "https://qa.invalid",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "preview-placeholder",
  NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${process.env.MEMBER_QA_PORT || "4370"}`,
  NEXT_TELEMETRY_DISABLED: "1",
  WORKFLOW_INTEGRATION_MODE: "off",
  // Queues bulletin and other member emails in memory. There is no Resend key here, so none can be sent.
  MEMBER_NOTIFICATION_MODE: "live",
  BULLETIN_BROADCAST_ENABLED: "true",
  // Shows the no-account RSVP on public event pages; the preview route stores nothing.
  GUEST_EVENT_RSVP_ENABLED: "true",
  WHATSAPP_GENERAL_INVITE_URL: "https://chat.whatsapp.com/QAPreviewGeneral",
  WHATSAPP_LABS_INVITE_URL: "https://chat.whatsapp.com/QAPreviewLabs",
  WHATSAPP_CONFERENCES_INVITE_URL: "https://chat.whatsapp.com/QAPreviewConferences",
})
const child = spawn(process.execPath, [resolve(root, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", process.env.MEMBER_QA_PORT || "4370"], { cwd: target, env, stdio: "inherit" })
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal))
child.on("exit", code => process.exit(code ?? 0))
