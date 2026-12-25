"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import type { ResourceRecord, ResourceType } from "@/lib/resources/types"

const BLOG_IDEA_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSdp2VmQ9wWNFQLfeOTnK4WTBbWBHq2rmBhoDaGRehfrenedgQ/viewform"

type ResourceTab = {
  id: ResourceType
  label: string
}

type Props = {
  resources: ResourceRecord[]
}

function ExternalLinkIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.7}
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.5 6H18m0 0v4.5M18 6l-7.5 7.5M6.75 6.75h3m-3 0A2.25 2.25 0 0 0 4.5 9v8.25a2.25 2.25 0 0 0 2.25 2.25H15a2.25 2.25 0 0 0 2.25-2.25v-3"
      />
    </svg>
  )
}

function ArrowIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.7}
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
      />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.7}
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
      />
    </svg>
  )
}

function formatResourceDate(value: string | null) {
  if (!value) return null

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value))
}

function resourceImage(resource: ResourceRecord) {
  return resource.thumbnail_url ?? resource.image_url
}

function resourcesByType(resources: ResourceRecord[], type: ResourceType) {
  return resources.filter((resource) => resource.resource_type === type)
}

function resourceTabFromParam(value: string | null): ResourceType {
  if (value === "blog") return "blog_post"
  if (value === "newsletters") return "newsletter"
  if (value === "partners") return "partner"
  return "affiliate_benefit"
}

function resourceTabToParam(value: ResourceType) {
  if (value === "blog_post") return "blog"
  if (value === "newsletter") return "newsletters"
  if (value === "partner") return "partners"
  return "benefits"
}

function ResourceMedia({ resource }: { resource: ResourceRecord }) {
  const image =
    resource.resource_type === "newsletter"
      ? resource.image_url ?? resource.thumbnail_url
      : resourceImage(resource)
  const isBenefit = resource.resource_type === "affiliate_benefit"
  const isPartner = resource.resource_type === "partner"
  const showContain = isBenefit || isPartner
  const wrapperClass = showContain
    ? "aspect-video overflow-hidden border-b border-zinc-200 bg-white sm:rounded-xl sm:border"
    : "aspect-video overflow-hidden bg-zinc-100 sm:rounded-xl"

  if (!image) {
    // No artwork yet: the quiet brand panel, never a lone initial.
    return (
      <div className="relative aspect-video overflow-hidden bg-plum sm:rounded-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/neural/quiet-synapses-full-width.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/ipn-mark-white.png" alt="" className="absolute left-1/2 top-1/2 h-1/4 w-auto -translate-x-1/2 -translate-y-1/2 opacity-90" />
      </div>
    )
  }

  return (
    <div className={wrapperClass}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image}
        alt={resource.image_alt ?? ""}
        className={`h-full w-full ${showContain ? "object-contain" : "object-cover"}`}
      />
    </div>
  )
}

function ResourceMeta({ resource }: { resource: ResourceRecord }) {
  const date = formatResourceDate(resource.published_at)
  const metadata = [date, resource.author, resource.source_name].filter(Boolean)

  if (!metadata.length) return null

  return (
    <p className="mt-2 flex flex-wrap gap-x-4 text-xs text-zinc-500">
      {metadata.map((item) => <span key={item}>{item}</span>)}
    </p>
  )
}

