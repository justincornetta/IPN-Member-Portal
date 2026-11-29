/* eslint-disable @typescript-eslint/no-explicit-any -- Fake Supabase client for the local member-experience preview only. */
import { cookies } from "next/headers"
import { QueryBuilder, executeQuery, nextId, qaState, runRpc } from "./engine"

export const QA_COOKIE = "qa-user"

function profileUser(id: string | undefined) {
  if (!id) return null
  const profile = qaState().tables.profiles?.find(row => row.id === id)
  if (!profile) return null
  return {
    id: profile.id,
    aud: "authenticated",
    role: "authenticated",
    email: profile.email,
    email_confirmed_at: profile.created_at,
    app_metadata: { provider: "email" },
    user_metadata: { first_name: profile.first_name, last_name: profile.last_name, ...metadataFor(profile.id) },
    created_at: profile.created_at,
  }
}

/** Account metadata the app writes with auth.updateUser, kept per fictional member. */
function metadataFor(id: string) {
  return qaState().tables.auth_metadata?.find(row => row.user_id === id)?.data ?? {}
}

function saveMetadata(id: string, data: Record<string, unknown>) {
  const tables = qaState().tables
  tables.auth_metadata ??= []
  const row = tables.auth_metadata.find(entry => entry.user_id === id)
  if (row) row.data = { ...row.data, ...data }
  else tables.auth_metadata.push({ user_id: id, data: { ...data } })
}

async function cookieUserId() {
  try {
    return (await cookies()).get(QA_COOKIE)?.value
  } catch {
    return undefined
  }
}

async function setSessionCookie(id: string | null) {
  try {
    const jar = await cookies()
    if (id) jar.set(QA_COOKIE, id, { path: "/", httpOnly: false, sameSite: "lax" })
    else jar.delete(QA_COOKIE)
  } catch {
    // Server Components cannot set cookies; actions and route handlers can.
  }
}

function storage() {
  return {
    from(bucket: string) {
      return {
        async upload(path: string, body: Blob | ArrayBuffer | Uint8Array, options?: { contentType?: string }) {
          const bytes = body instanceof Blob ? new Uint8Array(await body.arrayBuffer()) : new Uint8Array(body as ArrayBuffer)
          const type = options?.contentType ?? (body instanceof Blob ? body.type : "application/octet-stream")
          qaState().files.set(`${bucket}/${path}`, { type, body: bytes })
          return { data: { path, fullPath: `${bucket}/${path}` }, error: null }
        },
        getPublicUrl(path: string) {
          return { data: { publicUrl: `/api/qa/storage/${bucket}/${path}` } }
        },
        async remove(paths: string[]) {
          for (const path of paths) qaState().files.delete(`${bucket}/${path}`)
          return { data: [], error: null }
        },
        async list() {
          return { data: [], error: null }
        },
      }
    },
  }
}

export function makeServerClient(options: { userId?: string; privileged?: boolean } = {}) {
  const run = async (payload: any) => executeQuery(payload)
  const client: any = {
    from: (tableName: string) => new QueryBuilder(tableName, run),
    rpc: async (name: string, args: Record<string, unknown> = {}) => runRpc(name, args),
    storage: storage(),
    auth: {
      async getUser() {
        const user = profileUser(options.userId ?? (await cookieUserId()))
        return { data: { user }, error: user ? null : { name: "AuthSessionMissingError", message: "Auth session missing!", status: 400 } }
      },
      async getSession() {
        const user = profileUser(options.userId ?? (await cookieUserId()))
        return { data: { session: user ? { user, access_token: "qa", refresh_token: "qa" } : null }, error: null }
      },
      async signUp({ email, options: signUpOptions }: { email: string; password: string; options?: { data?: Record<string, any> } }) {
        const tables = qaState().tables
        if (tables.profiles.some(row => row.email?.toLowerCase() === email.toLowerCase())) {
          return { data: { user: null, session: null }, error: { name: "AuthApiError", message: "User already registered", status: 422 } }
        }
        const id = nextId("uuid")
        const metadata = signUpOptions?.data ?? {}
        const created = new Date().toISOString()
        // Mirrors the handle_new_user trigger, which copies sign-up metadata into profiles.
        tables.profiles.push({
          id, email: null, ...metadata, bio: null, interest_tags: [], linkedin_url: null, whatsapp_url: null,
          avatar_url: null, is_discoverable: true, share_location: true, role: "member", admin_role: null, team: null,
          is_banned: false, mailchimp_status: "unknown", created_at: created, updated_at: created,
        })
        tables.profiles.at(-1)!.email = email
        await setSessionCookie(id)
        const user = profileUser(id)
        return { data: { user, session: { user, access_token: "qa", refresh_token: "qa" } }, error: null }
      },
      async signInWithPassword({ email }: { email: string; password: string }) {
        const profile = qaState().tables.profiles.find(row => row.email?.toLowerCase() === email.trim().toLowerCase())
        if (!profile) return { data: { user: null, session: null }, error: { name: "AuthApiError", message: "Invalid login credentials", status: 400 } }
        await setSessionCookie(profile.id)
        const user = profileUser(profile.id)
        return { data: { user, session: { user } }, error: null }
      },
      async signOut() {
        await setSessionCookie(null)
        return { error: null }
      },
      async updateUser(attributes: { data?: Record<string, unknown> } = {}) {
        const id = options.userId ?? (await cookieUserId())
        if (id && attributes.data) saveMetadata(id, attributes.data)
        const user = profileUser(id)
        return { data: { user }, error: null }
      },
      async exchangeCodeForSession() { return { data: { session: null, user: null }, error: null } },
      async verifyOtp() { return { data: { session: null, user: null }, error: null } },
      async resetPasswordForEmail() { return { data: {}, error: null } },
      admin: {
        async deleteUser(id: string) {
          const tables = qaState().tables
          tables.profiles = tables.profiles.filter(row => row.id !== id)
          return { data: {}, error: null }
        },
        async getUserById(id: string) { return { data: { user: profileUser(id) }, error: null } },
        async listUsers() {
          return { data: { users: qaState().tables.profiles.map(row => profileUser(row.id)) }, error: null }
        },
      },
    },
  }
  if (options.privileged) client.__privileged = true
  return client
}

export async function createClient() {
  return makeServerClient()
}

export function createAdminClient() {
  return makeServerClient({ privileged: true })
}
