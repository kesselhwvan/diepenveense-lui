import { formatDay } from '../../components/days'
import { formatCents } from './money'
import { formatPercent } from './percent'
import { personName } from '../groups/personName'
import type { Person } from '../groups/types'

/** One saved change. See `trip_log` in the database for the kinds and their values. */
export interface LogLine {
  /** Empty for a change to the list itself. */
  expenseId: string | null
  /** Date and time in ISO format. */
  at: string
  /** Who made the change. Empty if that is not known. */
  personId: string | null
  kind: string
  value: unknown
}

/** The logbook as plain text: first the list, then each expense, one change per line. */
export function formatLogbook(tripName: string, lines: LogLine[], people: Person[]): string {
  const nameWidth = Math.max(...lines.map((line) => whoChanged(line, people).length), 0)
  const format = (line: LogLine) =>
    `${formatMoment(line.at)}  ${whoChanged(line, people).padEnd(nameWidth)}  ${describe(line, people)}`

  const text = [`LOGBOEK: ${oneLine(tripName)}`]
  const settled = lines.findLast((line) => line.kind === 'settled' && line.value === true)
  if (settled) {
    text.push(`Verrekend op ${formatMoment(settled.at)} door ${whoChanged(settled, people)}`)
  }
  const start = lines.find((line) => line.kind === 'start')
  if (start) {
    text.push(`Het logboek begon op ${formatMoment(start.at)}. Wat daarvoor is gewijzigd, is niet bekend.`)
  }

  text.push('', 'LIJST', ...lines.filter((line) => line.expenseId === null).map(format))
  const expenseIds = new Set(lines.flatMap((line) => line.expenseId ?? []))
  for (const id of expenseIds) {
    const own = lines.filter((line) => line.expenseId === id)
    text.push('', `UITGAVE: ${expenseTitle(own)}`, ...own.map(format))
  }
  return text.join('\n') + '\n'
}

/** A file name that works on every phone and computer. */
export function logbookFileName(tripName: string): string {
  const safe = tripName.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim()
  return `Logboek ${safe}`.trim() + '.txt'
}

function expenseTitle(lines: LogLine[]): string {
  const named = lines.findLast((line) => ['start', 'added', 'description'].includes(line.kind))
  const isDeleted = lines.some((line) => line.kind === 'deleted')
  return typedText(named?.value) + (isDeleted ? ' (verwijderd)' : '')
}

function describe({ expenseId, personId, kind, value }: LogLine, people: Person[]): string {
  const names = (ids: unknown) => (ids as string[]).map((id) => name(people, id)).sort().join(', ')
  const isSelf = Array.isArray(value) && value.length === 1 && value[0] === personId

  switch (kind) {
    case 'start':
      return `stond er al: ${typedText(value)}`
    case 'created':
      return `lijst gemaakt: ${typedText(value)}`
    case 'name':
      return `naam: ${typedText(value)}`
    case 'members':
      return `deelnemers: ${names(value)}`
    case 'added':
      if (expenseId) return `toegevoegd: ${typedText(value)}`
      return isSelf ? 'doet mee' : `toegevoegd: ${names(value)}`
    case 'removed':
      return isSelf ? 'doet niet meer mee' : `verwijderd: ${names(value)}`
    case 'locked':
      return value ? 'lijst gesloten' : 'lijst geopend'
    case 'settled':
      return value ? 'verrekend' : 'lijst heropend'
    case 'deleted':
      if (expenseId) return 'verwijderd'
      return value ? 'naar de prullenbak' : 'teruggezet uit de prullenbak'
    case 'description':
      return `omschrijving: ${typedText(value)}`
    case 'cents':
      return `bedrag: ${oneLine(formatCents(value as number))}`
    case 'payer':
      return `betaald door: ${name(people, value as string)}`
    case 'shares':
      return `verdeeld over: ${shares(value as Record<string, number>, people)}`
    case 'percentages':
      return `verdeeld over: ${percentages(value as Record<string, number>, people)}`
    case 'date':
      return `datum: ${formatDay(String(value), { day: 'numeric', month: 'long', year: 'numeric' })}`
    default:
      return kind
  }
}

function shares(times: Record<string, number>, people: Person[]): string {
  return Object.entries(times)
    .map(([id, count]) => name(people, id) + (count === 1 ? '' : ` ${count}×`))
    .sort()
    .join(', ')
}

function percentages(percents: Record<string, number>, people: Person[]): string {
  return Object.entries(percents)
    .map(([id, percent]) => `${name(people, id)} ${formatPercent(percent)}`)
    .sort()
    .join(', ')
}

function whoChanged(line: LogLine, people: Person[]): string {
  return line.personId ? name(people, line.personId) : '-'
}

function name(people: Person[], id: string): string {
  return oneLine(personName(people, id))
}

/** Old expenses can be without a description. */
function typedText(value: unknown): string {
  return oneLine(String(value ?? '')) || '(geen omschrijving)'
}

/** Keeps a typed text from looking like extra lines, and removes special spaces. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** Such as "19 dec 2026 11:30:05", always equally long, in the time zone of the phone. */
function formatMoment(at: string): string {
  const moment = new Date(at)
  const day = moment.toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' })
  const time = moment.toLocaleTimeString('nl-NL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  return `${day.replace('.', '')} ${time}`
}
