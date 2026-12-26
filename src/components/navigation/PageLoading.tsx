export default function PageLoading({ title = "Loading page", kind = "page" }: {
  title?: string
  kind?: "page" | "community" | "events"
}) {
  return (
    <section aria-busy="true" aria-label={title} className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">{title}</h1>
      <p role="status" className="sr-only">Loading, please wait…</p>
      <div aria-hidden="true" className="mt-5 motion-safe:animate-pulse">
        {kind !== "page" && <div className="mb-5 h-11 max-w-md rounded-xl bg-zinc-200/70" />}
        {kind === "community" ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 9 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4">
                <div className="h-14 w-14 flex-none rounded-full bg-zinc-200/70" />
                <div className="flex-1">
                  <div className="h-4 w-2/3 rounded bg-zinc-200/70" />
                  <div className="mt-2.5 h-3 w-1/2 rounded bg-zinc-100" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-3 sm:flex-row">
                <div className="aspect-video w-full flex-none rounded-xl bg-zinc-200/70 sm:w-72" />
                <div className="flex-1 py-2">
                  <div className="h-3 w-1/3 rounded bg-zinc-100" />
                  <div className="mt-3 h-5 w-2/3 rounded bg-zinc-200/70" />
                  <div className="mt-3 h-3 w-1/2 rounded bg-zinc-100" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
