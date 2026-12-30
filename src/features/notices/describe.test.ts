import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { describeNotice, formatAgo, noticePath } from './describe'
import type { Notice } from './types'

const notice: Notice = {
  id: 1,
  kind: 'added',
  service: 'expenses',
  groupId: 'x',
  groupName: 'Reis',
  actorName: 'Anna',
  description: null,
  cents: null,
  picked: null,
  at: '2027-01-09T12:00:00',
  seen: false,
}

// The year is only there if it is another one.
beforeEach(() => void vi.useFakeTimers({ now: new Date(2027, 0, 9) }))
afterEach(() => void vi.useRealTimers())

function text(changed: Partial<Notice>): string {
  const { before, after } = describeNotice({ ...notice, ...changed })
  return `${before}Reis${after}`
}

it('says what happened', () => {
  expect(text({})).toBe('Anna heeft je toegevoegd aan Reis')
  expect(text({ actorName: null })).toBe('Iemand heeft je toegevoegd aan Reis')
  expect(text({ kind: 'ready' })).toBe('Iedereen is klaar met Reis. Jullie kunnen verrekenen.')
  expect(text({ kind: 'settled', cents: -2900 })).toBe('Reis is verrekend. Jij betaalt €29,00.')
  expect(text({ kind: 'settled', cents: 105400 })).toBe('Reis is verrekend. Jij krijgt €1.054,00 terug.')
  expect(text({ kind: 'expense', cents: 400, description: 'Bier' })).toBe(
    'Anna heeft Bier toegevoegd aan Reis. Jouw deel: €4,00.',
  )
  expect(text({ kind: 'picked', picked: { day: '2027-03-13', days: 2 } })).toBe(
    'Reis is geprikt: za 13 t/m zo 14 mrt.',
  )
  expect(text({ kind: 'picked' })).toBe('Reis is geprikt.')
  expect(text({ kind: 'later' as Notice['kind'] })).toBe('Er is iets nieuws bij Reis.')
  expect(text({ kind: 'settled', cents: 0 })).toBe('Reis is verrekend. Je hoeft niets te betalen.')
})

it('opens the page that it is about', () => {
  expect(noticePath(notice)).toBe('/expenses/x')
  expect(noticePath({ ...notice, service: 'dates' })).toBe('/dates/x')
  expect(noticePath({ ...notice, kind: 'settled' })).toBe('/expenses/x/settlement')
})

// Without a time zone, so it is the same everywhere.
it.each([
  ['2027-01-09T11:59:30', 'zojuist'],
  ['2027-01-09T12:00:30', 'zojuist'],
  ['2027-01-09T11:59:00', '1 min geleden'],
  ['2027-01-09T11:00:01', '59 min geleden'],
  ['2027-01-09T11:00:00', '1 uur geleden'],
  ['2027-01-09T10:01:00', '1 uur geleden'],
  ['2027-01-09T00:00:00', '12 uur geleden'],
  ['2027-01-08T23:59:00', 'gisteren'],
  ['2027-01-07T12:00:00', '2 dagen geleden'],
  ['2027-01-03T12:00:00', '6 dagen geleden'],
  ['2027-01-02T12:00:00', '2 januari'],
])('says when %s was', (at, ago) => {
  expect(formatAgo(at, new Date('2027-01-09T12:00:00'))).toBe(ago)
})