function ResourceCard({ resource }: { resource: ResourceRecord }) {
  const isBlog = resource.resource_type === "blog_post"
  const isNewsletter = resource.resource_type === "newsletter"
  const isBenefit = resource.resource_type === "affiliate_benefit"
  const isPartner = resource.resource_type === "partner"
  const descriptionClamp = isPartner ? "line-clamp-2" : "line-clamp-2 sm:line-clamp-3"

  const body = (
    <article
      className={`flex h-full flex-col overflow-hidden rounded-2xl border bg-white transition sm:p-4 ${
        isBlog
          ? "border-zinc-200 hover:border-ipn/30"
          : "border-zinc-200"
      }`}
    >
      <ResourceMedia resource={resource} />

      <div className="flex flex-1 flex-col p-3 sm:mt-4 sm:p-0">
        <p className="hidden text-sm font-semibold text-ipn sm:block">{resource.category}</p>

        <h3 className="text-base font-semibold leading-snug text-zinc-900 sm:mt-1">
          {resource.title}
        </h3>

        {!isBenefit && (
          <div className="hidden sm:block">
            <ResourceMeta resource={resource} />
          </div>
        )}

        {resource.description && (
          <p className={`mt-1.5 ${descriptionClamp} text-sm leading-5 text-zinc-500 sm:mt-2 sm:leading-6`}>
            {resource.description}
          </p>
        )}

        {resource.benefit_note && (
          <p className="mt-3 hidden text-sm font-semibold leading-6 text-zinc-900 sm:block">
            {resource.benefit_note}
          </p>
        )}

        <div className="mt-auto pt-3 sm:pt-5">
          {isBlog ? (
            <span className="inline-flex items-center gap-2 text-sm font-medium text-ipn">
              Read more
              <ArrowIcon />
            </span>
          ) : isNewsletter ? (
            <span className="inline-flex items-center gap-2 text-sm font-medium text-ipn">
              Read issue
              <ExternalLinkIcon />
            </span>
          ) : isBenefit ? (
            <span className="inline-flex items-center gap-2 text-sm font-medium text-ipn">
              View details
              <ArrowIcon />
            </span>
          ) : (
            <a
              href={resource.url}
              target="_blank"
              rel="noreferrer"
              data-analytics-event="curated_click"
              data-analytics-id={`resource-external-${resource.slug}`}
              data-analytics-label="Resource external link"
              className="btn btn-secondary btn-sm gap-2"
            >
              Learn more
              <ExternalLinkIcon />
            </a>
          )}
        </div>
      </div>
    </article>
  )

  if (isBlog) {
    return (
      <Link
        href={`/dashboard/resources/${resource.slug}`}
        data-analytics-event="curated_click"
        data-analytics-id={`resource-detail-card-${resource.slug}`}
        data-analytics-label="Resource detail card"
        className="block h-full"
      >
        {body}
      </Link>
    )
  }

  if (isNewsletter) {
    return (
      <a
        href={resource.url}
        target="_blank"
        rel="noreferrer"
        data-analytics-event="curated_click"
        data-analytics-id={`newsletter-${resource.slug}`}
        data-analytics-label="Newsletter issue"
        className="block h-full"
      >
        {body}
      </a>
    )
  }

  if (isBenefit) {
    return (
      <Link
        href={`/dashboard/resources/${resource.slug}`}
        data-analytics-event="curated_click"
        data-analytics-id={`resource-detail-card-${resource.slug}`}
        data-analytics-label="Resource detail card"
        className="block h-full"
      >
        {body}
      </Link>
    )
  }

  return body
}

function BlogIdeaCard({ compact = false }: { compact?: boolean }) {
  return (
    <article className={`flex h-full flex-col rounded-2xl bg-ipn-light ${compact ? "p-4" : "p-5"}`}>
      <h3 className="text-base font-semibold text-zinc-900">
        Write for the IPN Blog
      </h3>
      <p className={`mt-2 flex-1 text-sm text-zinc-600 ${compact ? "line-clamp-2 leading-5" : "leading-6"}`}>
        Pitch a research summary, opinion piece, policy essay, integration
        guide or harm reduction article. IPN Blog editors review every pitch.
      </p>
      <a
        href={BLOG_IDEA_FORM_URL}
        target="_blank"
        rel="noreferrer"
        data-analytics-event="curated_click"
        data-analytics-id="resource-blog-pitch-form"
        data-analytics-label="Submit blog pitch"
        className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-ipn"
      >
        Submit a pitch
        <ExternalLinkIcon />
      </a>
    </article>
  )
}

function EmptyTab({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">{body}</p>
    </div>
  )
}

