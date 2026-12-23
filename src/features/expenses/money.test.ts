import { expect, it } from 'vitest'
import { formatCents, parseCents } from './money'

it.each([
  ['12', 1200],
  ['12,5', 1250],
  ['12.50', 1250],
  ['0,05', 5],
  [' 19.99 ', 1999],
  ['7,', 700],
])('reads %j as %i cents', (text, cents) => {
  expect(parseCents(text)).toBe(cents)
})

it.each(['', '0', '-5', 'abc', '1.234', '1.234,50', ',50'])('refuses %j', (text) => {
  expect(parseCents(text)).toBeNull()
})

it('formats cents as euros', () => {
  expect(formatCents(123456)).toBe('€1,234.56')
})
