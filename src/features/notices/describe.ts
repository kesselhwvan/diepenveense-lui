import { formatDay, formatShortDays } from '../../components/days'
import { formatCents } from '../expenses/money'
import type { Notice } from './types'

/**
 * The text around the name of the list or date poll. Keep the wording in step
 * with the push notifications: supabase/functions/push/message.ts.
 */
export function describeNotice({ kind, actorName, description, cents, picked }: Notice): { before: string; after: string } {
  const actor = actorName ?? 'Iemand'
  switch (kind) {
    default:
      // A kind from a newer version of the app.
      return { before: 'Er is iets nieuws bij ', after: '.' }
    case 'added':
      return { before: `${actor} heeft je toegevoegd aan `, after: '' }
    case 'ready':
      return { before: 'Iedereen is klaar met ', after: '. Jullie kunnen verrekenen.' }
    case 'settled':
      return { before: '', after: ` is verrekend. ${describeResult(cents ?? 0)}` }
    case 'picked':
      return {
        before: '',
        after: picked ? ` is geprikt: ${formatShortDays(picked.day, picked.days)}.` : ' is geprikt.',
      }
    case 'expense':
      return {
        before: `${actor} heeft ${description || 'een uitgave'} toegevoegd aan `,
        after: `. Jouw deel: ${formatCents(cents ?? 0)}.`,
      }
  }
}

function describeResult(cents: number): string {
  if (cents === 0) return 'Je hoeft niets te betalen.'
  return cents < 0
    ? `Jij betaalt ${formatCents(-cents)}.`
    : `Jij krijgt ${formatCents(cents)} terug.`
}

/** The page to open: after settling, the one with who pays whom. */
export function noticePath({ kind, service, groupId }: Notice): string {
  return `/${service}/${groupId}${kind === 'settled' ? '/settlement' : ''}`
}

const minute = 60 * 1000

/** Such as "5 min geleden", "gisteren" or "9 januari". */
export function formatAgo(at: string, now: Date): string {
  const then = new Date(at)
  const minutes = Math.floor((now.getTime() - then.getTime()) / minute)
  if (minutes < 1) return 'zojuist'
  if (minutes < 60) return `${minutes} min geleden`

  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
  // Rounded, because a day can have 23 or 25 hours.
  const days = Math.round((startOfDay(now).getTime() - startOfDay(then).getTime()) / (24 * 60 * minute))
  if (days === 0) return `${Math.floor(minutes / 60)} uur geleden`
  if (days === 1) return 'gisteren'
  if (days < 7) return `${days} dagen geleden`
  const day = `${then.getFullYear()}-${pad(then.getMonth() + 1)}-${pad(then.getDate())}`
  return formatDay(day, { day: 'numeric', month: 'long' })
}

function pad(number: number): string {
  return String(number).padStart(2, '0')
}
