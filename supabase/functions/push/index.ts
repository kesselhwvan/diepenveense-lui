// Sends push notifications. The database calls this with the number of a job;
// see `private.start_push`. The app asks only for the public key.
import { toMessage, type PushRow } from './message.ts'
import { readSender, sendPush } from './webPush.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Promise<Response>): void
}

/** Push services want to know whom to contact about problems. */
const contact = 'https://kesselhwvan.github.io/diepenveense-lui/'

async function call<Result>(name: string, parameters: unknown): Promise<Result> {
  const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}')
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: keys.default, 'Content-Type': 'application/json' },
    body: JSON.stringify(parameters),
  })
  if (!response.ok) throw new Error(`${name} failed with ${response.status}`)
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as Result
}

async function send(job: string, senderKeys: string): Promise<void> {
  const rows = await call<PushRow[]>('collect_push', { p_job: job })
  if (rows.length === 0) return
  const sender = await readSender(senderKeys)
  const gone: string[] = []
  await Promise.all(
    rows.map(async (row) => {
      try {
        const { status } = await sendPush(JSON.stringify(toMessage(row)), row, sender, contact)
        // The app was removed from the phone, or notifications were turned off there.
        if (status === 404 || status === 410) gone.push(row.endpoint)
        // Without the address, which is private.
        else if (status >= 300) console.error(`${new URL(row.endpoint).hostname} answered ${status}`)
      } catch (error) {
        console.error(`${new URL(row.endpoint).hostname} failed: ${(error as Error).name}`)
      }
    }),
  )
  if (gone.length > 0) await call('forget_push_phones', { p_job: job, p_endpoints: gone })
}

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

Deno.serve(async (request) => {
  const keys = Deno.env.get('VAPID_KEYS')
  const headers = { 'Access-Control-Allow-Origin': '*' }
  if (!keys) return new Response('Not set up yet.', { status: 503, headers })
  if (request.method === 'GET') {
    return Response.json({ publicKey: keys.split('.')[0] }, { headers })
  }
  if (request.method !== 'POST') return new Response(null, { status: 405, headers })

  const { job } = await request.json().catch(() => ({}))
  if (typeof job !== 'string' || !uuid.test(job)) return new Response(null, { status: 400 })
  await send(job, keys)
  return new Response(null, { status: 204 })
})
