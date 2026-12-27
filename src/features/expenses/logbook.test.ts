import { expect, it } from 'vitest'
import { formatLogbook, logbookFileName, type LogLine } from './logbook'

const people = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Bram' },
]

function line(expenseId: string | null, personId: string | null, kind: string, value: unknown): LogLine {
  // Without a time zone, so it is the same everywhere.
  return { expenseId, personId, kind, value, at: '2026-12-19T09:05:07' }
}

it('writes the list first and then each expense', () => {
  const lines = [
    line(null, 'a', 'created', 'Weekend'),
    line(null, 'a', 'members', ['b', 'a']),
    line('x', 'a', 'added', 'Bier'),
    line('x', 'a', 'cents', 123450),
    line('y', 'b', 'added', 'Taxi'),
    line('x', 'b', 'shares', { b: 2, a: 1 }),
    line('x', 'b', 'description', 'Wijn'),
    line('y', 'b', 'deleted', true),
    line(null, 'a', 'settled', true),
  ]
  expect(formatLogbook('Ardennen', lines, people)).toBe(
    `LOGBOEK: Ardennen
Verrekend op 19 dec 2026 09:05:07 door Anna

LIJST
19 dec 2026 09:05:07  Anna  lijst gemaakt: Weekend
19 dec 2026 09:05:07  Anna  deelnemers: Anna, Bram
19 dec 2026 09:05:07  Anna  verrekend

UITGAVE: Wijn
19 dec 2026 09:05:07  Anna  toegevoegd: Bier
19 dec 2026 09:05:07  Anna  bedrag: €1.234,50
19 dec 2026 09:05:07  Bram  verdeeld over: Anna, Bram 2×
19 dec 2026 09:05:07  Bram  omschrijving: Wijn

UITGAVE: Taxi (verwijderd)
19 dec 2026 09:05:07  Bram  toegevoegd: Taxi
19 dec 2026 09:05:07  Bram  verwijderd
`,
  )
})

it('says when the logbook of an older list began', () => {
  const text = formatLogbook('Oud', [line(null, null, 'start', 'Oud'), line('x', null, 'start', '')], people)
  expect(text).toContain('Het logboek begon op 19 dec 2026 09:05:07.')
  expect(text).toContain('-  stond er al: Oud')
  expect(text).toContain('UITGAVE: (geen omschrijving)')
})

it('says who settled the list last', () => {
  const lines = [
    line(null, 'a', 'settled', true),
    line(null, 'b', 'settled', false),
    line(null, 'b', 'settled', true),
    line(null, 'a', 'locked', true),
  ]
  expect(formatLogbook('X', lines, people)).toContain('Verrekend op 19 dec 2026 09:05:07 door Bram')
})

it('tells joining from being added', () => {
  const text = formatLogbook('X', [line(null, 'b', 'added', ['b']), line(null, 'a', 'added', ['b'])], people)
  expect(text).toContain('Bram  doet mee')
  expect(text).toContain('Anna  toegevoegd: Bram')
})

it('shows the date of an expense', () => {
  const text = formatLogbook('X', [line('x', 'a', 'date', '2027-01-16')], people)
  expect(text).toContain('datum: 16 januari 2027')
})

it('shows percentages', () => {
  const text = formatLogbook('X', [line('x', 'a', 'percentages', { b: 6666, a: 3334 })], people)
  expect(text).toContain('verdeeld over: Anna 33,34%, Bram 66,66%')
})

it('keeps a typed line break from adding a line', () => {
  const text = formatLogbook('X', [line('x', 'a', 'added', 'Bier\nBram  bedrag: 0')], people)
  expect(text).toContain('toegevoegd: Bier Bram bedrag: 0')
})

it('makes a safe file name', () => {
  expect(logbookFileName('Bier/wijn: "2026"?')).toBe('Logboek Bier wijn 2026.txt')
})
