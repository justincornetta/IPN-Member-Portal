/* eslint-disable @typescript-eslint/no-explicit-any -- Browser stand-in for the local member-experience preview only. */
// Client components talk to the same in-memory database through local QA
// routes, so profile edits and photo uploads behave like the real portal.
import { QueryBuilder } from "./engine"

async function post(path: string, body: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  return response.json()
}

export function createClient() {
  return {
    from: (table: string) => new QueryBuilder(table, payload => post("/api/qa/db", payload)),
    rpc: (name: string, args: Record<string, unknown> = {}) => post("/api/qa/rpc", { name, args }),
    auth: {
      getUser: () => post("/api/qa/session", {}),
      getSession: async () => {
        const { data } = await post("/api/qa/session", {})
        return { data: { session: data.user ? { user: data.user } : null }, error: null }
      },
      updateUser: async () => post("/api/qa/session", {}),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null }),
    },
    storage: {
      from(bucket: string) {
        return {
          async upload(path: string, file: Blob, options?: { contentType?: string }) {
            const response = await fetch(`/api/qa/storage/${bucket}/${path}`, {
              method: "POST",
              headers: { "Content-Type": options?.contentType ?? file.type ?? "application/octet-stream" },
              body: file,
            })
            return response.ok
              ? { data: { path, fullPath: `${bucket}/${path}` }, error: null }
              : { data: null, error: { message: "Upload failed in local preview" } }
          },
          getPublicUrl(path: string) {
            return { data: { publicUrl: `/api/qa/storage/${bucket}/${path}` } }
          },
          async remove() {
            return { data: [], error: null }
          },
        }
      },
    },
  } as any
}