export default function ResourcesHub({ resources }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const activeTab = resourceTabFromParam(searchParams.get("tab"))
  const [blogQuery, setBlogQuery] = useState("")
  const [isCompactMobile, setIsCompactMobile] = useState(false)
  const [visibleResourceCount, setVisibleResourceCount] = useState(3)

  const benefits = resourcesByType(resources, "affiliate_benefit")
  const blogs = resourcesByType(resources, "blog_post")
  const newsletters = resourcesByType(resources, "newsletter")
  const partners = resourcesByType(resources, "partner")

  const tabs: ResourceTab[] = [
    {
      id: "affiliate_benefit",
      label: "Member Benefits",
    },
    {
      id: "blog_post",
      label: "IPN Blog",
    },
    {
      id: "newsletter",
      label: "Newsletters",
    },
    {
      id: "partner",
      label: "Partners",
    },
  ]

  const filteredBlogs = useMemo(() => {
    const query = blogQuery.trim().toLowerCase()
    if (!query) return blogs

    return blogs.filter((blog) => blog.title.toLowerCase().includes(query))
  }, [blogQuery, blogs])
  const visibleBenefits = isCompactMobile ? benefits.slice(0, visibleResourceCount) : benefits
  const visibleBlogs = isCompactMobile ? filteredBlogs.slice(0, visibleResourceCount) : filteredBlogs
  const visibleNewsletters = isCompactMobile ? newsletters.slice(0, visibleResourceCount) : newsletters
  const visiblePartners = isCompactMobile ? partners.slice(0, visibleResourceCount) : partners

  useEffect(() => {
    const query = window.matchMedia("(max-width: 640px)")
    function updateCompactMode() {
      setIsCompactMobile(query.matches)
    }

    updateCompactMode()
    query.addEventListener("change", updateCompactMode)
    return () => query.removeEventListener("change", updateCompactMode)
  }, [])

  function setResourceTab(tab: ResourceType) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("tab", resourceTabToParam(tab))
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-6">

      <div
        role="group"
        aria-label="Resource type"
        className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-200 bg-white p-1"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setResourceTab(tab.id)}
            className={`flex min-h-11 flex-col items-center justify-center rounded-lg px-1.5 py-2 text-xs font-semibold transition min-[380px]:text-sm ${
              activeTab === tab.id
                ? "bg-ipn-soft text-ipn-dark"
                : "text-zinc-600 hover:bg-ipn-light hover:text-ipn"
            }`}
          >
            <span className="sm:hidden">
              {tab.id === "affiliate_benefit" ? "Benefits" : tab.id === "blog_post" ? "Blog" : tab.id === "newsletter" ? "News" : "Partners"}
            </span>
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === "affiliate_benefit" && (
        <section className="flex flex-col gap-4">
          <h2 className="sr-only">Member benefits</h2>
          {benefits.length ? (
            <div className="flex flex-col gap-3 sm:block">
              <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleBenefits.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
              {isCompactMobile && visibleResourceCount < benefits.length && (
                <button
                  type="button"
                  onClick={() => setVisibleResourceCount((count) => count + 3)}
                  className="btn btn-secondary"
                >
                  Show more benefits
                </button>
              )}
            </div>
          ) : (
            <EmptyTab
              title="No member benefits published yet"
              body="Discounts and offers for IPN members will be listed here."
            />
          )}
        </section>
      )}

      {activeTab === "blog_post" && (
        <section className="flex flex-col gap-4">
          <div className="grid gap-3 sm:gap-4 sm:max-w-sm">
            <h2 className="sr-only">IPN Blog</h2>
            <label className="relative block">
              <span className="sr-only">Search blog posts by title</span>
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
                <SearchIcon />
              </span>
                <input
                  value={blogQuery}
                  onChange={(event) => setBlogQuery(event.target.value)}
                  placeholder="Search blog titles"
                  className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-base text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-ipn/40 focus:ring-2 focus:ring-ipn/10 sm:text-sm"
                />
              </label>
          </div>

          {blogs.length ? (
            <div className="flex flex-col gap-3 sm:block">
              <div className="sm:hidden">
                <BlogIdeaCard compact />
              </div>
              <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="hidden sm:block">
                  <BlogIdeaCard />
                </div>
                {visibleBlogs.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
              {isCompactMobile && visibleResourceCount < filteredBlogs.length && (
                <button
                  type="button"
                  onClick={() => setVisibleResourceCount((count) => count + 3)}
                  className="btn btn-secondary"
                >
                  Show more articles
                </button>
              )}
            </div>
          ) : (
            <EmptyTab
              title="No blog posts published yet"
              body="Essays, interviews and research summaries from IPN members will be listed here."
            />
          )}

          {blogs.length > 0 && filteredBlogs.length === 0 && (
            <p className="rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-500">
              No blog posts match that title search.
            </p>
          )}
        </section>
      )}

      {activeTab === "newsletter" && (
        <section className="flex flex-col gap-4">
          <h2 className="sr-only">Newsletters</h2>
          {newsletters.length ? (
            <div className="flex flex-col gap-3 sm:block">
              <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleNewsletters.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
              {isCompactMobile && visibleResourceCount < newsletters.length && (
                <button
                  type="button"
                  onClick={() => setVisibleResourceCount((count) => count + 3)}
                  className="btn btn-secondary"
                >
                  Show more issues
                </button>
              )}
            </div>
          ) : (
            <EmptyTab
              title="No newsletters published yet"
              body="Monthly issues with community news and opportunities will be listed here."
            />
          )}
        </section>
      )}

      {activeTab === "partner" && (
        <section className="flex flex-col gap-4">
          <h2 className="sr-only">Partners</h2>
          {partners.length ? (
            <div className="flex flex-col gap-3 sm:block">
              <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visiblePartners.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
              {isCompactMobile && visibleResourceCount < partners.length && (
                <button
                  type="button"
                  onClick={() => setVisibleResourceCount((count) => count + 3)}
                  className="btn btn-secondary"
                >
                  Show more partners
                </button>
              )}
            </div>
          ) : (
            <EmptyTab
              title="No partners published yet"
              body="Organizations that support IPN will be listed here."
            />
          )}
        </section>
      )}
    </div>
  )
}
