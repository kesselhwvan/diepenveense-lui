/** One notice for one phone, as `collect_push` in the database gives it. */
export interface PushRow {
  endpoint: string
  p256dh: string
  auth: string
  kind: string
  group_name: string
  actor_name: string | null
  description: string | null
  cents: number | null
  path: string
}

/** What `public/push-sw.js` shows, and the page that a tap opens. */
export interface PushMessage {
  title: string
  body: string
  path: string
}

function euros(cents: number): string {
  return `€${(cents / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Keep the wording in step with src/features/notices/describe.ts. */
export function toMessage(row: PushRow): PushMessage {
  const actor = row.actor_name ?? 'Iemand'
  return { title: row.group_name, body: describe(row, actor, row.cents ?? 0), path: row.path }
}

function describe({ kind, description }: PushRow, actor: string, cents: number): string {
  switch (kind) {
    case 'added':
      return `${actor} heeft je toegevoegd.`
    case 'ready':
      return 'Iedereen is klaar. Jullie kunnen verrekenen.'
    case 'expense':
      return `${actor} heeft ${description || 'een uitgave'} toegevoegd. Jouw deel: ${euros(cents)}.`
    case 'settled':
      if (cents === 0) return 'Verrekend. Je hoeft niets te betalen.'
      return cents < 0
        ? `Verrekend. Jij betaalt ${euros(-cents)}.`
        : `Verrekend. Jij krijgt ${euros(cents)} terug.`
    default:
      return 'Er is iets nieuws.'
  }
}
