"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline"
import EmptyState from "@/components/ui/EmptyState"
import SearchField from "@/components/ui/SearchField"
import { useUrlParam, useUrlSearch } from "@/lib/use-url-param"
import type { ResourceRecord, ResourceType } from "@/lib/resources/types"

const BLOG_IDEA_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSdp2VmQ9wWNFQLfeOTnK4WTBbWBHq2rmBhoDaGRehfrenedgQ/viewform"

type Props = {
  resources: ResourceRecord[]
}

/** Phones start with a few items; larger screens show the whole grid. */
const PHONE_PAGE = 6

const TABS: { id: ResourceType; label: string; empty: string }[] = [
  { id: "affiliate_benefit", label: "Member benefits", empty: "No member benefits right now." },
  { id: "blog_post", label: "Blog", empty: "No blog posts yet." },
  { id: "newsletter", label: "Newsletters", empty: "No newsletters yet." },
  { id: "partner", label: "Partners", empty: "No partners listed yet." },
]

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
    ? "aspect-video overflow-hidden rounded-xl border border-zinc-200 bg-white"
    : "aspect-video overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100"

  if (!image) {
    // No artwork yet: the quiet brand panel, never a lone initial.
    return (
      <div className="relative aspect-video overflow-hidden rounded-xl bg-plum">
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
        loading="lazy"
        className={`h-full w-full ${showContain ? "object-contain" : "object-cover"}`}
      />
    </div>
  )
}

/** The picture and title are the link. Articles and benefits open here; newsletters and partners open their own site. */
function ResourceCard({ resource }: { resource: ResourceRecord }) {
  const type = resource.resource_type
  const opensHere = type === "blog_post" || type === "affiliate_benefit"
  const meta = [formatResourceDate(resource.published_at), resource.author].filter(Boolean).join(" · ")

  const body = (
    <article>
      <ResourceMedia resource={resource} />
      <h2 className="mt-3 text-base font-semibold leading-snug text-zinc-900 group-hover:text-ipn">
        {resource.title}
        {!opensHere && (
          <>
            <ArrowTopRightOnSquareIcon className="ml-1.5 inline h-4 w-4 align-[-2px] text-zinc-500" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </>
        )}
      </h2>
      {meta && <p className="mt-1 text-sm text-zinc-600">{meta}</p>}
      {resource.benefit_note && (
        <p className="mt-1 text-[15px] font-medium leading-6 text-zinc-800">{resource.benefit_note}</p>
      )}
      {resource.description && (
        <p className="mt-1 line-clamp-2 text-sm leading-6 text-zinc-600">{resource.description}</p>
      )}
    </article>
  )

  if (opensHere) {
    return (
      <Link
        href={`/dashboard/resources/${resource.slug}`}
        data-analytics-event="curated_click"
        data-analytics-id={`resource-detail-card-${resource.slug}`}
        data-analytics-label="Resource detail card"
        className="group block"
      >
        {body}
      </Link>
    )
  }

  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noreferrer"
      data-analytics-event="curated_click"
      data-analytics-id={type === "newsletter" ? `newsletter-${resource.slug}` : `resource-external-${resource.slug}`}
      data-analytics-label={type === "newsletter" ? "Newsletter issue" : "Resource external link"}
      className="group block"
    >
      {body}
    </a>
  )
}

export default function ResourcesHub({ resources }: Props) {
  const [tabParam, setTabParam] = useUrlParam("tab", "benefits")
  const activeTab = resourceTabFromParam(tabParam)
  const [blogQuery, setBlogQuery] = useUrlSearch()
  const [visibleCount, setVisibleCount] = useState(PHONE_PAGE)

  const tab = TABS.find((item) => item.id === activeTab) ?? TABS[0]
  const items = resourcesByType(resources, activeTab)
  const query = activeTab === "blog_post" ? blogQuery.trim().toLowerCase() : ""
  const matches = query ? items.filter((item) => item.title.toLowerCase().includes(query)) : items

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Resource type" className="tab-row">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={activeTab === item.id}
            onClick={() => {
              setTabParam(resourceTabToParam(item.id))
              setVisibleCount(PHONE_PAGE)
            }}
            className="tab"
          >
            {item.label}
          </button>
        ))}
      </div>

      {activeTab === "blog_post" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchField
            label="Search blog posts by title"
            placeholder="Search titles"
            value={blogQuery}
            onChange={setBlogQuery}
            className="min-w-0 flex-1 sm:max-w-72"
          />
          <a
            href={BLOG_IDEA_FORM_URL}
            target="_blank"
            rel="noreferrer"
            data-analytics-event="curated_click"
            data-analytics-id="resource-blog-pitch-form"
            data-analytics-label="Submit blog pitch"
            className="btn btn-secondary"
          >
            Pitch an article
            <ArrowTopRightOnSquareIcon aria-hidden="true" />
          </a>
        </div>
      )}

      {matches.length ? (
        <>
          <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {matches.map((resource, index) => (
              <div key={resource.id} className={index >= visibleCount ? "min-w-0 max-sm:hidden" : "min-w-0"}>
                <ResourceCard resource={resource} />
              </div>
            ))}
          </div>
          {visibleCount < matches.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + PHONE_PAGE)}
              className="btn btn-secondary sm:hidden"
            >
              Show more
            </button>
          )}
        </>
      ) : query ? (
        <EmptyState title="No blog posts match that search.">
          <button type="button" onClick={() => setBlogQuery("")} className="btn btn-secondary btn-sm">
            Clear search
          </button>
        </EmptyState>
      ) : (
        <EmptyState title={tab.empty} />
      )}
    </div>
  )
}
