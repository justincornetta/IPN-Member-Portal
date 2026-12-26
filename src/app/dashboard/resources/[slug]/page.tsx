import Link from "next/link"
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline"
import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import type { ResourceRecord } from "@/lib/resources/types"

type Props = {
  params: Promise<{ slug: string }>
}

function formatResourceDate(value: string | null) {
  if (!value) return null

  return new Intl.DateTimeFormat("en", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value))
}

function resourceImage(resource: ResourceRecord) {
  return resource.thumbnail_url ?? resource.image_url
}

function metadata(resource: ResourceRecord) {
  return [
    formatResourceDate(resource.published_at),
    resource.author,
    resource.source_name,
  ].filter(Boolean)
}

export default async function ResourceDetailPage({ params }: Props) {
  const { slug } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data } = await supabase
    .from("resources")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .single()

  if (!data) notFound()

  const resource = data as ResourceRecord
  const image = resourceImage(resource)
  const resourceMetadata = metadata(resource)
  const isBenefit = resource.resource_type === "affiliate_benefit"
  const isBlog = resource.resource_type === "blog_post"
  const backHref = `/dashboard/resources${isBlog ? "?tab=blog" : ""}`
  const showRecommendation =
    resource.detail_body &&
    resource.detail_body.trim() !== resource.description?.trim()

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6">
      <Link
        href={backHref}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-ipn hover:underline"
      >
        <span aria-hidden="true">←</span> {isBlog ? "All blog posts" : "All resources"}
      </Link>

      <article>
        {image && (
          <div className={`aspect-video w-full overflow-hidden rounded-2xl border border-zinc-200 ${isBenefit ? "bg-white" : "bg-zinc-100"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt={resource.image_alt ?? ""}
              className={`h-full w-full ${isBenefit ? "object-contain" : "object-cover"}`}
            />
          </div>
        )}

        <h1 className="mt-5 text-2xl font-bold leading-tight text-zinc-900">{resource.title}</h1>

        {resourceMetadata.length > 0 && (
          <p className="mt-1.5 text-sm text-zinc-600">{resourceMetadata.join(" · ")}</p>
        )}

        {resource.benefit_note && (
          <p className="mt-3 text-base font-semibold leading-7 text-zinc-900">{resource.benefit_note}</p>
        )}

        {resource.description && (
          <div className="mt-3 max-w-3xl space-y-3 text-base leading-7 text-zinc-700">
            {resource.description.split("\n").filter(Boolean).map((paragraph, index) => (
              <p key={`${index}-${paragraph}`}>{paragraph}</p>
            ))}
          </div>
        )}

        {showRecommendation && (
          <section className="mt-6 max-w-3xl">
            <h2 className="text-lg font-semibold text-zinc-900">Why IPN recommends it</h2>
            <div className="mt-2 space-y-3 text-base leading-7 text-zinc-700">
              {resource.detail_body!.split("\n").filter(Boolean).map((paragraph, index) => (
                <p key={`${index}-${paragraph}`}>{paragraph}</p>
              ))}
            </div>
          </section>
        )}

        <a
          href={resource.url}
          target="_blank"
          rel="noreferrer"
          data-analytics-event="curated_click"
          data-analytics-id={`resource-detail-outbound-${resource.slug}`}
          data-analytics-label={isBlog ? "Read resource" : "Learn more resource"}
          className="btn btn-primary mt-6"
        >
          {isBlog ? "Read the full article" : isBenefit ? "Get this benefit" : "Visit site"}
          <ArrowTopRightOnSquareIcon aria-hidden="true" />
        </a>
      </article>
    </div>
  )
}
