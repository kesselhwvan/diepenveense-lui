import { expect, it } from 'vitest'
import { splitByTimes } from './balances'
import { equalPercents, formatPercent, parsePercent, percentToInput } from './percent'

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

it('divides equally into exactly 100%', () => {
  expect(equalPercents(4)).toEqual([2500, 2500, 2500, 2500])
  expect(equalPercents(3)).toEqual([3334, 3333, 3333])
  for (let count = 1; count <= 40; count++) {
    const percents = equalPercents(count)
    expect(percents.reduce((sum, percent) => sum + percent, 0)).toBe(10000)
    expect(percents.map((percent) => parsePercent(percentToInput(percent)))).toEqual(percents)
  }
})

it('divides an amount by percentage without losing a cent', () => {
  const people = equalPercents(3).map((times, index) => ({ personId: String(index), times }))
  expect(splitByTimes(1000, people).map((share) => share.cents)).toEqual([334, 333, 333])
})
