import Link from "next/link"

const links = [
  ["Start as a brand-new visitor (registration)", "/api/qa/login?reset=1&next=/register"],
  ["Sign in as Maya, who just registered", "/api/qa/login?as=new&reset=1&next=/onboarding/welcome?motion=editorial"],
  ["Sign in as Jordan, an active member", "/api/qa/login?as=active&reset=1&next=/dashboard"],
  ["Sign out", "/api/qa/login?next=/"],
]

export default function QaLauncher() {
  return (
    <main className="mx-auto max-w-xl p-10 text-zinc-900">
      <h1 className="text-2xl font-semibold">Member experience preview</h1>
      <p className="mt-3 text-sm text-zinc-600">
        Fictional members, events and conferences. Nothing here reaches Supabase, email, Slack or WhatsApp.
      </p>
      <ul className="mt-6 space-y-3">
        {links.map(([label, href]) => (
          <li key={href}><Link className="text-ipn underline" href={href}>{label}</Link></li>
        ))}
      </ul>
    </main>
  )
}
