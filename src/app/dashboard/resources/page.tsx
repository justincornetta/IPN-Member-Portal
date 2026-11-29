import { redirect } from "next/navigation"
import ResourcesHub from "./ResourcesHub"
import { createClient } from "@/lib/supabase/server"
import type { ResourceRecord } from "@/lib/resources/types"
import { withNewsletterFallback } from "@/lib/resources/newsletters"

export default async function ResourcesPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data, error } = await supabase
    .from("resources")
    .select("*")
    .eq("status", "published")
    .in("resource_type", ["affiliate_benefit", "blog_post", "newsletter", "partner"])
    .order("featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true })

  const resources = withNewsletterFallback((data ?? []) as ResourceRecord[])

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900 sm:text-4xl">Resources</h1>
        <p className="mt-2 max-w-2xl text-base leading-7 text-zinc-600">
          Member benefits, the IPN Blog, monthly newsletters and partner organizations.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-5 py-4">
          <h2 className="text-sm font-semibold text-red-900">
            Resources could not be loaded
          </h2>
          <p className="mt-1 text-sm leading-6 text-red-700">
            Check that the resources table has been created in Supabase and try
            again.
          </p>
        </div>
      ) : (
        <ResourcesHub resources={resources} />
      )}
    </div>
  )
}
