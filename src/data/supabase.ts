import { AuthClient } from '@supabase/auth-js'
import { PostgrestClient } from '@supabase/postgrest-js'
import { recall } from '../storage'
import { isAsMember } from './asMember'

// Both values are public: the security rules in the database protect the data.
// Never put the secret key here. The variables are only for testing.
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://rtzlznezfsqdtoqqriko.supabase.co'
const publishableKey =
  import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_yOGHlOpghgNV1GZUqjk5UA_ogvBmMxF'

// Only the parts of the Supabase library that the app needs. The complete
// library (`@supabase/supabase-js`) makes the app a fifth larger to download.
// Only files in src/data may use these.

/** Where the Edge Functions are. */
export const functionsUrl = `${url}/functions/v1`

/** The name that the complete library uses too. Changing it logs everyone out. */
const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

export const auth = new AuthClient({
  url: `${url}/auth/v1`,
  headers: { apikey: publishableKey },
  storageKey,
  detectSessionInUrl: false,
})

export const db = new PostgrestClient(`${url}/rest/v1`, { fetch: fetchAsCurrentUser })

/** Loads this part only when it is needed, so the app itself starts as fast as without it. */
export async function openRealtime() {
  const { RealtimeClient } = await import('@supabase/realtime-js')
  const client = new RealtimeClient(`${url.replace(/^http/, 'ws')}/realtime/v1`, {
    params: { apikey: publishableKey },
    accessToken: async () => (await auth.getSession()).data.session?.access_token ?? null,
  })
  await client.setAuth()
  return client
}

/** Tells this open app from others. The database repeats it in its signal for a change. */
export const appId = Math.random().toString(36).slice(2)

async function fetchAsCurrentUser(input: RequestInfo | URL, init?: RequestInit) {
  const { data } = await auth.getSession()
  const headers = new Headers(init?.headers)
  headers.set('apikey', publishableKey)
  headers.set('Authorization', `Bearer ${data.session?.access_token ?? publishableKey}`)
  headers.set('x-app', appId)
  if (isAsMember()) headers.set('x-as-member', '1')
  // A change goes on if someone closes the app right after saving.
  return fetch(input, { ...init, headers, keepalive: init?.method === 'POST' })
}

/** Whether someone logged in on this device before. Does not wait for the server. */
export function hasStoredLogin(): boolean {
  return recall(storageKey) !== undefined
}

/** The address that someone logged in with on this device. Does not wait for the server. */
export function getStoredEmail(): string | undefined {
  return recall<{ user?: { email?: string } }>(storageKey)?.user?.email
}

/** Runs one of the functions in the database, which make all changes. */
export async function call<Result = void>(
  name: string,
  parameters: Record<string, unknown>,
): Promise<Result> {
  const { data } = await db.rpc(name, parameters).throwOnError()
  return data as Result
}

// The server never sends more rows than this at once.
const pageSize = 1000

/** Reads all rows of a query, also if there are more than the server sends at once. */
export async function readAll<Row>(
  readPage: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<Row[]> {
  const rows: Row[] = []
  while (true) {
    const { data, error } = await readPage(rows.length, rows.length + pageSize - 1)
    if (error) throw error
    const page = data as Row[]
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
}
