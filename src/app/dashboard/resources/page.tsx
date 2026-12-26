import { redirect } from "next/navigation"
import ResourcesHub from "./ResourcesHub"
import PageLoadError from "@/components/navigation/PageLoadError"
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

  if (error) return <PageLoadError title="Resources" />

  const resources = withNewsletterFallback((data ?? []) as ResourceRecord[])

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Resources</h1>
      <ResourcesHub resources={resources} />
    </div>
  )
}
