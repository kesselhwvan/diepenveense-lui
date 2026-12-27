import { expect, it } from 'vitest'
import { splitByTimes } from './balances'
import { formatPercent, parsePercent, percentsFromTimes } from './percent'

it.each([
  ['', 0],
  ['25', 2500],
  ['33,3', 3330],
  ['33.34', 3334],
  [' 100 % ', 10000],
  ['7,', 700],
])('reads %j as %i hundredths', (text, hundredths) => {
  expect(parsePercent(text)).toBe(hundredths)
})

it.each(['abc', '-5', '1000', '33,333', '1,2,3'])('refuses %j', (text) => {
  expect(parsePercent(text)).toBeNull()
})

it('formats without needless zeros', () => {
  expect([5000, 3350, 3334, 0].map(formatPercent)).toEqual(['50%', '33,5%', '33,34%', '0%'])
})

it('follows how many times each person counts', () => {
  const ids = ['a', 'b', 'c']
  expect(percentsFromTimes(ids, { a: 1, b: 1, c: 1 }, () => 0)).toEqual({ a: '33,34', b: '33,33', c: '33,33' })
  expect(percentsFromTimes(ids, { a: 1, b: 0, c: 1 })).toEqual({ a: '50', c: '50' })
  expect(percentsFromTimes(ids, { a: 2, b: 1 })).toEqual({ a: '66,67', b: '33,33' })
  expect(percentsFromTimes(ids, { a: 1, b: 2 })).toEqual({ a: '33,33', b: '66,67' })
  // Who loses most by rounding down gets the rest, not who has most.
  expect(percentsFromTimes(ids, { a: 5, b: 1 })).toEqual({ a: '83,33', b: '16,67' })
  expect(percentsFromTimes(ids, {})).toEqual({})
})

it('always adds up to exactly 100%', () => {
  for (let count = 1; count <= 40; count++) {
    const ids = Array.from({ length: count }, (_, index) => String(index))
    const times = Object.fromEntries(ids.map((id, index) => [id, 1 + ((index * 7) % 5)]))
    const percents = Object.values(percentsFromTimes(ids, times)).map((text) => parsePercent(text)!)
    expect(percents.reduce((sum, percent) => sum + percent, 0)).toBe(10000)
  }
})

it('divides an amount by percentage without losing a cent', () => {
  const people = [3334, 3333, 3333].map((times, index) => ({ personId: String(index), times }))
  expect(splitByTimes(1000, people, () => 0).map((share) => share.cents)).toEqual([334, 333, 333])
})
