"use client"

import { useCallback, useEffect, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"

function writeParam(pathname: string, name: string, value: string, fallback: string) {
  // Read the live URL so two updates in one event never overwrite each other.
  const params = new URLSearchParams(window.location.search)
  if (value === fallback) params.delete(name)
  else params.set(name, value)
  const query = params.toString()
  const next = query ? `${pathname}?${query}` : pathname
  if (next !== `${window.location.pathname}${window.location.search}`) {
    window.history.replaceState(null, "", next)
  }
}

/**
 * One piece of page state (a tab or a filter) kept in the address bar, so
 * refresh, back and shared links restore it. The default value is left out of
 * the URL. history.replaceState is Next's documented way to change search
 * params without a server round trip.
 */
export function useUrlParam(name: string, fallback: string) {
  const pathname = usePathname()
  const value = useSearchParams().get(name) ?? fallback
  const setValue = useCallback(
    (next: string) => writeParam(pathname, name, next, fallback),
    [fallback, name, pathname],
  )
  return [value, setValue] as const
}

/** Search text: typed into local state at once, copied to the URL after a short pause. */
export function useUrlSearch(name = "q") {
  const pathname = usePathname()
  const initial = useSearchParams().get(name) ?? ""
  const [value, setValue] = useState(initial)

  useEffect(() => {
    const timer = window.setTimeout(() => writeParam(pathname, name, value.trim(), ""), 300)
    return () => window.clearTimeout(timer)
  }, [name, pathname, value])

  return [value, setValue] as const
}
